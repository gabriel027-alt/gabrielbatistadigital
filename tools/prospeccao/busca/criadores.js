/**
 * Criadores de conteúdo com produto (teste de 28/12/2026, pedido do Gabriel).
 *
 * Fonte: API oficial do YouTube (Data API v3, chave do Gabriel em Configurações, grátis).
 * Cota padrão conferida em 26/12/2026 na documentação do Google: search.list tem cota própria
 * (100 chamadas por dia) e channels.list custa 1 unidade de 10.000 por dia. Uma busca por tema
 * gasta 1 search.list + 1 channels.list.
 *
 * O que procura: canal médio (10 mil a 150 mil inscritos) que vende curso, mentoria ou e-book e manda
 * o público para um checkout cru da plataforma (Hotmart, Kiwify, Eduzz…) ou para uma página de links,
 * sem página de vendas própria. Essa é a dor, igual à clínica sem site.
 * Nunca abre Instagram ou Facebook (seguirLinkDaBio para no endereço do Meta).
 */
import { seguirLinkDaBio } from './seguir-link.js';

export const FAIXA = { min: 10_000, max: 150_000 };

/** Checkout ou página padrão das plataformas de produto digital: vender direto daqui é a dor. */
const PLATAFORMAS = [
  ['hotmart', /(^|\.)(hotmart\.com|hotm\.art|hotmart\.com\.br)$/i],
  ['kiwify', /(^|\.)(kiwify\.com\.br|kiwify\.app|kiwify\.com)$/i],
  ['eduzz', /(^|\.)(eduzz\.com|sun\.eduzz\.com)$/i],
  ['monetizze', /(^|\.)monetizze\.com\.br$/i],
  ['ticto', /(^|\.)ticto\.(com\.br|app)$/i],
  ['greenn', /(^|\.)greenn\.com\.br$/i],
  ['braip', /(^|\.)braip\.com$/i],
  ['perfectpay', /(^|\.)perfectpay\.com\.br$/i],
  ['cakto', /(^|\.)cakto\.com\.br$/i],
];
const PAGINA_LINKS = /(^|\.)(linktr\.ee|linktree\.com|beacons\.ai|bio\.link|lnk\.bio|campsite\.bio|taplink\.cc|linkin\.bio|msha\.ke|carrd\.co)$/i;
const REDES = /(^|\.)(instagram\.com|facebook\.com|fb\.com|wa\.me|whatsapp\.com|tiktok\.com|twitter\.com|x\.com|threads\.net|youtube\.com|youtu\.be|t\.me|spotify\.com|discord\.gg|linkedin\.com|amazon\.com(\.br)?|amzn\.to|mercadolivre\.com\.br|shopee\.com\.br)$/i;
/** Palavras na descrição que indicam produto à venda. */
const PRODUTO = /\b(curso|mentoria|e-?book|treinamento|forma[cç][aã]o|m[eé]todo|comunidade|aulas?|masterclass|consultoria|programa|imers[aã]o|workshop|planilha|templates?)\b/i;

const host = (url) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };

export function linksDaDescricao(texto = '') {
  const achados = String(texto).match(/https?:\/\/[^\s)>\]"']+/gi) || [];
  return [...new Set(achados.map((u) => u.replace(/[.,;!?]+$/, '')))];
}

export function emailDaDescricao(texto = '') {
  const m = String(texto).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
  return m ? m[0].toLowerCase() : null;
}

/** Tipo do destino de um link: plataforma (checkout cru), pagina-de-links, rede ou site próprio. */
export function tipoDoDestino(url) {
  const h = host(url);
  if (!h) return { tipo: 'invalido' };
  for (const [id, re] of PLATAFORMAS) if (re.test(h)) return { tipo: 'plataforma', plataforma: id };
  if (PAGINA_LINKS.test(h)) return { tipo: 'pagina-de-links' };
  if (REDES.test(h)) return { tipo: 'rede' };
  return { tipo: 'site' };
}

/**
 * Julga um canal já com os destinos dos links seguidos.
 * @param {{inscritos:number, descricao:string, destinos:{url:string, final:string, tipo:string, plataforma?:string}[]}} c
 */
