/**
 * Fontes públicas gratuitas. Nenhuma API paga ou oficial sem perguntar ao usuário antes.
 * - DuckDuckGo HTML (mesma fonte da rodada manual de 29/11)
 * - Página de lista da Expertise.com (URL colada ou montada por estado/cidade/nicho)
 * - URLs coladas pelo usuário
 */
const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export const DIRETORIOS = /(^|\.)(yelp|angi|angieslist|thumbtack|homeadvisor|facebook|instagram|tiktok|youtube|linkedin|twitter|x|expertise|bbb|nextdoor|yellowpages|google|mapquest|houzz|porch|care|indeed|glassdoor|reddit|wikipedia|bing|duckduckgo|tripadvisor|groupon|manta|chamberofcommerce|birdeye|threebestrated|bark|homeguide|networx|apple|amazon|craigslist|patch|wral|newsobserver|zillow|realtor|doctoralia|boaconsulta|guiamais|telelistas|apontador|kekanto|reclameaqui|olx|mercadolivre|jusbrasil|ifood|solutudo|cylex|encontrasp|encontrabh|acheioprofissional|guiatelefone|dentistas|dentmap|dentistsranked|montesclaros|clinicasesteticas|acharesteticas|guiademassagem|eguias|encontrabrasil|guiapinzon|guiadebh|bhaz)\.[a-z.]+$/i;

/** Chave do lead: o domínio; para link na bio e WhatsApp, o domínio mais o primeiro trecho do caminho. */
export function chaveDoEndereco(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (/(^|\.)(linktr\.ee|beacons\.ai|bio\.link|linkbio\.co|campsite\.bio|taplink\.(?:cc|at)|lnk\.bio|wa\.me)$/.test(host)) {
      const trecho = u.pathname.split('/').filter(Boolean)[0];
      return trecho ? `${host}/${trecho.toLowerCase()}` : null;
    }
    return host;
  } catch {
    return null;
  }
}

