import fs from 'node:fs';
import path from 'node:path';
import { buscarTavily } from '../busca/fontes.js';
import { dimensoesImagem } from '../previa/gerar.js';
import { lerLinhasComCaixas, ocrDisponivel } from '../nucleo/ocr-windows.js';

/**
 * Provas do diagnóstico (21/12/2026): o que faz o diagnóstico ser dela e não um modelo ("teste da troca" do
 * design system). Tudo real e com origem: o print do Google e do perfil que o Gabriel tirou, os primeiros
 * resultados de uma busca na web feita no dia, e a prévia da página dela. Nada inventado; o que não existe fica de fora.
 */

const EXT = ['.png', '.jpg', '.jpeg', '.webp'];
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

/** Procedimento que a paciente pesquisaria, lido da bio e do nicho (o primeiro que aparecer, do mais específico). */
const PROCEDIMENTOS = [
  [/clareamento/i, 'clareamento dental'], [/lente[s]? de contato|lentes dentais/i, 'lentes de contato dental'],
  [/faceta/i, 'facetas dentárias'], [/harmoniza[cç][aã]o orofacial|\bhof\b/i, 'harmonização orofacial'],
  [/harmoniza[cç][aã]o/i, 'harmonização facial'], [/botox|toxina/i, 'botox'], [/preenchimento|labial|l[aá]bios/i, 'preenchimento labial'],
  [/emagrec/i, 'emagrecimento'], [/implante/i, 'implante dentário'], [/ortodont|aparelho/i, 'ortodontia'],
  [/biom[eé]dic/i, 'estética facial'], [/est[eé]tic/i, 'estética facial'], [/dent|odonto/i, 'dentista'],
];
export function procedimentoDaLead(lead) {
  const texto = `${lead.instagram?.bio || ''} ${lead.nicho || ''}`;
  return PROCEDIMENTOS.find(([re]) => re.test(texto))?.[1] || 'tratamento';
}

/** Copia um print para previas/<id>/prova-<tipo>.<ext> (o anterior do mesmo tipo é trocado). */
export function guardarProva(ws, leadId, tipo, origem) {
  const ext = path.extname(origem).toLowerCase();
  if (!EXT.includes(ext)) throw new Error(`Print em formato não aceito (${ext}): use PNG, JPG ou WebP.`);
  const pasta = path.join(ws.pasta, 'previas', leadId);
  fs.mkdirSync(pasta, { recursive: true });
  for (const e of EXT) fs.rmSync(path.join(pasta, `prova-${tipo}${e}`), { force: true });
  const destino = path.join(pasta, `prova-${tipo}${ext}`);
  fs.copyFileSync(origem, destino);
  fs.rmSync(path.join(pasta, `prova-${tipo}.ocr.json`), { force: true });
  return destino;
}

function acharProva(ws, leadId, tipo) {
  const pasta = path.join(ws.pasta, 'previas', leadId);
  for (const e of EXT) { const f = path.join(pasta, `prova-${tipo}${e}`); if (fs.existsSync(f)) return f; }
  return null;
}

/** Onde marcar cada ponto no print do perfil: a linha do OCR que mostra o problema (o OCR erra letras: padrões frouxos). */
const LINK = /wa[^a-z0-9]?[mn][e3v]?|api\.?wh|whats|\d{9,}|linktr|bio\.site|linkme|pink\.|beacons|contate|taplink|https?:|www\./i;
const MARCAS = {
  'link-direto-whatsapp': /wa[^a-z0-9]?[mn][e3v]?|api\.?wh|whats|\d{9,}/i,
  'whatsapp-sem-mensagem': /wa[^a-z0-9]?[mn][e3v]?|api\.?wh|whats|\d{9,}/i,
  'link-agregador': /linktr|bio\.site|linkme|pink\.|beacons|contate|linkbio|taplink/i,
  'sem-site': LINK,
  'pagina-construtor': /canva|wix|carrd|sites\.google|notion/i,
  'bio-sem-chamada': /agende|agendamento|marque|consulta|avalia/i,
};

/**
 * Lê o print do perfil (OCR do Windows, guardado ao lado do print) e devolve onde cada ponto aparece. Só vale o que
 * está no cabeçalho do perfil (dos números até o fim da bio): a barra do navegador e os favoritos ficam de fora,
 * no recorte e nas marcas. Vários pontos na mesma linha dividem a marca.
 */