export function avaliarCriador(c) {
  const motivos = [];
  if (!Number.isFinite(c.inscritos)) motivos.push('inscritos ocultos');
  else if (c.inscritos < FAIXA.min) motivos.push(`pequeno (${c.inscritos} inscritos)`);
  else if (c.inscritos > FAIXA.max) motivos.push(`grande (${c.inscritos} inscritos: provável equipe)`);
  const vende = c.destinos.some((d) => d.tipo === 'plataforma') || PRODUTO.test(c.descricao || '');
  if (!vende) motivos.push('sem produto à venda na descrição');
  const site = c.destinos.find((d) => d.tipo === 'site');
  if (site) motivos.push(`já tem página própria (${host(site.final)})`);
  const checkout = c.destinos.find((d) => d.tipo === 'plataforma');
  const links = c.destinos.find((d) => d.tipo === 'pagina-de-links');
  let dor = null;
  if (checkout) dor = `vende direto no checkout da ${checkout.plataforma}, sem página de vendas própria`;
  else if (links) dor = 'manda o público para uma página de links, sem página de vendas própria';
  else if (vende) dor = 'fala do produto, mas a descrição não leva a nenhuma página de vendas';
  return { aprovado: motivos.length === 0 && Boolean(dor), motivos, dor };
}

async function api(caminho, params, { chave, buscar }) {
  const u = new URL(`https://www.googleapis.com/youtube/v3/${caminho}`);
  for (const [k, v] of Object.entries({ ...params, key: chave })) u.searchParams.set(k, String(v));
  const r = await buscar(u, { signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const motivo = j?.error?.errors?.[0]?.reason || j?.error?.message || `HTTP ${r.status}`;
    const e = new Error(`YouTube recusou (${motivo})`);
    e.youtube = motivo;
    throw e;
  }
  return j;
}

/** Procura canais por tema e devolve os dados que importam para julgar. */
export async function buscarCanais(consulta, { chave, max = 25, buscar = fetch } = {}) {
  if (!chave) throw new Error('falta a chave do YouTube (Configurações)');
  const s = await api('search', { part: 'snippet', type: 'channel', q: consulta, maxResults: Math.min(max, 50), regionCode: 'BR', relevanceLanguage: 'pt' }, { chave, buscar });
  const ids = (s.items || []).map((i) => i.id?.channelId || i.snippet?.channelId).filter(Boolean);
  if (!ids.length) return [];
  const c = await api('channels', { part: 'snippet,statistics', id: ids.join(',') }, { chave, buscar });
  return (c.items || []).map((i) => ({
    id: i.id,
    nome: i.snippet?.title || '',
    usuario: i.snippet?.customUrl || null,
    url: i.snippet?.customUrl ? `https://www.youtube.com/${i.snippet.customUrl}` : `https://www.youtube.com/channel/${i.id}`,
    pais: i.snippet?.country || null,
    descricao: i.snippet?.description || '',
    inscritos: i.statistics?.hiddenSubscriberCount ? NaN : Number(i.statistics?.subscriberCount),
    videos: Number(i.statistics?.videoCount),
  }));
}

/** Segue cada link da descrição até o destino final (encurtadores, páginas de links). */
export async function destinosDoCanal(canal, { seguir = seguirLinkDaBio, limite = 6 } = {}) {
  const destinos = [];
  for (const url of linksDaDescricao(canal.descricao).slice(0, limite)) {
    let final = url;
    try { const r = await seguir(url); final = r.siteProprio && r.tipo === 'pagina-de-links' ? r.siteProprio : r.final; } catch { /* sem abrir: julga pelo endereço */ }
    destinos.push({ url, final, ...tipoDoDestino(final) });
  }
  return destinos;
}

/** Busca, segue os links e julga. Devolve aprovados primeiro. */
export async function cacarCriadores(consulta, { chave, max = 25, buscar = fetch, seguir = seguirLinkDaBio } = {}) {
  const canais = await buscarCanais(consulta, { chave, max, buscar });
  const saida = [];
  for (const canal of canais) {
    if (canal.pais && canal.pais !== 'BR') { saida.push({ ...canal, destinos: [], email: null, aprovado: false, motivos: [`fora do Brasil (${canal.pais})`], dor: null }); continue; }
    const destinos = await destinosDoCanal(canal, { seguir });
    const julgamento = avaliarCriador({ ...canal, destinos });
    saida.push({ ...canal, destinos, email: emailDaDescricao(canal.descricao), ...julgamento });
  }
  return saida.sort((a, b) => Number(b.aprovado) - Number(a.aprovado) || (b.inscritos || 0) - (a.inscritos || 0));
}
