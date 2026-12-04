import fs from 'node:fs';
import path from 'node:path';
import { escreverComModelo, assinatura } from './escritor-modelo.js';
import { escreverComApi } from './escritor-api.js';
import { montarBrief } from './brief.js';
import { registrarEdicao } from '../qualidade/aprendizado.js';
import { TIPOS_FRASE } from '../qualidade/texto.js';
import { classificarNivel } from '../regras/nivel.js';
import { montarCorpo } from '../qualidade/texto.js';

function guardar(ws, lead, dados, ator) {
  const nivel = classificarNivel({ texto: `${dados.assunto}\n${montarCorpo(dados.frases)}`, primeiroContato: true }).nivel;
  const r = ws.rascunhos.inserir({ leadId: lead.id, ...dados, nivel, estado: 'pronto', versoes: [], edicoes: 0 });
  ws.leads.atualizar(lead.id, { estado: 'rascunho', rascunhoId: r.id });
  ws.registro.anotar({ acao: 'rascunho-criado', regra: `escritor-${dados.escritor}`, ator, alvo: r.id, detalhe: { leadId: lead.id, variante: dados.variante } });
  return r;
}

export function criarRascunhoModelo(ws, leadId, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  const dados = escreverComModelo({ lead, provas: ws.provas.filtrar((p) => !p.obsoleta), config: ws.config(), textos: ws.textos(), aprendizado: ws.aprendizado() });
  return guardar(ws, lead, dados, ator);
}

/**
 * Elogio da 1ª mensagem do WhatsApp: o que chamou a atenção do Gabriel no perfil ou no site, escrito por ele.
 * Vira prova conferida (ninguém inventa elogio). Rascunho do modelo ainda não aprovado é refeito com ele.
 */
export function anotarElogio(ws, leadId, texto, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('lead não encontrado');
  const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!limpo) throw new Error('Escreva o que chamou sua atenção: vira o elogio da 1ª mensagem.');
  if (limpo.length > 220) throw new Error('Elogio longo demais: uma frase curta, como você falaria.');
  for (const p of ws.provas.filtrar((x) => x.leadId === leadId && x.codigo === 'elogio' && !x.obsoleta)) ws.provas.atualizar(p.id, { obsoleta: true });
  ws.provas.inserir({ leadId, codigo: 'elogio', tipo: 'conferencia', url: lead.site, data: new Date(ws.relogio()).toISOString(), conferida: true, valor: { texto: limpo }, rotulo: `Você anotou o que chamou sua atenção: "${limpo}"` });
  ws.leads.atualizar(leadId, { elogio: limpo });
  ws.registro.anotar({ acao: 'elogio-anotado', regra: 'conferencia-manual', ator, alvo: leadId });
  const r = lead.rascunhoId ? ws.rascunhos.obter(lead.rascunhoId) : null;
  if (r && r.estado === 'pronto' && r.escritor === 'modelo') {
    ws.rascunhos.atualizar(r.id, { estado: 'descartado' });
    return criarRascunhoModelo(ws, leadId, ator);
  }
  return null;
}

export async function criarRascunhoApi(ws, leadId, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  const brief = montarBrief(ws, leadId);
  const resposta = await escreverComApi(brief, ws.config());
  return guardar(ws, lead, normalizarResposta(resposta, ws.config(), brief), ator);
}

/** Pasta de pedidos ao Claude Code (dentro do workspace, fora do Git). */
function pastaPedidos(ws) {
  const p = path.join(ws.pasta, 'pedidos');
  fs.mkdirSync(p, { recursive: true });
  return p;
}

/**
 * Escritor padrão: o Claude Code da assinatura do usuário, sob pedido.
 * A ferramenta grava o brief; o usuário cola a instrução no Claude Code; depois importa a resposta.
 */
export function pedirAoClaudeCode(ws, leadId, ator = 'usuario') {
  const brief = montarBrief(ws, leadId);
  const pasta = pastaPedidos(ws);
  const arquivoPedido = path.join(pasta, `${leadId}.pedido.json`);
  const arquivoResposta = path.join(pasta, `${leadId}.resposta.json`);
  fs.writeFileSync(arquivoPedido, JSON.stringify(brief, null, 2));
  ws.registro.anotar({ acao: 'pedido-claude-code', regra: 'escritor-claude-code', ator, alvo: leadId });
  const instrucao = `Leia tools/prospeccao/escrita/INSTRUCOES-CLAUDE.md e o pedido em "${arquivoPedido}". Escreva o rascunho seguindo as instruções e salve o JSON em "${arquivoResposta}". Não envie nada.`;
  return { arquivoPedido, arquivoResposta, instrucao };
}

