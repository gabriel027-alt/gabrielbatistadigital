import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { executarRodada, lerRotacaoTexto, configRodada, resumosDe, textoResumo, migrarRotacao, proporRotacao, aprovarProposta, alternarBloco, ROTACAO_ANTIGA, VERSAO_ROTACAO } from '../rodada/rodada.js';
import { pausar } from '../regras/operacoes.js';
import { aprovar } from '../regras/checklist.js';
import { Colecao } from '../nucleo/armazenamento.js';
import { RAIZ_FERRAMENTA } from '../nucleo/caminhos.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura, desligarEnsaio, pastaTemporaria } from './ajuda.js';

/** Busca falsa: um lead bom por chamada, sem rede. */
function buscaFalsa(chamadas) {
  return async (ws, pedido) => {
    chamadas.push(pedido.cidade);
    const lead = ws.leads.inserir({ empresa: `Limpeza ${pedido.cidade}`, site: `https://${pedido.cidade.toLowerCase()}.test`, dominio: `${pedido.cidade.toLowerCase()}-${chamadas.length}.test`, cidade: pedido.cidade, regiao: pedido.regiao, pais: pedido.pais, idioma: pedido.idioma, nicho: pedido.nicho, emails: [`a@${pedido.cidade.toLowerCase()}.test`], estado: 'analisado', nota: 40, motivos: [], fonte: 'teste' });
    ws.provas.inserir({ leadId: lead.id, codigo: 'captura-celular', tipo: 'captura', rotulo: 'Captura', valor: {} });
    ws.provas.inserir({ leadId: lead.id, codigo: 'sem-viewport', tipo: 'medicao', rotulo: 'Sem viewport', valor: {} });
    return ws.buscas.inserir({ ...pedido, encontrados: 3, leadIds: [lead.id], descartados: [{ dominio: 'rede.test', motivo: 'franquia (rede)' }], erros: [] });
  };
}
const semMudanca = async () => ({ mudou: false, continua: true, antes: 'sem-viewport', depois: 'sem-viewport' });

/** Workspace de teste com uma rotação já aprovada (os testes antigos usam a de limpeza como exemplo). */
function wsComRotacao(op) {
  const ws = criarWsTeste(op);
  ws.alterarConfig((c) => { c.rodada = { versao: VERSAO_ROTACAO, rotacao: ROTACAO_ANTIGA, proximo: 0, maximo: 10 }; });
  return ws;
}

test('rotação nova: aguardando aprovação, a rodada não busca, só mede de novo a fila, e não grava brief', async () => {
  const ws = criarWsTeste();
  const { lead } = criarRascunhoPronto(ws, 2);
  const chamadas = [];
  const medidos = [];
  const r = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: async (w, id) => { medidos.push(id); return { mudou: false, continua: true }; } });
  assert.equal(r.estado, 'ok');
  assert.deepEqual(chamadas, [], 'nenhuma busca nova');
  assert.deepEqual(medidos, [lead.id], 'mede de novo a fila');
  assert.equal(r.resumo.semBusca, 'rotação nova aguardando sua aprovação');
  assert.equal(r.resumo.briefs.length, 0);
  assert.match(textoResumo(r.resumo), /Sem busca nova \(rotação nova aguardando sua aprovação\)/);
  const cr = configRodada(ws.config());
  assert.equal(cr.proposta.estado, 'aguardando');
  assert.ok(!cr.rotacao.some((x) => /house cleaning/.test(x.nicho)), 'limpeza saiu da rotação ativa');
  assert.equal(cr.retirados.length, 4, 'itens retirados ficam registrados');
  assert.equal(cr.proximo, 0, 'sem busca, a rotação não anda');
});