export function dominioDe(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

async function baixar(url, buscar = fetch, idioma = 'en-US,en;q=0.8') {
  const r = await buscar(url, { headers: { 'User-Agent': AGENTE, 'Accept-Language': idioma }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname}: HTTP ${r.status}`);
  return r.text();
}

/** Região e idioma do DuckDuckGo por país (parâmetro `kl`). */
export const REGIAO_DDG = { BR: { kl: 'br-pt', idioma: 'pt-BR,pt;q=0.9' }, PT: { kl: 'pt-pt', idioma: 'pt-PT,pt;q=0.9' }, ES: { kl: 'es-es', idioma: 'es-ES,es;q=0.9' }, MX: { kl: 'mx-es', idioma: 'es-MX,es;q=0.9' }, US: { kl: 'us-en', idioma: 'en-US,en;q=0.8' } };

/** Consultas por país: no Brasil, o nicho com a cidade e o estado, e uma variação "em <cidade>". */
export function consultasDe({ nicho, cidade, regiao, pais }) {
  const principal = `${nicho} ${cidade} ${regiao || ''}`.trim();
  if (pais === 'BR' || pais === 'PT') return [principal, `${nicho} em ${cidade}`];
  return [principal];
}

/** Diretórios e listas que citam clínicas: a página vira fonte dos sites (e WhatsApp) das empresas listadas. */
export const DIRETORIOS_LISTA = /(^|\.)(doctoralia|boaconsulta|guiamais|telelistas|apontador|solutudo|cylex|acheioprofissional|guiatelefone|dentistas|clinicasesteticas|acharesteticas|guiademassagem|encontrabh|encontrasp|eguias|encontrabrasil|guiapinzon)\.[a-z.]+$/i;
export function pareceLista({ titulo = '', dominio = '' }) {
  return DIRETORIOS_LISTA.test(dominio) || /^\s*\d+\s+(cl[ií]nicas|dentistas|consult[óo]rios|psic[óo]logos|est[ée]ticas)|\b(melhores|lista de|guia de)\b.*\b(cl[ií]nicas|dentistas|psic[óo]logos)/i.test(titulo);
}

/** Links de sites próprios (e wa.me / link na bio) numa página de diretório. Redes sociais e outros diretórios ficam de fora. */
export function lerDiretorio(html, base) {
  const hostBase = dominioDe(base);
  const vistos = new Set();
  const saida = [];
  for (const m of html.matchAll(/<a[^>]+href="(https?:\/\/[^"#]+)[^"]*"[^>]*>([\s\S]{0,200}?)<\/a>/g)) {
    let url = decodificar(m[1]);
    // api.whatsapp.com/send?phone=X vira wa.me/X (cada número é um lead).
    const tel = /(?:api|web)\.whatsapp\.com\/send\?(?:[^"]*&)?phone=(\d{10,13})/.exec(url);
    if (tel) url = `https://wa.me/${tel[1]}`;
    const chave = chaveDoEndereco(url);
    const dom = dominioDe(url);
    if (!chave || !dom || dom === hostBase || dom.endsWith(`.${hostBase}`) || DIRETORIOS.test(dom) || DIRETORIOS_LISTA.test(dom)) continue;
    if (/(^|\.)(google|gstatic|googleapis|facebook|instagram|youtube|twitter|x|tiktok|linkedin|pinterest|apple|microsoft|cloudflare|wordpress|wix|w3|schema|creativecommons|jsdelivr|unpkg)\.[a-z.]+$/i.test(dom)) continue;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const texto = decodificar(m[2]);
    saida.push({ titulo: texto && texto.length < 80 ? texto : chave, url, fonte: `diretório (${hostBase})` });
    if (saida.length >= 15) break;
  }
  return saida;
}

/**
 * Perfis internos de cada diretório (a lista leva ao perfil; o perfil leva ao site da clínica).
 * Conferido em 03/12/2026: o perfil da clinicasesteticas.com.br traz o site e o WhatsApp da clínica;
 * acharesteticas e guiatelefone não trazem site no perfil (o passo roda, mas rende pouco).
 */
export const PERFIS_DIRETORIO = [
  { host: /(^|\.)clinicasesteticas\.com\.br$/, perfil: /^\/[a-z]{2}\/[^/]+\/[^/]+\/[^/]+\/?$/ },
  { host: /(^|\.)acharesteticas\.com\.br$/, perfil: /^\/estetica\/[^/]+\/?$/ },
  { host: /(^|\.)guiatelefone\.com$/, perfil: /^\/[^/]+-[a-z]{2}\/[^/]+\/\d+\/[^/]+\/?$/ },
  { host: /(^|\.)doctoralia\.com\.br$/, perfil: /^\/[^/]+\/[^/]+\/[^/]+\/?$/ },
];

/** Links para perfis internos numa página de lista (endereços absolutos, sem repetir). */
export function lerPerfis(html, base) {
  const b = new URL(base);
  const regra = PERFIS_DIRETORIO.find((p) => p.host.test(b.hostname.replace(/^www\./, '')));
  if (!regra) return [];
  const vistos = new Set();
  for (const m of html.matchAll(/href=["']([^"'#?]+)["']/g)) {
    let u;
    try { u = new URL(decodificar(m[1]), b); } catch { continue; }
    if (u.hostname !== b.hostname || !regra.perfil.test(u.pathname) || u.pathname === b.pathname) continue;
    vistos.add(u.href);
  }
  return [...vistos];
}

/** Um perfil de diretório vira no máximo um candidato: o site próprio da clínica; sem site, o WhatsApp (wa.me). */
export function lerPerfil(html, base) {
  const achados = lerDiretorio(html, base).filter((c) => !/(^|\.)(waze\.com|goo\.gl|maps\.app\.goo\.gl)$/.test(dominioDe(c.url) || ''));
  const titulo = decodificar(/<h1[^>]*>([\s\S]{1,160}?)<\/h1>/i.exec(html)?.[1] || /<title>([^<]{1,160})<\/title>/i.exec(html)?.[1] || '');
  const site = achados.find((c) => dominioDe(c.url) !== 'wa.me');
  const escolhido = site || achados.find((c) => dominioDe(c.url) === 'wa.me');
  return escolhido ? [{ ...escolhido, titulo: titulo || escolhido.titulo, perfil: base }] : [];
}

export async function buscarDiretorio(url, buscar = fetch, pais = 'BR', { limitePerfis = 8, pausa = 1500 } = {}) {
  const idioma = (REGIAO_DDG[pais] || REGIAO_DDG.US).idioma;
  const html = await baixar(url, buscar, idioma);
  const diretos = lerDiretorio(html, url);
  if (diretos.length >= 3) return diretos;
  // Lista sem links externos: abre alguns perfis (devagar) e pega o site de cada clínica.
  const saida = [...diretos];
  for (const [i, perfil] of lerPerfis(html, url).slice(0, limitePerfis).entries()) {
    if (i && pausa) await new Promise((ok) => setTimeout(ok, pausa));
    try { saida.push(...lerPerfil(await baixar(perfil, buscar, idioma), perfil)); } catch { /* perfil fora do ar: segue */ }
  }
  return saida;
}

const decodificar = (s) => s.replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').trim();

/** Lê a página de resultados do DuckDuckGo HTML. */
export function lerDuckDuckGo(html) {
  const saida = [];
  const achados = [...html.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  achados.forEach((m, i) => {
    let href = decodificar(m[1]);
    const uddg = /[?&]uddg=([^&]+)/.exec(href);
    if (uddg) href = decodeURIComponent(uddg[1]);
    if (href.startsWith('//')) href = `https:${href}`;
    if (/duckduckgo\.com\/y\.js/.test(href)) return; // anúncio
    // Trecho do resultado (texto que o buscador mostra), até o próximo resultado.
    const resto = html.slice(m.index + m[0].length, achados[i + 1]?.index ?? html.length);
    const trecho = /class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|td)>/.exec(resto);
    saida.push({ titulo: decodificar(m[2]), url: href, fonte: 'duckduckgo', ...(trecho ? { trecho: decodificar(trecho[1]).replace(/\s+/g, ' ') } : {}) });
  });
  return saida;
}

/**
 * Página do DuckDuckGo sem nenhum resultado: "nenhum resultado" de verdade ou bloqueio temporário
 * (página de desafio com HTTP 200, como na rodada de 03/12 às 9h). Nunca volta vazio em silêncio.
 */
export function situacaoDuckDuckGo(html) {
  if (/result__a/.test(html)) return 'ok';
  if (/no-results|No results found|Nenhum resultado/i.test(html)) return 'sem-resultado';
  return 'bloqueio';
}

export async function buscarDuckDuckGo(consulta, buscar = fetch, { pais = 'US' } = {}) {
  const reg = REGIAO_DDG[pais];
  const html = await baixar(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(consulta)}${reg ? `&kl=${reg.kl}` : ''}`, buscar, reg?.idioma);
  const situacao = situacaoDuckDuckGo(html);
  if (situacao === 'bloqueio') {
    const e = new Error(`DuckDuckGo devolveu uma página sem resultados para "${consulta}" (provável bloqueio temporário da consulta automática)`);
    e.bloqueio = true;
    throw e;
  }
  return lerDuckDuckGo(html);
}

/**
 * Busca pela API da Tavily (plano grátis: 1.000 buscas por mês, 1 por consulta "basic").
 * Só lê o resultado da busca; nenhuma página é aberta. Mesmo formato do DuckDuckGo: {url, titulo, trecho}.
 */
export async function buscarTavily(consulta, chave, buscar = fetch, { dominios = [] } = {}) {
  const r = await buscar('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${chave}` },
    body: JSON.stringify({ query: consulta, search_depth: 'basic', max_results: 10, include_domains: dominios }),
  });
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'a chave da Tavily não foi aceita (confira em Configurações)' : r.status === 432 || r.status === 429 ? 'acabou a cota grátis da Tavily deste mês' : `a Tavily respondeu ${r.status}`);
    e.tavily = true;
    throw e;
  }
  const dados = await r.json();
  return (dados.results || []).map((x) => ({ url: x.url, titulo: x.title || '', trecho: x.content || '' }));
}

