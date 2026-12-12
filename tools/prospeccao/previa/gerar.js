// Gera a prévia da página de um lead: o HTML (ponto de partida da entrega)
// e as imagens para mandar no WhatsApp. Custo zero: usa o navegador da ferramenta.
import fs from 'node:fs';
import path from 'node:path';
import { dadosDoLead, montarPaginaClinica } from './modelo-clinica.js';

export const ARQUIVOS_PREVIA = {
  celular: 'previa-celular.png',
  completa: 'previa-completa.png',
  pc: 'previa-pc.png',
};

/** Pasta do HTML da prévia do lead (fora do Git, dentro do workspace). */
export function pastaPrevia(ws, leadId) {
  return path.join(ws.pasta, 'previas', leadId);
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

  const html = montarPaginaClinica(dados, { previa: true });
  const pasta = pastaPrevia(ws, leadId);
  fs.mkdirSync(pasta, { recursive: true });
  const arquivoHtml = path.join(pasta, 'index.html');
  fs.writeFileSync(arquivoHtml, html);

  const capturas = path.join(ws.pastaCapturas, leadId);
  fs.mkdirSync(capturas, { recursive: true });
  let proprio = null;
  const nav = navegador || (proprio = await (abrir ? abrir() : (await import('../analise/analisar.js')).abrirNavegador()));
  try {
    const celular = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await celular.setContent(html, { waitUntil: 'load' });
    await celular.screenshot({ path: path.join(capturas, ARQUIVOS_PREVIA.celular) });
    // Na imagem da página inteira, o botão flutuante cobriria o meio do conteúdo.
    await celular.addStyleTag({ content: '.flutuante{display:none}' });
    await celular.screenshot({ path: path.join(capturas, ARQUIVOS_PREVIA.completa), fullPage: true });
    await celular.close();
    const pc = await nav.newPage({ viewport: { width: 1366, height: 768 } });
    await pc.setContent(html, { waitUntil: 'load' });
    await pc.screenshot({ path: path.join(capturas, ARQUIVOS_PREVIA.pc) });
    await pc.close();
  } finally {
    if (proprio) await proprio.close();
  }

  const previa = { geradaEm: new Date(relogio()).toISOString(), arquivos: { ...ARQUIVOS_PREVIA }, procedimentos: dados.procedimentos.map((p) => p.titulo) };
  ws.leads.atualizar(leadId, { previa });
  ws.registro.anotar({ acao: 'previa-gerada', regra: 'previa-sem-custo', ator, alvo: leadId, detalhe: { procedimentos: previa.procedimentos } });
  return { ...previa, html: arquivoHtml };
}