test('rotação nova: proposta tem Brasil (WhatsApp, MG; capitais desligadas) e EUA (e-mail); aprovar libera a busca', async () => {
  const ws = criarWsTeste();
  migrarRotacao(ws);
  const p = configRodada(ws.config()).proposta;
  const br = p.itens.filter((x) => x.pais === 'BR');
  const us = p.itens.filter((x) => x.pais === 'US');
  assert.ok(br.every((x) => x.canal === 'whatsapp' && x.idioma === 'pt-BR'));
  assert.ok(us.every((x) => x.canal === 'email' && x.idioma === 'en'));
  assert.deepEqual([...new Set(us.map((x) => x.nicho))], ['med spa', 'cosmetic dentist', 'dental clinic']);
  assert.deepEqual([...new Set(us.map((x) => x.cidade))], ['Raleigh', 'Charlotte', 'Austin', 'Tampa']);
  assert.deepEqual([...new Set(br.filter((x) => x.ativo).map((x) => x.cidade))], ['Belo Horizonte', 'Montes Claros', 'Uberlândia', 'Juiz de Fora', 'Contagem']);
  assert.ok(br.filter((x) => x.bloco === 'brasil-capitais').every((x) => x.ativo === false), 'capitais desligadas');
  assert.equal(p.itens[0].cidade, 'Belo Horizonte');
  aprovarProposta(ws, 'usuario');
  assert.throws(() => aprovarProposta(ws, 'usuario'), /aguardando/, 'aprovar duas vezes não faz nada');
  const cr = configRodada(ws.config());
  assert.equal(cr.proposta.estado, 'aprovada');
  assert.equal(cr.ativos.length, 30 + 10 + 12);
  const brAtivos = cr.ativos.filter((x) => x.pais === 'BR');
  const comSec = brAtivos.filter((x) => x.bloco === 'brasil-secretaria');
  assert.equal(comSec.length, 10, 'dentista e cirurgia plástica continuam ligados');
  assert.ok(comSec.length * 3 === brAtivos.length - comSec.length, 'mas aparecem 1 a cada 3');
  assert.equal(brAtivos.findIndex((x) => x.bloco === 'brasil-secretaria'), 3, 'o primeiro vem depois de 3 de quem atende');
  assert.ok(ws.registro.ler().some((l) => l.acao === 'rotacao-aprovada'));
  const chamadas = [];
  const r = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.deepEqual(chamadas, ['Belo Horizonte']);
  assert.equal(r.resumo.item.canal, 'whatsapp');
  // Ligar o bloco das capitais acrescenta os itens dele aos ativos.
  alternarBloco(ws, 'brasil-capitais', true);
  assert.equal(configRodada(ws.config()).ativos.length, 30 + 10 + 12 + 30);
  // Migração roda uma vez só.
  assert.equal(migrarRotacao(ws), false);
});

test('rodada: busca o próximo item, escreve pelo modelo (sem brief para o Claude Code), avança a rotação, não envia nada', async () => {
  const ws = wsComRotacao();
  const chamadas = [];
  const r = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.equal(r.estado, 'ok');
  assert.deepEqual(chamadas, ['Raleigh']);
  assert.equal(r.resumo.novos.length, 1);
  assert.equal(r.resumo.descartados[0].motivo, 'franquia (rede)');
  assert.equal(r.resumo.briefs.length, 0, 'nenhum brief: o Claude Code não gasta tokens na rodada');
  assert.equal(r.resumo.rascunhos.length + r.resumo.semRascunho.length, 1, 'o lead novo foi escrito pelo modelo ou tem o motivo de não ter sido');
  assert.ok(!fs.existsSync(path.join(ws.pasta, 'pedidos')) || fs.readdirSync(path.join(ws.pasta, 'pedidos')).length === 0);
  assert.equal(configRodada(ws.config()).proximo, 1);
  assert.equal(ws.fila.todos().length, 0, 'rodada nunca agenda');
  assert.equal(resumosDe(ws).length, 1);
  assert.ok(ws.registro.ler().some((l) => l.acao === 'rodada-concluida'));
  assert.equal(ws.registro.verificar().ok, true);
  assert.ok(!fs.existsSync(path.join(ws.pasta, 'rodada.trava')), 'trava solta no fim');
});