/** Lê uma página de lista da Expertise.com: JSON-LD primeiro, links externos como reserva. */
export function lerExpertise(html) {
  const saida = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const visitar = (o) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) return o.forEach(visitar);
        const item = o.item || o;
        if (item.name && (item.url || item.sameAs) && /LocalBusiness|Organization|HouseCleaning|ProfessionalService|ListItem/i.test(`${item['@type']} ${o['@type']}`)) {
          const url = [item.url, ...(Array.isArray(item.sameAs) ? item.sameAs : [item.sameAs])].find((u) => u && !/expertise\.com/.test(u));
          if (url) saida.push({ titulo: decodificar(String(item.name)), url, fonte: 'expertise', avaliacaoExpertise: item.aggregateRating ? Number(item.aggregateRating.ratingValue) : null });
        }
        Object.values(o).forEach(visitar);
      };
      visitar(JSON.parse(m[1]));
    } catch { /* bloco inválido */ }
  }
  if (!saida.length) {
    for (const m of html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]{1,120}?)<\/a>/g)) {
      const dom = dominioDe(m[1]);
      if (!dom || DIRETORIOS.test(dom)) continue;
      saida.push({ titulo: decodificar(m[2]) || dom, url: m[1], fonte: 'expertise' });
    }
  }
  return saida;
}

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Endereços prováveis da lista da Expertise.com, na ordem de tentativa.
 * Em 30/11/2026, `/nc/charlotte/house-cleaning` redirecionava para a lista real
 * (`/home-improvement/house-cleaning/north-carolina/charlotte`); a forma com "-services" dava 404.
 */
export function urlsExpertise(regiao, cidade, nicho) {
  const n = slug(nicho).replace(/-services?$/, '');
  const base = `https://www.expertise.com/${slug(regiao)}/${slug(cidade)}`;
  return [...new Set([`${base}/${n}`, `${base}/${n}-services`, `${base}/${n.replace(/^house-/, '')}`])];
}

export function urlExpertise(regiao, cidade, nicho) {
  return urlsExpertise(regiao, cidade, nicho)[0];
}

export async function buscarExpertise(url, buscar = fetch) {
  return lerExpertise(await baixar(url, buscar));
}

export function lerUrlsColadas(texto) {
  return (texto || '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{2,5})?(\/\S*)?$/i.test(s))
    .map((s) => ({ titulo: dominioDe(s.startsWith('http') ? s : `https://${s}`), url: s.startsWith('http') ? s : `https://${s}`, fonte: 'colado' }));
}

/** Link para conferir anúncios no Centro de Transparência de Anúncios do Google (conferência manual). */
export function linkTransparenciaAds(dominio, regiao = 'US') {
  return `https://adstransparency.google.com/?region=${regiao}&domain=${encodeURIComponent(dominio)}`;
}
