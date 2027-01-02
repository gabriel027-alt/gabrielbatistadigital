/**
 * A "entrada do cliente": o link por onde quem achou o negócio deveria chegar até ele.
 * Em 31/12/2026 os melhores contatos vieram de links quebrados na bio (site fora do ar, página que não existe
 * mais). Aqui ficam as peças que a caça do Brasil e a do exterior usam para achar isso.
 *
 * Só lê o texto do buscador e testa o endereço citado. Endereço do Meta nunca é aberto.
 */
import { ehMeta, ehPaginaDeLinks } from './seguir-link.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const REDE = /(^|\.)(instagram|facebook|fb|tiktok|youtube|youtu|threads|twitter|x|pinterest|linkedin|google|goo|gmail|hotmail|outlook|yahoo|icloud|whatsapp|wa|spotify|cdninstagram)\.[a-z.]+$/i;
const DIRETORIO = /(^|\.)(yelp|houzz|angi|homeadvisor|thumbtack|bbb|buildzoom|bizprofile|nextdoor|yellowpages|mapquest|manta|porch|trustpilot|booksy|fresha|vagaro|styleseat|treatwell|theknot|weddingwire|casamentos|zankyou|zaask|fixando|hipages|oneflare|yellowpages|truelocal|localsearch|tavily|zoominfo|dnb|crunchbase|buzzfile|findglocal|expertise|birdeye|chamberofcommerce|cylex|racius|einforma|infoempresas|portugalio|reclameaqui|telelistas|guiamais|cnpj|econodata|solutudo|tripadvisor|experience|alignable|loc8nearme|coldlytics|classpass|reddit|wikipedia|eventective|zola)\.[a-z.]+$/i;
const DOMINIO = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com\.br|com\.au|com\.pt|net\.au|com|net|org|co|us|pt|br|au|biz|info|site|online|store|shop|studio|design|me|bio|link|ee|land|pro)(?:\/[^\s*|)\]"\\]*)?/gi;

