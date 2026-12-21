// Gera a prévia da página de um lead: o HTML (ponto de partida da entrega)
// e as imagens para mandar no WhatsApp. Custo zero: usa o navegador da ferramenta.
import fs from 'node:fs';
import path from 'node:path';
import { dadosDoLead, montarPaginaClinica } from './modelo-clinica.js';

// Só a primeira tela (14/12/2026): o resto da página ainda é genérico e não deve ir ao lead.
export const ARQUIVOS_PREVIA = {
  celular: 'previa-celular.png',
  pc: 'previa-pc.png',
};

const TIPOS_FOTO = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

/** Pasta do HTML da prévia do lead (fora do Git, dentro do workspace). */
export function pastaPrevia(ws, leadId) {
  return path.join(ws.pasta, 'previas', leadId);
}

/** Guarda a foto colada pelo Gabriel (de um post da própria pessoa) para a prévia. */
export function salvarFotoPrevia(ws, leadId, dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || '').trim());
  if (!m) throw new Error('Foto inválida: cole uma imagem (PNG, JPEG ou WebP).');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const pasta = pastaPrevia(ws, leadId);
  fs.mkdirSync(pasta, { recursive: true });
  for (const e of Object.keys(TIPOS_FOTO)) fs.rmSync(path.join(pasta, `foto.${e}`), { force: true });
  fs.writeFileSync(path.join(pasta, `foto.${ext}`), Buffer.from(m[2], 'base64'));
}

/** Largura e altura de um PNG ou JPEG (só o cabeçalho), ou null. */
export function dimensoesImagem(buf) {
  if (!buf || buf.length < 24) return null;
  if (buf.readUInt32BE(0) === 0x89504e47) return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { altura: buf.readUInt16BE(i + 5), largura: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  // WebP (prints colados no chat costumam vir assim): VP8X, VP8 (com perda) ou VP8L (sem perda).
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const tipo = buf.toString('ascii', 12, 16);
    if (tipo === 'VP8X') return { largura: 1 + buf.readUIntLE(24, 3), altura: 1 + buf.readUIntLE(27, 3) };
    if (tipo === 'VP8 ') return { largura: buf.readUInt16LE(26) & 0x3fff, altura: buf.readUInt16LE(28) & 0x3fff };
    if (tipo === 'VP8L') { const b = buf.readUInt32LE(21); return { largura: (b & 0x3fff) + 1, altura: ((b >> 14) & 0x3fff) + 1 }; }
  }
  return null;
}

/** Foto boa para ocupar o topo: pelo menos 480 px de largura (o recorte do círculo do perfil fica abaixo disso). */
export const LARGURA_FOTO_TOPO = 480;

function fotoNitida(pasta) {
  for (const ext of Object.keys(TIPOS_FOTO)) {
    const arq = path.join(pasta, `foto.${ext}`);
    if (fs.existsSync(arq)) return (dimensoesImagem(fs.readFileSync(arq))?.largura || 0) >= LARGURA_FOTO_TOPO;
  }
  return false;
}

function fotoComoDataUrl(pasta, nome = 'foto') {
  for (const [ext, tipo] of Object.entries(TIPOS_FOTO)) {
    const arq = path.join(pasta, `${nome}.${ext}`);
    if (fs.existsSync(arq)) return `data:${tipo};base64,${fs.readFileSync(arq).toString('base64')}`;
  }
  return '';
}

/**
 * Monta o HTML da prévia e, com um navegador, tira as imagens.
 * `abrir` permite trocar o navegador nos testes.
 */
export async function gerarPrevia(ws, leadId, { navegador = null, abrir = null, relogio = Date.now, ator = 'gabriel' } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const dados = dadosDoLead(lead);
  if (!dados.nome) throw new Error('Falta o nome do lead para montar a prévia.');
  if (!dados.cidade) throw new Error('Falta a cidade do lead para montar a prévia.');

  const pasta = pastaPrevia(ws, leadId);
  fs.mkdirSync(pasta, { recursive: true });
  dados.foto = fotoComoDataUrl(pasta);
  // Imagem de ambiente gerada por IA (consultório nas cores da marca): vai no topo; a foto real fica em "Quem atende".
  dados.ambiente = fotoComoDataUrl(pasta, 'ambiente');
  dados.fotoNitida = fotoNitida(pasta);
  const html = montarPaginaClinica(dados, { previa: true });
  const arquivoHtml = path.join(pasta, 'index.html');
  fs.writeFileSync(arquivoHtml, html);

  const capturas = path.join(ws.pastaCapturas, leadId);
  fs.mkdirSync(capturas, { recursive: true });
  let proprio = null;
  const nav = navegador || (proprio = await (abrir ? abrir() : (await import('../analise/analisar.js')).abrirNavegador()));
  try {
    const celular = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await celular.setContent(html, { waitUntil: 'load' });
    // Na primeira tela, o botão flutuante cobriria os procedimentos.
    await celular.addStyleTag({ content: '.flutuante{display:none}' });
    await celular.screenshot({ path: path.join(capturas, ARQUIVOS_PREVIA.celular) });
    await celular.close();
    fs.rmSync(path.join(capturas, 'previa-completa.png'), { force: true });
    const pc = await nav.newPage({ viewport: { width: 1366, height: 768 } });
    await pc.setContent(html, { waitUntil: 'load' });
    await pc.addStyleTag({ content: '.flutuante{display:none}' });
    await pc.screenshot({ path: path.join(capturas, ARQUIVOS_PREVIA.pc) });
    await pc.close();
  } finally {
    if (proprio) await proprio.close();
  }

  const previa = { geradaEm: new Date(relogio()).toISOString(), arquivos: { ...ARQUIVOS_PREVIA }, procedimentos: dados.procedimentos.map((p) => p.titulo), comFoto: Boolean(dados.foto), frase: dados.frase || '' };
  ws.leads.atualizar(leadId, { previa });
  ws.registro.anotar({ acao: 'previa-gerada', regra: 'previa-sem-custo', ator, alvo: leadId, detalhe: { procedimentos: previa.procedimentos } });
  return { ...previa, html: arquivoHtml };
}
