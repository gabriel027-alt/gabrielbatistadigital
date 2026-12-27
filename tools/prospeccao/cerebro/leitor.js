import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Leitura do cérebro para a tela /cerebro: agentes (.claude/agents), memória (cerebro/memoria),
 * ideias a testar, execuções e propostas do analista (essas duas no workspace, fora do Git).
 * Só leitura, menos decidirProposta, que grava a decisão do Gabriel.
 */
const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const PASTA_MEMORIA = path.join(AQUI, 'memoria');
export const PASTA_AGENTES = path.join(AQUI, '..', '..', '..', '.claude', 'agents');

/** Ordem e papel de cada agente na tela (o arquivo manda na descrição; aqui só o rótulo curto). */
export const ORDEM_AGENTES = [
  { id: 'cacador', rotulo: 'Caçador', papel: 'acha candidatos por cidade e nicho' },
  { id: 'qualificador', rotulo: 'Qualificador', papel: 'filtra e prova a dor no Google' },
  { id: 'redator', rotulo: 'Redator', papel: 'escreve na sua voz' },
  { id: 'produtor', rotulo: 'Produtor', papel: 'página-prévia e vídeo do lead quente' },
  { id: 'revisor', rotulo: 'Revisor', papel: 'nota antes de qualquer "pronto"' },
  { id: 'analista', rotulo: 'Analista', papel: 'números de sexta e regras novas' },
  { id: 'radar', rotulo: 'Radar', papel: 'políticas, leis, ferramentas e tendências' },
  { id: 'juridico', rotulo: 'Jurídico', papel: 'contratos e riscos pela lei brasileira' },
];

const lerTexto = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^﻿/, '') : '');

/** Frontmatter simples (chave: valor) de um arquivo de agente. */
export function lerFrontmatter(texto) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(texto);
  if (!m) return {};
  const out = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const i = linha.indexOf(':');
    if (i > 0) out[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  return out;
}

function lerJsonl(arquivo) {
  if (!fs.existsSync(arquivo)) return [];
  return fs.readFileSync(arquivo, 'utf8').split(/\r?\n/).filter(Boolean).flatMap((l) => {
    try { return [JSON.parse(l)]; } catch { return []; }
  });
}

/** Execuções registradas pelo coordenador: {agente, inicio, fim, tarefa, entregou, ok}. */
export function lerExecucoes(ws) {
  return lerJsonl(path.join(ws.pasta, 'cerebro-execucoes.jsonl'));
}

export function registrarExecucao(ws, exec) {
  fs.appendFileSync(path.join(ws.pasta, 'cerebro-execucoes.jsonl'), JSON.stringify({ ...exec, em: new Date(ws.relogio()).toISOString() }) + '\n');
}

/** "trabalhando" vale por até 45 minutos sem novidade; depois disso o cartão volta a parado. */
export const TRABALHANDO_MAX_MS = 45 * 60 * 1000;

/** Estado atual de um agente a partir das execuções: parado, trabalhando (quantos ao mesmo tempo), entregou ou falhou. */
function estadoDe(minhas, agora) {
  const porTarefa = new Map();
  for (const e of minhas) porTarefa.set(e.tarefa, e);
  const ativos = [...porTarefa.values()].filter((e) => e.estado === 'trabalhando' && agora - Date.parse(e.em) < TRABALHANDO_MAX_MS);
  const ultima = minhas[minhas.length - 1] || null;
  if (ativos.length) return { estado: 'trabalhando', ativos, ultima };
  return { estado: ultima ? (ultima.estado === 'falhou' ? 'falhou' : 'entregou') : 'parado', ativos: [], ultima };
}

export function lerAgentes(ws, pasta = PASTA_AGENTES) {
  const execs = lerExecucoes(ws);
  const agora = ws.relogio();
  return ORDEM_AGENTES.map((a) => {
    const fm = lerFrontmatter(lerTexto(path.join(pasta, `${a.id}.md`)));
    const minhas = execs.filter((e) => e.agente === a.id);
    const entregas = minhas.filter((e) => e.estado === 'entregou').length;
    return { ...a, existe: Boolean(fm.name), modelo: fm.model || '?', descricao: fm.description || '', ...estadoDe(minhas, agora), vezes: entregas };
  });
}