export const hostDe = (url) => { try { return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };

/** Endereços citados no texto do perfil. Fora: e-mails (inclusive "inquiries at x.com"), @ e o próprio usuário. */
export function linksDoTexto(texto = '', usuario = '') {
  const limpo = texto
    .replace(/[\w.+-]+@[\w.-]+/g, ' ')
    .replace(/[@#][\w.]+/g, ' ')
    .replace(/\b(?:e-?mail|inquiries|info|contact|hello)\s+(?:us\s+)?(?:at\s+)?(?:[\w-]+\s+at\s+)?(?:[a-z0-9-]+\.)+[a-z]{2,}/gi, ' ');
  const vistos = new Set();
  return [...limpo.matchAll(DOMINIO)].map((m) => m[0].replace(/[.,!…]+$/, '')).filter((l) => {
    const h = hostDe(l);
    if (!h || REDE.test(h) || h === usuario.toLowerCase() || vistos.has(h)) return false;
    vistos.add(h);
    return true;
  });
}

/** Data da publicação mais recente que o buscador mostrou ("on December 17, 2026"), ou null. */
export function ultimaPublicacao(texto = '') {
  const datas = [...texto.matchAll(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d\b/g)].map((m) => Date.parse(`${m[0]} UTC`)).filter(Number.isFinite);
  return datas.length ? Math.max(...datas) : null;
}

/** Seguidores nos dois formatos do buscador: "Followers: 2230" e "2,230 followers". */
export function seguidoresDoTexto(texto = '') {
  const m = /Followers:\s*([\d.,]+)\s*([KM])?/i.exec(texto) || /([\d.,]+)\s*([KM])?\s*(?:followers|seguidores)/i.exec(texto);
  if (!m) return null;
  const n = m[2] ? Number(m[1].replace(',', '.')) * (m[2].toUpperCase() === 'K' ? 1e3 : 1e6) : Number(m[1].replace(/[.,]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Testa o endereço. Só é "quebrado" com prova clara: o domínio não existe, ou a página responde 404/410,
 * ou a página de links cai na capa do serviço. Bloqueio, demora e erro do servidor são "incerto": não viram prova.
 */
export async function testarLink(link, buscar = fetch) {
  const url = /^https?:/i.test(link) ? link : `https://${link}`;
  if (ehMeta(url)) return { link, estado: 'meta', detalhe: 'endereço do Meta: não é aberto' };
  let inexistente = 0;
  const h = hostDe(url);
  const tentativas = [url, h.split('.').length === 2 ? url.replace(/^(https?:\/\/)(www\.)?/i, (_, p, w) => (w ? p : `${p}www.`)) : null].filter(Boolean);
  for (const alvo of tentativas) {
    try {
      const r = await buscar(alvo, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(9000) });
      if (r.status === 404 || r.status === 410) return { link, estado: 'quebrado', detalhe: `erro ${r.status}: a página não existe` };
      const final = r.url || alvo;
      const caminho = (u) => { try { return new URL(u).pathname.replace(/\/$/, ''); } catch { return ''; } };
      if (caminho(alvo) && !caminho(final) && hostDe(final) !== hostDe(alvo) && ehPaginaDeLinks(`${final.replace(/\/$/, '')}/x`)) return { link, estado: 'quebrado', detalhe: `cai na página inicial de ${hostDe(final)}` };
      if (r.status >= 400) return { link, estado: 'incerto', detalhe: `respondeu ${r.status}` };
      return { link, estado: ehPaginaDeLinks(final) ? 'pagina-de-links' : 'funciona', detalhe: hostDe(final) };
    } catch (e) {
      if (e.cause?.code !== 'ENOTFOUND') return { link, estado: 'incerto', detalhe: e.cause?.code || e.name };
      inexistente += 1;
    }
  }
  return inexistente === tentativas.length ? { link, estado: 'quebrado', detalhe: 'o endereço não existe' } : { link, estado: 'incerto', detalhe: 'não abriu' };
}

const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const chave = (s) => normal(s).replace(/[._]co$/, '').replace(/\b(llc|inc|corp|ltd|lda|pty|unipessoal|oficial|official)\b/g, ' ').replace(/[^a-z0-9]/g, '').replace(/(llc|inc|ltd|lda)$/, '');

const GENERICA = /hair|extensions?|salons?|beauty|bridal|brides?|makeup|cakes?|cabinets?|remodel(?:ing|ers?)|construction|paint(?:ing|ers?)|landscap(?:e|ing|ers?)|decks?|floors?|flooring|studios?|designs?|custom|weddings?|events?|homes?|nails?|country|kitchens?|brazil(?:ian)?|brasil(?:eir[ao])?/g;
/** Palavras de marca do @ ("fulana.salaobonito" trabalha no salaobonito.com), sem as genéricas do ramo e sem a cidade. */
export function marcasDoArroba(usuario, cidade = '') {
  const lugar = normal(cidade).split(/\s+/).filter((p) => p.length >= 4);
  return normal(usuario).split(/[._\d]+/).flatMap((p) => lugar.reduce((a, l) => a.split(l).join(' '), p).replace(GENERICA, ' ').split(' ')).filter((p) => p.length >= 5);
}

/** Telefone dos EUA citado no texto, só os dígitos (10), ou ''. */
export const telefoneDoTexto = (texto = '') => (/\(?\b(\d{3})\)?[-.\s]{1,2}(\d{3})[-.\s](\d{4})\b/.exec(texto) || []).slice(1).join('');

/** Site próprio do negócio entre os resultados de "<nome> <cidade> website" (diretórios e redes não contam), ou null. */
export function siteDoNegocio(resultados, { usuario, nome, cidade = '', telefone = '' }) {
  const chaves = [chave(usuario), chave(nome)].filter((k) => k.length >= 6);
  // Sem a cidade: o perfil diz "Fulano Painting Austin" e o site, "Fulano Painting | Austin, TX".
  const lugar = new Set(normal(cidade).split(/\s+/));
  const marcas = marcasDoArroba(usuario, cidade);
  const nomeInteiro = normal(nome).split(/[^a-z0-9&']+/).filter((p) => p && !lugar.has(p)).join(' ');
  for (const r of resultados) {
    const h = hostDe(r.url);
    if (!h || REDE.test(h) || DIRETORIO.test(h) || ehPaginaDeLinks(r.url)) continue;
    // Mesmo telefone fora de diretório e rede: é o site do negócio, mesmo com outro nome.
    if (telefone && `${r.titulo} ${r.trecho}`.replace(/\D/g, '').includes(telefone)) return h;
    const rotulo = h.split('.')[0].replace(/[^a-z0-9]/g, '');
    if (chaves.some((k) => rotulo.includes(k) || (rotulo.length >= 8 && k.includes(rotulo))) || marcas.some((m) => rotulo.includes(m))) return h;
    if (nomeInteiro.split(/\s+/).length >= 2 && nomeInteiro.length >= 12 && normal(`${r.titulo} ${r.trecho}`).replace(/\s+/g, ' ').includes(nomeInteiro)) return h;
  }
  return null;
}

/**
 * O endereço óbvio: "@fulanajardins" costuma ser dono de fulanajardins.com. Em 31/12/2026 os dois primeiros leads
 * da caça tinham site exatamente assim, e nem o perfil nem a busca pelo nome mostraram. Devolve o host que abre, ou null.
 */
export async function siteDoArroba(usuario, terminacoes = ['.com'], buscar = fetch) {
  const raiz = String(usuario).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (raiz.length < 6) return null;
  const testes = await Promise.all(terminacoes.map((fim) => testarLink(`${raiz}${fim}`, buscar)));
  return testes.find((t) => t.estado === 'funciona')?.link || null;
}
