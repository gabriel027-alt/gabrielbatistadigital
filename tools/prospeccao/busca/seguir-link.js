import { plataformaSemSite, META_SEM_VISITA } from '../analise/analisar.js';

/**
 * Conferência obrigatória do link da bio (pedido do Gabriel, 09/12/2026): seguir o link até o site final
 * antes de concluir "sem site". Caso real: a bio da Dra. Marcela levava a uma página do pink.med, que tinha
 * um botão "Website" para um site de venda completo; a mensagem saiu sem saber disso.
 *
 * - Encurtador (bit.ly e afins): segue os redirecionamentos, como um visitante, e usa o endereço final.
 * - Página de links (Linktree, pink.med e afins): lê os links da página e procura o site próprio.
 * - Endereço do Meta (wa.me, Instagram, Facebook): nunca é aberto; a cadeia para ali.
 */
export const ENCURTADORES = /(^|\.)(bit\.ly|bitly\.com|tinyurl\.com|cutt\.ly|encurtador\.com\.br|rebrand\.ly|t\.co|is\.gd|shorturl\.at|abre\.ai|l\.ead\.me|lnkd\.in|ow\.ly|buff\.ly|tiny\.cc|s\.id)$/i;

/** Hosts que nunca são o site próprio do negócio (redes, vídeo, mapas, diretórios, recursos da página). */
const NAO_E_SITE = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|kwai\.com|twitter\.com|x\.com|threads\.net|linkedin\.com|pinterest\.com|spotify\.com|apple\.com|t\.me|telegram\.me|google\.[a-z.]+|goo\.gl|g\.page|g\.co|maps\.app\.goo\.gl|waze\.com|doctoralia\.com\.br|boaconsulta\.com|cfm\.org\.br|cro-?\w*\.org\.br|gstatic\.com|googleapis\.com|googletagmanager\.com|cloudflare\.com|cloudfront\.net|jsdelivr\.net|gravatar\.com|w3\.org|schema\.org|sentry\.io|vercel\.app|vercel-insights\.com|amazonaws\.com|imgix\.net|shopify\.com|hotjar\.com|clarity\.ms)$/i;
const ARQUIVO = /\.(?:js|mjs|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp4|webm|json|xml|pdf)(?:[?#]|$)/i;

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

const host = (url) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };
export const ehEncurtador = (url) => ENCURTADORES.test(host(url));
export const ehMeta = (url) => META_SEM_VISITA.includes(plataformaSemSite(url)?.id);
export const ehPaginaDeLinks = (url) => ['linktree', 'linkbio'].includes(plataformaSemSite(url)?.id);

/** Visita simples, sem seguir redirecionamento sozinha (para nunca entrar num endereço do Meta). */
export async function buscarSimples(url) {
  const r = await fetch(url, { redirect: 'manual', headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9' }, signal: AbortSignal.timeout(12000) });
  const tipo = r.headers.get('content-type') || '';
  const html = r.status >= 200 && r.status < 300 && /html/i.test(tipo) ? (await r.text()).slice(0, 2_000_000) : '';
  return { status: r.status, location: r.headers.get('location'), html };
}

const desescapar = (s) => s.replace(/&amp;/g, '&').replace(/\\u002F/gi, '/').replace(/\\\//g, '/');

/**
 * Links de uma página de links, na ordem em que aparecem: primeiro os <a href>, depois os "url" de dados
 * embutidos (Linktree e afins montam a página por JSON). Cada um com o texto do botão, quando houver.
 */
export function linksDaPagina(html, base) {
  const links = [];
  for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    links.push({ href: desescapar(m[1]), texto: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) });
  }
  for (const m of html.matchAll(/"(?:url|href|link)"\s*:\s*"(https?:[^"]+)"/gi)) links.push({ href: desescapar(m[1]), texto: '' });
  const vistos = new Set();
  return links.flatMap((l) => {
    let abs;
    try { abs = new URL(l.href, base); } catch { return []; }
    if (!/^https?:$/.test(abs.protocol)) return [];
    abs.hash = '';
    if (vistos.has(abs.href)) return [];
    vistos.add(abs.href);
    return [{ ...l, href: abs.href }];
  });
}

/** O site próprio entre os links de uma página de links: botão "site"/"website" primeiro, senão o primeiro que sobra. */
export function siteNaPagina(html, base) {
  const hostBase = host(base);
  const candidatos = linksDaPagina(html, base).filter(({ href }) => {
    const h = host(href);
    return h && h !== hostBase && !h.endsWith(`.${hostBase}`) && !ARQUIVO.test(new URL(href).pathname)
      && !NAO_E_SITE.test(h) && !ENCURTADORES.test(h) && !plataformaSemSite(href);
  });
  return (candidatos.find((c) => /\b(?:site|website|página|pagina|conheça|saiba mais)\b/i.test(c.texto)) || candidatos[0])?.href || null;
}

/**
 * Segue o link da bio até o destino final.
 * @returns {Promise<{cadeia:string[], final:string, tipo:'meta'|'pagina-de-links'|'site', siteProprio:string|null}>}
 * Lança erro quando não consegue abrir: a conferência não termina sem saber para onde o link leva.
 */
export async function seguirLinkDaBio(url, { buscar = buscarSimples } = {}) {
  const cadeia = [url];
  let atual = url;
  for (let salto = 0; salto < 8; salto += 1) {
    if (ehMeta(atual)) return { cadeia, final: atual, tipo: 'meta', siteProprio: null };
    let r;
    try { r = await buscar(atual); } catch (e) { throw new Error(`não abriu (${String(e.message || e).split('\n')[0].slice(0, 80)})`); }
    if (r.status >= 300 && r.status < 400 && r.location) {
      atual = new URL(r.location, atual).href;
      cadeia.push(atual);
      continue;
    }
    if (r.status >= 400) throw new Error(`respondeu ${r.status}`);
    if (ehEncurtador(atual)) throw new Error('o encurtador não mostrou o destino');
    if (ehPaginaDeLinks(atual)) return { cadeia, final: atual, tipo: 'pagina-de-links', siteProprio: siteNaPagina(r.html || '', atual) };
    return { cadeia, final: atual, tipo: 'site', siteProprio: atual };
  }
  throw new Error('redirecionamentos demais');
}