test('rodada: idempotente no mesmo turno; --forcar roda de novo; outro turno pega o item seguinte', async () => {
  const ws = wsComRotacao();
  const chamadas = [];
  await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  const segunda = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.equal(segunda.estado, 'pulada');
  assert.deepEqual(chamadas, ['Raleigh']);
  ws.avancar(5 * 3600000); // 10h → 15h: turno da tarde
  const tarde = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.equal(tarde.estado, 'ok');
  assert.deepEqual(chamadas, ['Raleigh', 'Charlotte']);
  const forcada = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca, forcar: true });
  assert.equal(forcada.estado, 'ok');
  assert.deepEqual(chamadas, ['Raleigh', 'Charlotte', 'Durham']);
});

test('rodada: respeita "Pausar tudo" (não busca nem mede nada)', async () => {
  const ws = wsComRotacao();
  pausar(ws, 'teste');
  const chamadas = [];
  const r = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: async () => { throw new Error('não deveria medir'); } });
  assert.equal(r.estado, 'pausada');
  assert.deepEqual(chamadas, []);
  assert.equal(configRodada(ws.config()).proximo, 0, 'pausada não avança a rotação');
});

test('rodada: outra rodada viva em andamento → esta não faz nada', async () => {
  const ws = wsComRotacao();
  fs.writeFileSync(path.join(ws.pasta, 'rodada.trava'), JSON.stringify({ pid: process.pid, desde: new Date().toISOString() }));
  const chamadas = [];
  const r = await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.equal(r.estado, 'ocupada');
  assert.deepEqual(chamadas, []);
  // Trava de processo que já morreu é desfeita.
  fs.writeFileSync(path.join(ws.pasta, 'rodada.trava'), JSON.stringify({ pid: 999999, desde: new Date().toISOString() }));
  assert.equal((await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca })).estado, 'ok');
});

test('rodada: mede de novo a fila; aprovado cujo problema sumiu sai da fila (nada é agendado)', async () => {
  const ws = wsComRotacao();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 2);
  const { item } = aprovar(ws, rascunhoId);
  const medidos = [];
  const sumiu = async (w, id) => { medidos.push(id); return { mudou: true, continua: false, antes: 'overflow-horizontal', depois: '' }; };
  const r = await executarRodada(ws, { buscaFn: buscaFalsa([]), reanalisarFn: sumiu });
  assert.deepEqual(medidos, [lead.id], 'só quem já estava na fila é medido de novo');
  assert.equal(r.resumo.mudaram.length, 1);
  assert.equal(ws.fila.obter(item.id).estado, 'cancelado');
  assert.equal(ws.fila.filtrar((f) => f.estado === 'agendado').length, 0);
});

test('rodada: falha marca "falhou", solta a trava e propaga o erro', async () => {
  const ws = wsComRotacao();
  await assert.rejects(executarRodada(ws, { buscaFn: async () => { throw new Error('rede caiu'); }, reanalisarFn: semMudanca }), /rede caiu/);
  const rods = new Colecao(ws.pasta, 'rodadas', 'rod').todos();
  assert.equal(rods.at(-1).estado, 'falhou');
  assert.ok(!fs.existsSync(path.join(ws.pasta, 'rodada.trava')));
  assert.equal(configRodada(ws.config()).proximo, 0, 'falha não avança a rotação');
  assert.ok(ws.registro.ler().some((l) => l.acao === 'rodada-falhou'));
});

test('medir de novo sem mudança mantém as provas e o "Conferi na captura"', async () => {
  const { reanalisarLead } = await import('../busca/buscar.js');
  const ws = criarWsTeste();
  const { lead } = criarRascunhoPronto(ws, 2);
  ws.leads.atualizar(lead.id, { site: 'https://classact.test/' });
  const antes = ws.provas.filtrar((p) => p.leadId === lead.id);
  const codigos = antes.filter((p) => p.tipo === 'medicao').map((p) => ({ codigo: p.codigo, severidade: 3, rotulo: p.rotulo, valor: p.valor }));
  const igual = async () => ({ data: new Date().toISOString(), url: 'https://classact.test/', medicoes: { celular: { emails: ['x@classact.test'] }, pc: null }, capturas: [], achados: codigos, sinais: {}, veredito: { abordar: true, motivo: 'igual' } });
  const r = await reanalisarLead(ws, lead.id, { analisar: igual });
  assert.equal(r.mudou, false);
  const depois = ws.provas.filtrar((p) => p.leadId === lead.id);
  assert.equal(depois.length, antes.length, 'nenhuma prova nova');
  assert.ok(depois.every((p) => !p.obsoleta && p.conferida && p.remedidaEm));
});