export function normalizarResposta(resposta, config, brief) {
  const canal = brief.canal || 'email';
  if (resposta && canal === 'whatsapp' && resposta.assunto === undefined) resposta.assunto = '';
  if (!resposta || typeof resposta.assunto !== 'string' || !Array.isArray(resposta.frases)) throw new Error('resposta sem "assunto" e "frases"');
  const frases = resposta.frases.map((f, i) => {
    if (typeof f.texto !== 'string' || !f.texto.trim()) throw new Error(`frase ${i + 1} sem texto`);
    if (!TIPOS_FRASE.includes(f.tipo)) throw new Error(`frase ${i + 1} com tipo inválido: ${f.tipo}`);
    return { paragrafo: Number.isInteger(f.paragrafo) ? f.paragrafo : 0, tipo: f.tipo, texto: f.texto.trim(), provaIds: Array.isArray(f.provaIds) ? f.provaIds.map(String) : [] };
  });
  if (!frases.some((f) => f.tipo === 'assinatura')) {
    const p = Math.max(...frases.map((f) => f.paragrafo)) + 1;
    const recusa = frases.filter((f) => f.tipo === 'recusa');
    const resto = frases.filter((f) => f.tipo !== 'recusa');
    const assin = canal === 'whatsapp' ? [{ paragrafo: p, tipo: 'assinatura', texto: config.remetente.nome }] : assinatura(config, p);
    return { idioma: brief.lead.idioma, variante: brief.variante, canal, escritor: resposta.escritor || 'claude-code', assunto: resposta.assunto.trim(), frases: [...resto, ...assin, ...recusa.map((f) => ({ ...f, paragrafo: p + 1 }))] };
  }
  return { idioma: brief.lead.idioma, variante: brief.variante, canal, escritor: resposta.escritor || 'claude-code', assunto: resposta.assunto.trim(), frases };
}

export function importarDoClaudeCode(ws, leadId, ator = 'usuario') {
  const arquivo = path.join(pastaPedidos(ws), `${leadId}.resposta.json`);
  if (!fs.existsSync(arquivo)) throw new Error('Ainda não há resposta do Claude Code para este lead.');
  const brief = JSON.parse(fs.readFileSync(path.join(pastaPedidos(ws), `${leadId}.pedido.json`), 'utf8'));
  const resposta = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const r = guardar(ws, ws.leads.obter(leadId), normalizarResposta({ ...resposta, escritor: 'claude-code' }, ws.config(), brief), ator);
  fs.renameSync(arquivo, `${arquivo}.importada-${Date.now()}`);
  return r;
}

/** Edição do usuário: guarda a versão anterior, conta edições e aprende as trocas. */
export function editarRascunho(ws, rascunhoId, { assunto, frases }, ator = 'usuario') {
  const atual = ws.rascunhos.obter(rascunhoId);
  if (!['pronto', 'aprovado'].includes(atual.estado)) throw new Error('rascunho não pode mais ser editado');
  if (atual.estado === 'aprovado') throw new Error('cancele o envio na fila antes de editar');
  const novasFrases = frases.map((f, i) => ({ ...atual.frases[i], ...f, provaIds: f.provaIds ?? atual.frases[i]?.provaIds ?? [] }));
  const { aprendizado, edicoes } = registrarEdicao(ws.aprendizado(), { rascunhoId, idioma: atual.idioma, antes: atual.frases, depois: novasFrases });
  ws.salvarAprendizado(aprendizado);
  const r = ws.rascunhos.atualizar(rascunhoId, (x) => ({
    ...x,
    versoes: [...x.versoes, { assunto: x.assunto, frases: x.frases, data: new Date(ws.relogio()).toISOString() }],
    assunto: assunto ?? x.assunto,
    frases: novasFrases,
    edicoes: x.edicoes + edicoes + (assunto !== undefined && assunto !== x.assunto ? 1 : 0),
  }));
  ws.registro.anotar({ acao: 'rascunho-editado', regra: 'edicao-manual', ator, alvo: rascunhoId, detalhe: { edicoes } });
  return r;
}

export function descartarLead(ws, leadId, motivo, ator = 'usuario') {
  ws.leads.atualizar(leadId, { estado: 'descartado', descarte: { motivo: motivo || 'descartado pelo usuário' } });
  const lead = ws.leads.obter(leadId);
  if (lead.rascunhoId) {
    const r = ws.rascunhos.obter(lead.rascunhoId);
    if (r && r.estado === 'pronto') ws.rascunhos.atualizar(r.id, { estado: 'descartado' });
  }
  ws.registro.anotar({ acao: 'descartado', regra: 'decisao-do-usuario', ator, alvo: leadId, detalhe: { motivo } });
}