/** Linha do tempo de um dia (fuso de Brasília), mais recente primeiro. */
export function lerLinhaDoTempo(ws, fuso = 'America/Sao_Paulo') {
  const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(d);
  const hoje = dia(new Date(ws.relogio()));
  return lerExecucoes(ws).filter((e) => dia(new Date(e.em)) === hoje).reverse();
}

/** Arquivos da memória com título (primeiro #), data de "Atualizado em" e número de regras (itens de lista). */
export function lerMemoria(pasta = PASTA_MEMORIA) {
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const t = lerTexto(path.join(pasta, f));
    const titulo = (/^#\s+(.+)$/m.exec(t) || [, f])[1].trim();
    const atualizado = (/Atualizado em ([0-9/]+)/.exec(t) || [])[1] || null;
    const regras = (t.match(/^\s*[-|] /gm) || []).length;
    const secoes = [...t.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());
    return { arquivo: f, titulo, atualizado, regras, secoes };
  });
}

/** Linhas da tabela de ideias-a-testar.md: {ideia, vale, custo, quando}. */
export function lerIdeias(pasta = PASTA_MEMORIA) {
  const t = lerTexto(path.join(pasta, 'ideias-a-testar.md'));
  return t.split(/\r?\n/).filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l)).slice(1).map((l) => {
    const c = l.split('|').slice(1, -1).map((x) => x.trim().replace(/\*\*/g, ''));
    return { ideia: c[0], vale: c[1], custo: c[2], quando: c[3] };
  }).filter((x) => x.ideia);
}

const arquivoPropostas = (ws) => path.join(ws.pasta, 'cerebro-propostas.json');

/** Propostas do analista: [{id, arquivo, mudanca, prova, risco, criadaEm, decisao?, decididaEm?}]. */
export function lerPropostas(ws) {
  try { return JSON.parse(lerTexto(arquivoPropostas(ws)) || '[]'); } catch { return []; }
}

/** Uma proposta nova do analista, do radar ou do jurídico, para o Gabriel aprovar na tela Cérebro. Repetida (mesma mudança no mesmo arquivo, ainda aberta) não entra de novo. */
export function adicionarProposta(ws, { autor = 'analista', arquivo, mudanca, prova, risco = '' }) {
  if (!String(arquivo || '').trim() || !String(mudanca || '').trim() || !String(prova || '').trim()) throw new Error('A proposta precisa de arquivo, mudança e prova.');
  const lista = lerPropostas(ws);
  const repetida = lista.find((p) => !p.decisao && p.arquivo === arquivo.trim() && p.mudanca === mudanca.trim());
  if (repetida) return { ...repetida, repetida: true };
  const p = { id: `prop_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, autor, arquivo: arquivo.trim(), mudanca: mudanca.trim(), prova: prova.trim(), risco: String(risco).trim(), criadaEm: new Date(ws.relogio()).toISOString() };
  lista.push(p);
  fs.writeFileSync(arquivoPropostas(ws), JSON.stringify(lista, null, 2));
  ws.registro.anotar({ acao: 'cerebro-proposta-nova', ator: autor, alvo: p.id, detalhe: { arquivo: p.arquivo } });
  return p;
}

export function decidirProposta(ws, id, decisao) {
  if (!['aprovada', 'recusada'].includes(decisao)) throw new Error('Decisão inválida.');
  const lista = lerPropostas(ws);
  const p = lista.find((x) => x.id === id);
  if (!p) throw new Error('Proposta não encontrada.');
  if (p.decisao) throw new Error('Essa proposta já foi decidida.');
  p.decisao = decisao;
  p.decididaEm = new Date(ws.relogio()).toISOString();
  fs.writeFileSync(arquivoPropostas(ws), JSON.stringify(lista, null, 2));
  ws.registro.anotar({ acao: 'cerebro-proposta', ator: 'gabriel', alvo: id, detalhe: { decisao } });
  return p;
}
