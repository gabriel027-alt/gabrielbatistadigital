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
/** Canal ativo: vídeo nos últimos 45 dias e gente assistindo (02/01/2027: a Camila tinha 49 mil inscritos e estava parada). */
export const ATIVO = { dias: 45, vistas: 500 };
/** Título ou descrição de quem ensina, mesmo sem vender nada ainda (caso da Crystal, pedido do Gabriel em 02/01/2027). */
const ENSINA = /\b(tutorial|passo a passo|como (?:fazer|fa[cç]o|usar|cuidar|tocar|montar|finalizar|come[cç]ar)|aprenda|aula|dicas?|ensino|ensinando|para iniciantes|do zero)\b/i;

/** Checkout ou página padrão das plataformas de produto digital: vender direto daqui é a dor. */
const PLATAFORMAS = [
  ['hotmart', /(^|\.)(hotmart\.com|hotm\.art|hotm\.io|hotmart\.com\.br|hotmart\.host)$/i],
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
/** Construtores: página feita no Canva, Wix grátis, Google Sites… é dor (igual à clínica), não página própria. */
const CONSTRUTORES = /(^|\.)(canva\.site|my\.canva\.site|wixsite\.com|sites\.google\.com|notion\.site|webnode\.(page|com\.br)|carrd\.co|lojaintegrada\.com\.br|weebly\.com|wordpress\.com|blogspot\.com)$/i;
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
  if (CONSTRUTORES.test(h)) return { tipo: 'construtor' };
  if (REDES.test(h)) return { tipo: 'rede' };
  return { tipo: 'site' };
}

/**
 * Julga um canal já com os destinos dos links seguidos.
 * @param {{inscritos:number, descricao:string, destinos:{url:string, final:string, tipo:string, plataforma?:string}[]}} c
 */
/** Palavras próprias do nome do canal (para saber se um site é dele ou de patrocinador). */
const palavras = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length >= 4 && !/^(oficial|canal|curso|cursos|escola|academy|confeitaria|financas|pessoais|ensina|com|para)$/.test(p));
export const siteDoCriador = (nome, url) => { const h = host(url).replace(/^www\./, ''); return palavras(nome).some((p) => h.includes(p)); };

