import test from 'node:test';
import assert from 'node:assert/strict';
import { listaDeVerificacao, aprovar } from '../regras/checklist.js';
import { cancelarFila, marcarEnviado } from '../regras/operacoes.js';
import { editarRascunho } from '../escrita/rascunhos.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura, desligarEnsaio } from './ajuda.js';

const falhas = (lista) => lista.itens.filter((i) => !i.ok).map((i) => i.id);

test('lista completa libera Aprovar; os 7 itens da especificação estão lá', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { rascunhoId } = criarRascunhoPronto(ws, 0);
  const lista = listaDeVerificacao(ws, rascunhoId);
  for (const id of ['prova', 'vicios', 'idioma', 'recusa', 'endereco', 'pais', 'limite']) assert.ok(lista.itens.some((i) => i.id === id), id);
  assert.deepEqual(falhas(lista), []);
  assert.equal(lista.liberado, true);
});

test('sem endereço postal o Aprovar não acende', () => {
  const ws = criarWsTeste();
  const { rascunhoId } = criarRascunhoPronto(ws, 0);
  const lista = listaDeVerificacao(ws, rascunhoId);
  assert.deepEqual(falhas(lista), ['endereco']);
  assert.throws(() => aprovar(ws, rascunhoId), /Endereço/);
});

test('cada item que falta bloqueia: prova, recusa, idioma, vícios, nível', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { rascunhoId } = criarRascunhoPronto(ws, 0);
  const r = ws.rascunhos.obter(rascunhoId);
  const casos = [
    ['prova', (f) => f.map((x) => ({ ...x, provaIds: [] }))],
    ['recusa', (f) => f.filter((x) => x.tipo !== 'recusa')],
    ['vicios', (f) => f.map((x) => (x.tipo === 'oferta' ? { ...x, texto: 'I build seamless websites that elevate your brand.' } : x))],
    ['nivel', (f) => f.map((x) => (x.tipo === 'oferta' ? { ...x, texto: 'I build custom websites; the contract is simple.' } : x))],
  ];
  for (const [id, mudar] of casos) {
    ws.rascunhos.atualizar(rascunhoId, { frases: mudar(r.frases) });
    const lista = listaDeVerificacao(ws, rascunhoId);
    assert.ok(falhas(lista).includes(id), `${id}: ${JSON.stringify(falhas(lista))}`);
    assert.equal(lista.liberado, false);
    assert.throws(() => aprovar(ws, rascunhoId), /Aprovação bloqueada/);
  }
  ws.rascunhos.atualizar(rascunhoId, { idioma: 'pt-BR' });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('idioma'));
});

test('achado sem "Conferi na captura" bloqueia; conferir libera', async () => {
  const { conferirProva } = await import('../regras/operacoes.js');
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 2, { conferidas: false });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('conferido'));
  for (const p of ws.provas.filtrar((x) => x.leadId === lead.id)) conferirProva(ws, p.id);
  assert.deepEqual(falhas(listaDeVerificacao(ws, rascunhoId)), []);
  assert.ok(ws.registro.ler().some((l) => l.acao === 'prova-conferida'));
});

test('saudação com título de página no lugar do nome bloqueia; nome conferido libera', async () => {
  const { confirmarNome } = await import('../regras/operacoes.js');
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 0);
  ws.leads.atualizar(lead.id, { empresa: 'House Cleaning Service Raleigh NC', empresaConfianca: 'baixa', empresaFonte: 'título da página' });
  const r = ws.rascunhos.obter(rascunhoId);
  ws.rascunhos.atualizar(rascunhoId, { frases: r.frases.map((f) => (f.tipo === 'saudacao' ? { ...f, texto: 'Hi House Cleaning Service Raleigh NC team,' } : f)) });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('nome'));
  // Nome plausível mas de confiança média, ainda não conferido: bloqueia.
  ws.leads.atualizar(lead.id, { empresa: 'Pro Cleaning Solutions', empresaConfianca: 'media' });
  ws.rascunhos.atualizar(rascunhoId, { frases: r.frases });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('nome'));
  confirmarNome(ws, lead.id, 'Pro Cleaning Solutions');
  assert.deepEqual(falhas(listaDeVerificacao(ws, rascunhoId)), []);
});

