/**
 * Fontes públicas gratuitas. Nenhuma API paga ou oficial sem perguntar ao usuário antes.
 * - DuckDuckGo HTML (mesma fonte da rodada manual de 29/11)
 * - Página de lista da Expertise.com (URL colada ou montada por estado/cidade/nicho)
 * - URLs coladas pelo usuário
 */
const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export const DIRETORIOS = /(^|\.)(yelp|angi|angieslist|thumbtack|homeadvisor|facebook|instagram|tiktok|youtube|linkedin|twitter|x|expertise|bbb|nextdoor|yellowpages|google|mapquest|houzz|porch|care|indeed|glassdoor|reddit|wikipedia|bing|duckduckgo|tripadvisor|groupon|manta|chamberofcommerce|birdeye|threebestrated|bark|homeguide|networx|apple|amazon|craigslist|patch|wral|newsobserver|zillow|realtor|doctoralia|boaconsulta|guiamais|telelistas|apontador|kekanto|reclameaqui|olx|mercadolivre|jusbrasil|ifood|solutudo|cylex|encontrasp|encontrabh|acheioprofissional|guiatelefone|dentistas|dentmap|dentistsranked|montesclaros)\.[a-z.]+$/i;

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

async function baixar(url, buscar = fetch) {
  const r = await buscar(url, { headers: { 'User-Agent': AGENTE, 'Accept-Language': 'en-US,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname}: HTTP ${r.status}`);
  return r.text();
}

const decodificar = (s) => s.replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').trim();

/** Lê a página de resultados do DuckDuckGo HTML. */
export function lerDuckDuckGo(html) {
  const saida = [];
  for (const m of html.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    let href = decodificar(m[1]);
    const uddg = /[?&]uddg=([^&]+)/.exec(href);
    if (uddg) href = decodeURIComponent(uddg[1]);
    if (href.startsWith('//')) href = `https:${href}`;
    if (/duckduckgo\.com\/y\.js/.test(href)) continue; // anúncio
    saida.push({ titulo: decodificar(m[2]), url: href, fonte: 'duckduckgo' });
  }
  return saida;
}

export async function buscarDuckDuckGo(consulta, buscar = fetch) {
  const html = await baixar(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(consulta)}`, buscar);
  return lerDuckDuckGo(html);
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