export function avaliarCriador(c, { semProduto = false } = {}) {
  const motivos = [];
  if (c.atividade) {
    if (!(c.atividade.dias <= ATIVO.dias)) motivos.push(c.atividade.dias == null ? 'nenhum vídeo público' : `canal parado (último vídeo há ${c.atividade.dias} dias)`);
    else if (c.atividade.vistas != null && c.atividade.vistas < ATIVO.vistas) motivos.push(`pouca gente assiste (${c.atividade.vistas} visualizações por vídeo recente)`);
  }
  if (!Number.isFinite(c.inscritos)) motivos.push('inscritos ocultos');
  else if (c.inscritos < FAIXA.min) motivos.push(`pequeno (${c.inscritos} inscritos)`);
  else if (c.inscritos > FAIXA.max) motivos.push(`grande (${c.inscritos} inscritos: provável equipe)`);
  const vende = c.destinos.some((d) => d.tipo === 'plataforma') || PRODUTO.test(c.descricao || '');
  if (semProduto) {
    if (vende) motivos.push('já vende: entra na busca normal');
    else if (!ENSINA.test(`${c.video?.titulo || ''} ${c.descricao || ''}`)) motivos.push('não parece ensinar nada');
  } else if (!vende) motivos.push('sem produto à venda na descrição');
  const site = c.destinos.find((d) => d.tipo === 'site' && siteDoCriador(c.nome, d.final));
  if (site) motivos.push(`já tem página própria (${host(site.final)})`);
  const checkout = c.destinos.find((d) => d.tipo === 'plataforma');
  const links = c.destinos.find((d) => d.tipo === 'pagina-de-links');
  const construtor = c.destinos.find((d) => d.tipo === 'construtor');
  let dor = null;
  if (semProduto) dor = vende ? null : 'ensina e tem público, mas não vende nada ainda';
  else if (checkout) dor = `vende direto no checkout da ${checkout.plataforma}, sem página de vendas própria`;
  else if (construtor) dor = `vende por uma página de construtor (${host(construtor.final)}), sem página de vendas própria`;
  else if (links) dor = 'manda o público para uma página de links, sem página de vendas própria';
  else if (vende) dor = 'fala do produto, mas a descrição não leva a nenhuma página de vendas';
  const forca = checkout || construtor ? 3 : links ? 2 : dor ? 1 : 0;
  return { aprovado: motivos.length === 0 && Boolean(dor), motivos, dor, forca };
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

/**
 * Procura canais por tema e devolve os dados que importam para julgar.
 * Busca por VÍDEOS (teste real de 26/12: a busca por canal trouxe 24 de 25 canais com menos de 10 mil inscritos,
 * e o link do curso fica na descrição dos vídeos, não na do canal). Junta a descrição completa do vídeo
 * (videos.list, 1 unidade) à do canal. Custo: 1 search.list + 1 videos.list + 1 channels.list.
 */
export async function buscarCanais(consulta, { chave, max = 25, buscar = fetch } = {}) {
  if (!chave) throw new Error('falta a chave do YouTube (Configurações)');
  const s = await api('search', { part: 'snippet', type: 'video', q: consulta, maxResults: 50, regionCode: 'BR', relevanceLanguage: 'pt' }, { chave, buscar });
  const videoDe = new Map();
  for (const i of s.items || []) {
    const canal = i.snippet?.channelId;
    const video = i.id?.videoId;
    if (canal && video && !videoDe.has(canal)) videoDe.set(canal, video);
  }
  const ids = [...videoDe.keys()].slice(0, Math.min(max, 50));
  if (!ids.length) return [];
  const v = await api('videos', { part: 'snippet', id: ids.map((c) => videoDe.get(c)).join(',') }, { chave, buscar });
  const descVideo = new Map((v.items || []).map((i) => [i.snippet?.channelId, { titulo: i.snippet?.title || '', descricao: i.snippet?.description || '' }]));
  const c = await api('channels', { part: 'snippet,statistics', id: ids.join(',') }, { chave, buscar });
  return (c.items || []).map((i) => ({
    video: descVideo.get(i.id) ? { id: videoDe.get(i.id), titulo: descVideo.get(i.id).titulo } : null,
    id: i.id,
    nome: i.snippet?.title || '',
    usuario: i.snippet?.customUrl || null,
    url: i.snippet?.customUrl ? `https://www.youtube.com/${i.snippet.customUrl}` : `https://www.youtube.com/channel/${i.id}`,
    pais: i.snippet?.country || null,
    descricao: [i.snippet?.description || '', descVideo.get(i.id)?.descricao || ''].join('\n'),
    inscritos: i.statistics?.hiddenSubscriberCount ? NaN : Number(i.statistics?.subscriberCount),
    videos: Number(i.statistics?.videoCount),
  }));
}

/** Último vídeo e visualizações (mediana) dos 6 mais recentes. Custo: 2 unidades por canal. Falha não derruba a busca. */
export async function atividadeDoCanal(canal, { chave, buscar = fetch, agora = Date.now() }) {
  try {
    const p = await api('playlistItems', { part: 'contentDetails', playlistId: `UU${canal.id.slice(2)}`, maxResults: 6 }, { chave, buscar });
    const itens = (p.items || []).map((i) => i.contentDetails).filter((c) => c?.videoPublishedAt);
    if (!itens.length) return { dias: null, vistas: null };
    const dias = Math.floor((agora - Math.max(...itens.map((c) => Date.parse(c.videoPublishedAt)))) / 864e5);
    const v = await api('videos', { part: 'statistics', id: itens.map((c) => c.videoId).join(',') }, { chave, buscar });
    const vistas = (v.items || []).map((i) => Number(i.statistics?.viewCount)).filter(Number.isFinite).sort((a, b) => a - b);
    return { dias, vistas: vistas.length ? vistas[Math.floor(vistas.length / 2)] : null };
  } catch { return null; }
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
export async function cacarCriadores(consulta, { chave, max = 25, buscar = fetch, seguir = seguirLinkDaBio, semProduto = false, agora = Date.now() } = {}) {
  const canais = await buscarCanais(consulta, { chave, max, buscar });
  const saida = [];
  await Promise.all(canais.map(async (canal) => {
    if (canal.pais && canal.pais !== 'BR') { saida.push({ ...canal, destinos: [], email: null, aprovado: false, motivos: [`fora do Brasil (${canal.pais})`], dor: null }); return; }
    const destinos = await destinosDoCanal(canal, { seguir });
    let julgamento = avaliarCriador({ ...canal, destinos }, { semProduto });
    // Só gasta cota conferindo a atividade de quem passou no resto.
    const atividade = julgamento.aprovado ? await atividadeDoCanal(canal, { chave, buscar, agora }) : null;
    if (atividade) julgamento = avaliarCriador({ ...canal, destinos, atividade }, { semProduto });
    saida.push({ ...canal, destinos, atividade, email: emailDaDescricao(canal.descricao), ...julgamento });
  }));
  return saida.sort((a, b) => Number(b.aprovado) - Number(a.aprovado) || (b.forca || 0) - (a.forca || 0) || (b.inscritos || 0) - (a.inscritos || 0));
}