test('site mudou: medir de novo invalida as provas antigas e tira o rascunho da fila', async () => {
  const { reanalisarLead } = await import('../busca/buscar.js');
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 2);
  ws.leads.atualizar(lead.id, { site: 'https://classact.test/' });
  assert.equal(listaDeVerificacao(ws, rascunhoId).liberado, true);
  const siteNovo = async () => ({ data: new Date().toISOString(), url: 'https://classact.test/', medicoes: { celular: { emails: ['x@classact.test'] }, pc: null }, capturas: [], achados: [], sinais: {}, veredito: { abordar: false, motivo: 'site bom no celular' } });
  const r = await reanalisarLead(ws, lead.id, { analisar: siteNovo });
  assert.equal(r.continua, false);
  assert.equal(ws.leads.obter(lead.id).estado, 'descartado');
  assert.equal(ws.rascunhos.obter(rascunhoId).estado, 'descartado');
  assert.ok(ws.provas.filtrar((p) => p.leadId === lead.id).every((p) => p.obsoleta));
  // Mesmo que alguém reabra o rascunho, as provas obsoletas não valem mais.
  ws.rascunhos.atualizar(rascunhoId, { estado: 'pronto' });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('prova'));
  assert.equal(ws.registro.ler().at(-1).acao, 'medido-de-novo');
});

test('ensaio (padrão): aprovar só registra o que faria, sem fila nem vaga usada', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  const { rascunhoId } = criarRascunhoPronto(ws, 0);
  const r = aprovar(ws, rascunhoId);
  assert.equal(r.ensaio, true);
  assert.equal(ws.fila.todos().length, 0);
  assert.equal(ws.registro.ler().at(-1).acao, 'ensaio-aprovacao');
});

test('aprovar de verdade não envia nada: agenda lembrete na manhã de lá; o usuário confirma o envio', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 0);
  const { item } = aprovar(ws, rascunhoId);
  assert.equal(item.estado, 'agendado');
  assert.equal(item.fusoDestino, 'America/New_York');
  assert.equal(item.agendadoPara, '2026-12-01T13:30:00.000Z');
  assert.equal(ws.leads.obter(lead.id).estado, 'aprovado');
  assert.throws(() => editarRascunho(ws, rascunhoId, { frases: [] }), /cancele/);
  marcarEnviado(ws, item.id);
  assert.equal(ws.fila.obter(item.id).estado, 'enviado');
  assert.equal(ws.registro.ler().at(-1).acao, 'enviado-pelo-usuario');
});

test('cancelar devolve o rascunho e o registro guarda tudo', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const { rascunhoId } = criarRascunhoPronto(ws, 1);
  const { item } = aprovar(ws, rascunhoId);
  cancelarFila(ws, item.id);
  assert.equal(ws.rascunhos.obter(rascunhoId).estado, 'pronto');
  const acoes = ws.registro.ler().map((l) => l.acao);
  assert.ok(acoes.includes('aprovado') && acoes.includes('cancelado'));
  assert.equal(ws.registro.verificar().ok, true);
});

test('edição guarda versão anterior e conta edições', () => {
  const ws = criarWsTeste();
  const { rascunhoId } = criarRascunhoPronto(ws, 0);
  const r = ws.rascunhos.obter(rascunhoId);
  const frases = r.frases.map((f) => (f.tipo === 'pergunta' ? { ...f, texto: 'Would you like a quick written outline of what I\'d change?' } : f));
  const novo = editarRascunho(ws, rascunhoId, { assunto: r.assunto, frases });
  assert.equal(novo.versoes.length, 1);
  assert.equal(novo.edicoes, 1);
  assert.equal(ws.aprendizado().substituicoes[0].para, 'quick');
});