export async function lerPerfil(ws, leadId, achados, { ler = lerLinhasComCaixas } = {}) {
  const arquivo = acharProva(ws, leadId, 'perfil');
  if (!arquivo) return null;
  const buf = fs.readFileSync(arquivo);
  const dim = dimensoesImagem(buf);
  if (!dim) return null;
  const cache = arquivo.replace(/\.[a-z]+$/i, '.ocr.json');
  let linhas = [];
  if (fs.existsSync(cache)) linhas = JSON.parse(fs.readFileSync(cache, 'utf8'));
  else if (ocrDisponivel() || ler !== lerLinhasComCaixas) {
    try { linhas = await ler(buf, { pastaTemp: path.join(ws.pasta, 'tmp') }); fs.writeFileSync(cache, JSON.stringify(linhas)); } catch { linhas = []; }
  }
  const src = `data:${MIME[path.extname(arquivo).toLowerCase()]};base64,${buf.toString('base64')}`;
  const ancora = linhas.find((l) => /seguidores|publica[cç]|followers|posts/i.test(l.texto));
  if (!ancora) return { src, dim, recorte: { x: 0, y: 0, w: dim.largura, h: dim.altura }, marcas: [] };
  // O cabeçalho: das linhas um pouco acima dos números (nome) até ~14 linhas abaixo, na mesma coluna de texto.
  const alturaLinha = Math.max(8, ancora.h);
  const cabecalho = linhas.filter((l) => l.y >= ancora.y - alturaLinha * 4 && l.y <= ancora.y + Math.max(160, alturaLinha * 14) && l.x >= ancora.x - ancora.w * 0.6 && l.x <= ancora.x + ancora.w * 1.6);
  const bio = cabecalho.filter((l) => l.y > ancora.y);
  const marcas = [];
  for (const a of achados) {
    const re = MARCAS[a.id];
    const linha = re && bio.find((l) => re.test(l.texto));
    if (!linha) continue;
    const ja = marcas.find((m) => m.y === linha.y);
    if (ja) ja.ids.push(a.id); else marcas.push({ ids: [a.id], x: linha.x, y: linha.y, w: linha.w, h: linha.h });
  }
  const x1 = Math.min(...cabecalho.map((l) => l.x)), x2 = Math.max(...cabecalho.map((l) => l.x + l.w));
  const y1 = Math.min(...cabecalho.map((l) => l.y)), y2 = Math.max(...cabecalho.map((l) => l.y + l.h));
  const larg = x2 - x1;
  // A foto do perfil fica à esquerda do texto no computador (e acima dele no celular): uma folga cobre os dois.
  const x = Math.max(0, Math.round(x1 - larg * 0.5)), y = Math.max(0, Math.round(y1 - alturaLinha * 3));
  const recorte = { x, y, w: Math.min(dim.largura - x, Math.round(x2 + larg * 0.15) - x), h: Math.min(dim.altura - y, Math.round(y2 + alturaLinha * 3) - y) };
  return { src, dim, recorte, marcas };
}
/** O print da busca no Google, como veio (o Gabriel tira no celular). */
export function lerBusca(ws, leadId) {
  const arquivo = acharProva(ws, leadId, 'busca');
  if (!arquivo) return null;
  const buf = fs.readFileSync(arquivo);
  return { src: `data:${MIME[path.extname(arquivo).toLowerCase()]};base64,${buf.toString('base64')}`, dim: dimensoesImagem(buf) };
}

/** Título curto, cortado no fim de uma palavra (nunca no meio). */
export function encurtar(s, max = 64) {
  if (s.length <= max) return s;
  const corte = s.slice(0, max);
  return `${corte.slice(0, corte.lastIndexOf(' ')).replace(/[\s,:;·(-]+$/, '')}…`;
}

/** Domínio legível de um endereço. */
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/**
 * Quem aparece para "procedimento em cidade": os primeiros resultados de uma busca na web (Tavily), guardados
 * em previas/<id>/busca-web.json para não gastar crédito de novo. Tira a própria lead e redes sociais.
 */
export async function concorrentesDaBusca(ws, lead, { buscar = fetch, relogio = Date.now } = {}) {
  const pasta = path.join(ws.pasta, 'previas', lead.id);
  const cache = path.join(pasta, 'busca-web.json');
  if (fs.existsSync(cache)) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  const chave = ws.privado().tavilyChave;
  if (!chave || !lead.cidade) return null;
  const consulta = `${procedimentoDaLead(lead)} em ${lead.cidade}`;
  let resultados;
  try { resultados = await buscarTavily(consulta, chave, buscar); } catch { return null; }
  const proprio = (lead.instagram?.usuario || '').toLowerCase();
  const fora = /instagram\.com|facebook\.com|tiktok\.com|youtube\.com|wikipedia|gov\.br|reclameaqui/i;
  const lista = resultados
    .filter((r) => !fora.test(r.url) && !(proprio && r.url.toLowerCase().includes(proprio)))
    .slice(0, 5)
    .map((r) => ({ titulo: encurtar(r.titulo.replace(/\s*[|–]\s*[^|–]*$/, '').trim()) || dominio(r.url), dominio: dominio(r.url) }));
  const dado = { consulta, data: new Date(relogio()).toLocaleDateString('pt-BR'), lista };
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(cache, JSON.stringify(dado, null, 2));
  return dado;
}
