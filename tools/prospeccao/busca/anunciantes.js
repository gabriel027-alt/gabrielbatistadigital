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
/** Nome de página que já é um @: minúsculo, sem espaço, com ponto, sublinhado ou número ("nome.sobrenome_", "@dra.ana"). */
const PAGINA_COM_ARROBA = /^@?(?=[a-z0-9._]*[._0-9])[a-z0-9._]{3,30}$/;

export function lerColagemAnuncios(texto) {
  const itens = [];
  const erros = [];
  (texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((linha, i) => {
    const [link, destinoBruto, pagina, desde] = linha.split(/\s*[|\t]\s*/);
    const anuncio = lerLinkAnuncio(link);
    if (!anuncio) { erros.push(`Linha ${i + 1}: o primeiro campo precisa ser o link do anúncio na Biblioteca do Meta (facebook.com/ads/library/?id=…) ou na Central do Google.`); return; }
    const destino = (destinoBruto || '').trim();
    if (!destino || destino === '?') { erros.push(`Linha ${i + 1}${pagina ? ` (${pagina.trim()})` : ''}: falta o destino do anúncio (o endereço para onde ele leva, ou "formulário").`); return; }
    let ativoDesde = null;
    if (desde) {
      const d = DATA.exec(desde.trim());
      if (!d) { erros.push(`Linha ${i + 1}: "ativo desde" no formato dd/mm/aaaa.`); return; }
      ativoDesde = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
    }
    let url = null;
    // "@usuario" no destino é o perfil do Instagram.
    const arroba = /^@([a-z0-9._]{2,30})$/i.exec(destino);
    if (arroba) {
      itens.push({ ...anuncio, destinoUrl: `https://www.instagram.com/${arroba[1].toLowerCase()}/`, formulario: false, pagina: (pagina || '').trim() || null, ativoDesde });
      return;
    }
    if (/^(https?:\/\/)?(www\.)?instagram(\.com)?\/?$/i.test(destino)) {
      // Página com nome de @ ("nome.sobrenome_"): é o próprio perfil, sem precisar do buscador.
      if (PAGINA_COM_ARROBA.test((pagina || '').trim())) {
        itens.push({ ...anuncio, destinoUrl: `https://www.instagram.com/${pagina.trim().replace(/^@/, '')}/`, formulario: false, pagina: pagina.trim(), ativoDesde });
        return;
      }
      if (!(pagina || '').trim()) { erros.push(`Linha ${i + 1}: o anúncio leva ao Instagram sem o @; escreva o nome da página (3º campo) ou o endereço do perfil (instagram.com/usuario).`); return; }
      itens.push({ ...anuncio, destinoUrl: null, formulario: false, instagramSemPerfil: true, pagina: pagina.trim(), ativoDesde });
      return;
    }
    if (WHATS_SEM_NUMERO(destino)) { erros.push(`Linha ${i + 1}${pagina ? ` (${pagina.trim()})` : ''}: o destino é o WhatsApp sem o número; toque no botão do anúncio e cole o wa.me/55… com o número.`); return; }
    if (!FORMULARIO.test(destino)) {
      url = /^https?:\/\//i.test(destino) ? destino : `https://${destino}`;
      if (!dominioDe(url)) { erros.push(`Linha ${i + 1}: destino inválido (${destino}).`); return; }
    }
    itens.push({ ...anuncio, destinoUrl: url, formulario: !url, pagina: (pagina || '').trim() || null, ativoDesde });
  });
  return { itens, erros };
}

/**
 * Página inteira da Biblioteca colada pelo Gabriel (Ctrl+A, Ctrl+C na busca aberta no navegador dele).
 * A ferramenta não abre a Biblioteca: só lê o texto que ele colou e monta as linhas
 * "link | destino | página | ativo desde". O que o texto não mostra (o número de um anúncio de WhatsApp, por
 * exemplo) fica com "?" para ele completar. Vários anúncios da mesma página viram uma linha só, a do anúncio
 * mais antigo: quem anuncia há mais tempo gasta há mais tempo.
 * @returns {{linhas:string[], pendentes:Array<{linha:string, pagina:string, falta:string}>, anuncios:number, paginas:number}}
 */
const ID_BIBLIOTECA = /(?:identifica[çc][ãa]o da biblioteca|id da biblioteca|library id)\s*:?\s*(\d{6,25})/i;
const INICIO = /(?:veicula[çc][ãa]o iniciada em|come[çc]ou a ser veiculado em|started running on)\s+(.+)/i;
const MESES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
const LINHA_IGNORAR = /^(ativo|inativo|active|inactive|plataformas|platforms|patrocinado|sponsored|ver detalhes do an[úu]ncio|see ad details|ver resumo|see summary|detalhes do an[úu]ncio|esse an[úu]ncio tem v[áa]rias vers[õo]es|this ad has multiple versions|abrir menu suspenso|open drop-?down|\d+ an[úu]ncios? (usam?|use) .*|.*(veicula[çc][ãa]o|started running).*|.*biblioteca.*|.*library id.*)$/i;
const DOMINIO_LINHA = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|net|org|br|med|site|online|app|io|co|me|link|bio|page|life|clinic|health|dental|beauty|art|store|shop|info|us|ly|gl))(\/\S*)?$/i;