test('rotação: texto validado (canal ainda não disponível e país desconhecido são recusados)', () => {
  const r = lerRotacaoTexto('house cleaning | Durham | nc | US | en | email\nlandscaping | Cary | NC');
  assert.deepEqual(r.map((x) => [x.cidade, x.regiao, x.canal]), [['Durham', 'NC', 'email'], ['Cary', 'NC', 'email']]);
  assert.equal(lerRotacaoTexto('clínica odontológica | Montes Claros | MG | BR | pt-BR | whatsapp')[0].canal, 'whatsapp');
  assert.throws(() => lerRotacaoTexto('dentista | Montes Claros | MG | BR | pt-BR | pombo'), /canal ainda não disponível/);
  assert.throws(() => lerRotacaoTexto('x | y | z | ZZ | en | email'), /país desconhecido/);
  // Workspace novo: nenhuma rotação ativa até aprovar a proposta.
  assert.equal(configRodada({}).ativos.length, 0);
  assert.equal(configRodada({}).proposta.estado, 'aguardando');
});

test('CLI: rodada com erro sai com código ≠ 0 e deixa o motivo no log', () => {
  const dados = pastaTemporaria('cli-rodada');
  const pasta = path.join(dados, 'workspaces', 'gabriel');
  fs.mkdirSync(pasta, { recursive: true });
  const base = JSON.parse(fs.readFileSync(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'workspace.json'), 'utf8'));
  base.rodada = { versao: 2, rotacao: [{ nicho: 'x', cidade: 'y', regiao: '', pais: 'US', idioma: 'en', canal: 'pombo' }], proximo: 0, maximo: 3 };
  fs.writeFileSync(path.join(pasta, 'workspace.json'), JSON.stringify(base));
  const r = spawnSync(process.execPath, [path.join(RAIZ_FERRAMENTA, 'cli.js'), 'rodada'], { env: { ...process.env, PROSPECCAO_DADOS: dados }, encoding: 'utf8', timeout: 60000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Rodada falhou: .*canal ainda não disponível/);
  assert.match(fs.readFileSync(path.join(pasta, 'rodadas.log'), 'utf8'), /FALHOU/);
});

test('trava entre processos: dois processos gravando juntos não perdem nada', async () => {
  const pasta = pastaTemporaria('trava');
  const script = `import { Colecao } from ${JSON.stringify(new URL('../nucleo/armazenamento.js', import.meta.url).href)};
const c = new Colecao(process.argv[2], 'itens', 'it');
for (let i = 0; i < 40; i += 1) c.inserir({ p: process.pid, i });`;
  const arquivo = path.join(pasta, 'gravar.mjs');
  fs.writeFileSync(arquivo, script);
  const rodar = () => new Promise((ok, erro) => { const p = spawn(process.execPath, [arquivo, pasta]); p.on('exit', (c) => (c === 0 ? ok() : erro(new Error(`saiu ${c}`)))); });
  await Promise.all([rodar(), rodar(), rodar()]);
  assert.equal(new Colecao(pasta, 'itens', 'it').todos().length, 120);
});

test('proporRotacao: workspace já aprovado ganha a proposta nova aguardando; a rodada só mede até aprovar', async () => {
  const ws = criarWsTeste();
  migrarRotacao(ws);
  aprovarProposta(ws, 'usuario');
  const itens = proporRotacao(ws, 'teste');
  assert.ok(itens.some((x) => x.nicho === 'nutricionista' && x.ativo));
  const cr = configRodada(ws.config());
  assert.equal(cr.proposta.estado, 'aguardando');
  const chamadas = [];
  await executarRodada(ws, { buscaFn: buscaFalsa(chamadas), reanalisarFn: semMudanca });
  assert.deepEqual(chamadas, [], 'sem busca enquanto aguarda');
  aprovarProposta(ws, 'usuario');
  assert.equal(configRodada(ws.config()).ativos.length, 30 + 10 + 12);
});
