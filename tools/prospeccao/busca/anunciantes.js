/**
 * Anunciantes da Biblioteca de Anúncios do Meta, por colagem.
 *
 * Termos conferidos em 03/12/2026:
 * - facebook.com/robots.txt: "User-agent: * / Disallow: /", com aviso de que a coleta automatizada
 *   depende dos Termos de Coleta Automatizada do Meta (permissão escrita).
 * - A API oficial (ads_archive) cobre anúncios políticos/sociais e anúncios veiculados na União Europeia;
 *   anúncio comercial no Brasil fica de fora.
 * Por isso a ferramenta NUNCA abre a Biblioteca nem as páginas do Meta sozinha. Gabriel abre a busca da
 * Biblioteca (link pronto por linha da rotação), copia o link do anúncio e o destino, e cola aqui.
 * A ferramenta mede o destino (site) com as verificações de sempre e grava o anúncio como prova.
 */
import { DESTINOS_ANUNCIO } from './pontuacao.js';
import { chaveDoEndereco, dominioDe } from './fontes.js';
import { plataformaSemSite } from '../analise/analisar.js';

/** Link da busca na Biblioteca de Anúncios, para o Gabriel abrir à mão (anúncios ativos, país e termo). */
export function linkBibliotecaMeta({ nicho, cidade, pais = 'BR' }) {
  const q = encodeURIComponent(`${nicho} ${cidade}`.trim());
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${pais}&q=${q}&search_type=keyword_unordered&media_type=all`;
}

/** Id do anúncio (ou da página) a partir do link da Biblioteca do Meta ou da Central do Google. */
export function lerLinkAnuncio(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (host === 'facebook.com' && u.pathname.startsWith('/ads/library')) {
    const id = u.searchParams.get('id');
    const pagina = u.searchParams.get('view_all_page_id');
    if (id && /^\d{6,25}$/.test(id)) return { plataforma: 'meta', anuncioId: id, link: `https://www.facebook.com/ads/library/?id=${id}` };
    if (pagina && /^\d{5,25}$/.test(pagina)) return { plataforma: 'meta', paginaId: pagina, link: u.href };
    return null;
  }
  if (host === 'adstransparency.google.com') {
    const m = /advertiser\/(AR\d+)(?:\/creative\/(CR\d+))?/.exec(u.pathname);
    if (m) return { plataforma: 'google', anunciante: m[1], anuncioId: m[2] || null, link: u.href };
  }
  return null;
}

const FORMULARIO = /^(formul[áa]rio|lead ?form|instant ?form|formul[áa]rio do (meta|facebook|instagram))$/i;
const DATA = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

/**
 * Uma linha por anúncio: link do anúncio | destino | nome da página | ativo desde (dd/mm/aaaa).
 * Destino: o endereço para onde o anúncio leva (site, wa.me, instagram.com/…) ou a palavra "formulário".
 * @returns {{itens:object[], erros:string[]}}
 */
export function lerColagemAnuncios(texto) {
  const itens = [];
  const erros = [];
  (texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((linha, i) => {
    const [link, destinoBruto, pagina, desde] = linha.split(/\s*[|\t]\s*/);
    const anuncio = lerLinkAnuncio(link);
    if (!anuncio) { erros.push(`Linha ${i + 1}: o primeiro campo precisa ser o link do anúncio na Biblioteca do Meta (facebook.com/ads/library/?id=…) ou na Central do Google.`); return; }
    const destino = (destinoBruto || '').trim();
    if (!destino) { erros.push(`Linha ${i + 1}: falta o destino do anúncio (o endereço para onde ele leva, ou "formulário").`); return; }
    let url = null;
    if (!FORMULARIO.test(destino)) {
      url = /^https?:\/\//i.test(destino) ? destino : `https://${destino}`;
      if (!dominioDe(url)) { erros.push(`Linha ${i + 1}: destino inválido (${destino}).`); return; }
    }
    let ativoDesde = null;
    if (desde) {
      const d = DATA.exec(desde.trim());
      if (!d) { erros.push(`Linha ${i + 1}: "ativo desde" no formato dd/mm/aaaa.`); return; }
      ativoDesde = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
    }
    itens.push({ ...anuncio, destinoUrl: url, formulario: !url, pagina: (pagina || '').trim() || null, ativoDesde });
  });
  return { itens, erros };
}

/** Destino pelo próprio link (sem abrir nada do Meta). Site próprio fica para a medição decidir. */
export function destinoPeloLink(item) {
  if (item.formulario) return 'formulario';
  const ps = plataformaSemSite(item.destinoUrl);
  if (ps?.id === 'whatsapp') return 'whatsapp-direto';
  if (ps?.id === 'instagram') return 'instagram';
  if (ps?.id === 'facebook') return 'facebook';
  if (ps) return 'link-na-bio';
  return null;
}

/**
 * Destino do anúncio pela medição do site, só com o que a medição prova (cada texto diz exatamente isso):
 * não abre > link de agendar com erro > não se ajusta ao celular > nenhum botão de pedido > bom.
 * Botão mais abaixo ou só no menu não é "sem botão": o destino conta como bom e o detalhe fica nos achados do site.
 */
export function destinoPelaAnalise(analise) {
  const tem = (...cs) => (analise.achados || []).some((a) => cs.includes(a.codigo));
  if (tem('site-fora-do-ar', 'ssl-invalido')) return 'pagina-quebrada';
  if (tem('link-pedido-quebrado')) return 'agendamento-quebrado';
  if (tem('sem-viewport', 'overflow-horizontal')) return 'pagina-ruim-celular';
  if (tem('sem-cta')) return 'pagina-sem-agendar';
  return 'pagina-boa';
}

/** Candidatos para a busca: cada anúncio vira um candidato com o destino como endereço. */
export function candidatosDeAnuncios(itens) {
  return itens.map((a) => ({
    titulo: a.pagina || dominioDe(a.destinoUrl || '') || `anúncio ${a.anuncioId || a.paginaId}`,
    url: a.destinoUrl,
    fonte: a.plataforma === 'google' ? 'anúncio (Central de Transparência do Google, colado)' : 'anúncio (Biblioteca de Anúncios do Meta, colado)',
    anuncio: a,
    chave: a.destinoUrl ? chaveDoEndereco(a.destinoUrl) : null,
  }));
}

export { DESTINOS_ANUNCIO };