const WHATS_SEM_NUMERO = (d) => /^(https?:\/\/)?(www\.)?(api\.whatsapp\.com|wa\.me|whatsapp\.com|wa\.link)(\/|$)/i.test(d) && !/\d{10,13}/.test(d);

export function lerDataBiblioteca(t = '') {
  const s = t.trim().toLowerCase();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{1,2})\s+de\s+([a-zç]{3})[a-zç]*\.?\s+de\s+(\d{4})/.exec(s);
  if (m && MESES[m[2]]) return `${m[3]}-${String(MESES[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s);
  if (m && MESES[m[1]]) return `${m[3]}-${String(MESES[m[1]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}

export function lerPaginaBiblioteca(texto) {
  const linhas = String(texto || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const blocos = [];
  for (const l of linhas) {
    const id = ID_BIBLIOTECA.exec(l);
    if (id) blocos.push({ id: id[1], linhas: [] });
    else if (blocos.length) blocos.at(-1).linhas.push(l);
  }
  const anuncios = blocos.map((b) => {
    const inicio = b.linhas.map((l) => INICIO.exec(l)).find(Boolean);
    const iDetalhes = b.linhas.findIndex((l) => /^(ver detalhes do an[úu]ncio|see ad details|ver resumo|see summary)$/i.test(l));
    const iPatrocinado = b.linhas.findIndex((l) => /^(patrocinado|sponsored)$/i.test(l));
    const candidatos = iDetalhes >= 0 ? b.linhas.slice(iDetalhes + 1) : iPatrocinado > 0 ? b.linhas.slice(iPatrocinado - 1) : [];
    const pagina = candidatos.find((l) => !LINHA_IGNORAR.test(l)) || '';
    const dominio = b.linhas.map((l) => DOMINIO_LINHA.exec(l)).find((m) => m && !/(^|\.)(facebook\.com|fb\.me|fb\.com)$/i.test(m[1]));
    let destino = dominio ? `${dominio[1].toLowerCase()}${dominio[2] || ''}` : null;
    // "INSTAGRAM.COM" sem o @: o anúncio leva ao perfil; a busca acha o perfil pelo nome da página.
    if (destino && /^(www\.)?instagram\.com\/?$/.test(destino)) destino = 'instagram';
    // "API.WHATSAPP.COM" sem número: não dá para juntar nem contatar; fica "?" para o Gabriel colar o wa.me.
    if (destino && WHATS_SEM_NUMERO(destino)) destino = null;
    let falta = null;
    if (!destino) {
      if (b.linhas.some((l) => /whatsapp/i.test(l))) falta = 'o anúncio abre o WhatsApp, mas o número não aparece: toque no botão do anúncio e cole o wa.me/… (ou o número da página)';
      else if (b.linhas.some((l) => /instagram/i.test(l))) falta = 'o anúncio leva ao Instagram: cole o endereço do perfil';
      else falta = 'o destino não aparece no texto: abra o anúncio e cole o endereço para onde ele leva, ou "formulário"';
    }
    return { id: b.id, pagina, ativoDesde: inicio ? lerDataBiblioteca(inicio[1]) : null, destino, falta };
  });
  // Uma linha por página: a do anúncio mais antigo (com destino, se algum tiver).
  const porPagina = new Map();
  for (const a of anuncios) {
    const chave = (a.pagina || `anúncio ${a.id}`).toLowerCase();
    const atual = porPagina.get(chave);
    const melhor = !atual
      || (Boolean(a.destino) && !atual.destino)
      || (Boolean(a.destino) === Boolean(atual.destino) && (a.ativoDesde || '9999') < (atual.ativoDesde || '9999'));
    if (melhor) porPagina.set(chave, { ...a, quantos: (atual?.quantos || 0) + 1 });
    else atual.quantos += 1;
  }
  const linhasOk = [];
  const pendentes = [];
  for (const a of porPagina.values()) {
    const data = a.ativoDesde ? a.ativoDesde.split('-').reverse().join('/') : '';
    const linha = [`https://www.facebook.com/ads/library/?id=${a.id}`, a.destino || '?', a.pagina, data].join(' | ').replace(/( \| )+$/, '');
    if (a.destino) linhasOk.push(linha); else pendentes.push({ linha, pagina: a.pagina || `anúncio ${a.id}`, falta: a.falta });
  }
  return { linhas: linhasOk, pendentes, anuncios: anuncios.length, paginas: porPagina.size };
}

/** Destino pelo próprio link (sem abrir nada do Meta). Site próprio fica para a medição decidir. */
export function destinoPeloLink(item) {
  if (item.instagramSemPerfil) return 'instagram';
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
    chave: a.destinoUrl ? chaveDoEndereco(a.destinoUrl) : a.instagramSemPerfil ? `anuncio-instagram:${a.pagina.toLowerCase()}` : null,
  }));
}

export { DESTINOS_ANUNCIO };
