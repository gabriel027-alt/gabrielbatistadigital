import test from 'node:test';
import assert from 'node:assert/strict';
import { criarAgente } from '../agente/agente.js';
import * as caixa from '../agente/caixa.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, entrar } from './ajuda.js';

// Números de mentira (DDD 38, nunca de gente de verdade).
const LEAD = '5538977776666'; // segredos:permitir (número de mentira)
const ESTRANHO = '5538955554444'; // segredos:permitir (número de mentira)

function montar() {
  const ws = criarWsTeste();
  ws.salvarPrivado({ agenteToken: 'EAAx', agenteNumeroId: '123', telegramToken: 't', telegramChatId: '1' });
  const chamadas = []; let idTg = 100;
  const buscar = async (url, op) => {
    const corpo = op?.body && typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push({ url, corpo });
    const json = url.includes('api.telegram.org') ? { ok: true, result: { message_id: ++idTg } } : { ok: true, id: 'x' };
    return { ok: true, status: 200, json: async () => json };
  };
  const lead = ws.leads.inserir({ nome: 'Studio Teste', contatoNome: 'Érika', cidade: 'Montes Claros', nicho: 'pilates', canal: 'whatsapp', estado: 'enviado', whatsapp: { numero: LEAD } });
  const agente = criarAgente({ ws, buscar, esperar: async () => {} });
  const msg = (de, id, texto, nome = '') => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '123' }, contacts: [{ wa_id: de, profile: { name: nome } }], messages: [{ from: de, id, timestamp: '1', type: 'text', text: { body: texto } }] } }] }] });
  return { ws, chamadas, buscar, lead, agente, msg, ultimoWhatsapp: () => chamadas.filter((c) => c.corpo?.type === 'text').at(-1), ultimoTelegram: () => chamadas.filter((c) => c.url.includes('sendMessage')).at(-1) };
}

test('a caixa junta o lead e quem não é lead, e grava quem escreveu fora da prospecção', async () => {
  const t = montar();
  await t.agente.processar(t.msg(LEAD, 'a', 'Oi! Obrigada 😊'));
  await t.agente.processar(t.msg(ESTRANHO, 'b', 'Vocês fazem site pra loja?', 'Carlos'));
  await t.agente.processar(t.msg(ESTRANHO, 'b', 'Vocês fazem site pra loja?', 'Carlos'));

  const lista = caixa.listar(t.ws);
  assert.equal(lista.length, 2);
  const doLead = lista.find((c) => c.fonte === 'agente');
  assert.equal(doLead.nome, 'Érika');
  assert.equal(doLead.situacao.rotulo, 'agente atendendo');
  assert.deepEqual(doLead.historico.map((h) => h.quem), ['pessoa', 'robo'], 'a resposta do agente aparece como do agente');
  const outro = lista.find((c) => c.fonte === 'outros');
  assert.equal(outro.nome, 'Carlos');
  assert.equal(outro.historico.length, 1, 'mensagem repetida da Meta não duplica');
  assert.match(outro.situacao.rotulo, /só você responde/);
  assert.ok(outro.janelaAte > t.ws.relogio());
});

test('responder pela caixa: vai pelo número da Meta, o agente para, e depois de 24 horas não deixa', async () => {
  const t = montar();
  await t.agente.processar(t.msg(LEAD, 'a', 'Oi! Obrigada 😊'));
  const conv = caixa.listar(t.ws)[0];

  await assert.rejects(caixa.responder(t.ws, conv.chave, '   ', { buscar: t.buscar }), /Escreva a mensagem/);
  const r = await caixa.responder(t.ws, conv.chave, 'Oi, Érika! Aqui é o Gabriel.', { buscar: t.buscar });
  assert.equal(r.para, LEAD);
  assert.equal(t.ultimoWhatsapp().corpo.text.body, 'Oi, Érika! Aqui é o Gabriel.');
  assert.equal(t.ultimoWhatsapp().corpo.to, LEAD);
  const depois = caixa.obter(t.ws, conv.chave);
  assert.equal(depois.etapa, 'com-gabriel', 'quando você responde, o agente para nesta conversa');
  assert.equal(depois.historico.at(-1).quem, 'voce');
  assert.ok(t.ws.registro.ler().some((x) => x.acao === 'gabriel-respondeu-pela-caixa'));

  t.ws.avancar(25 * 3600_000);
  const antes = t.chamadas.length;
  await assert.rejects(caixa.responder(t.ws, conv.chave, 'E aí?', { buscar: t.buscar }), (e) => e.codigo === 'fora-da-janela');
  assert.equal(t.chamadas.length, antes, 'fora da janela nem tenta enviar');
});

test('pelo Telegram, a resposta a quem não é lead também vai e fica gravada na caixa', async () => {
  const t = montar();
  await t.agente.processar(t.msg(ESTRANHO, 'b', 'Vocês fazem site pra loja?', 'Carlos'));
  const idAviso = Number(t.ultimoTelegram() && 101);
  const r = await t.agente.tratarTelegram({ update_id: 1, message: { chat: { id: 1 }, message_id: 900, text: 'Oi, Carlos! Faço sim.', reply_to_message: { message_id: idAviso } } });
  assert.equal(r.acao, 'enviada');
  assert.equal(t.ultimoWhatsapp().corpo.to, ESTRANHO);
  const outro = caixa.listar(t.ws).find((c) => c.fonte === 'outros');
  assert.deepEqual(outro.historico.map((h) => h.quem), ['pessoa', 'voce']);
  assert.ok(t.ws.registro.ler().some((x) => x.acao === 'gabriel-respondeu-pelo-telegram'));
});

test('tela de conversas: lista, abre e responde pelo formulário', async (tt) => {
  const t = montar();
  await t.agente.processar(t.msg(LEAD, 'a', 'Oi! Obrigada 😊'));
  const app = criarServidor({ ws: t.ws, porta: 0, buscarWhatsapp: t.buscar });
  const { url } = await app.iniciar();
  tt.after(() => app.parar());
  const c = await entrar(url);

  const pagina = await (await c.pedir('/conversas')).text();
  assert.match(pagina, /Conversas do número do agente/);
  assert.match(pagina, /Érika/);
  assert.match(pagina, /Oi! Obrigada/);
  assert.match(pagina, /Responder pelo número do agente/);

  const chave = caixa.listar(t.ws)[0].chave;
  const r = await c.pedir('/conversas/responder', { metodo: 'POST', corpo: { _csrf: c.csrf, c: chave, texto: 'Oi, Érika!' } });
  assert.equal(r.status, 303);
  assert.match(r.headers.get('location'), /ok=/);
  assert.equal(t.ultimoWhatsapp().corpo.text.body, 'Oi, Érika!');

  const semToken = await c.pedir('/conversas/responder', { metodo: 'POST', corpo: { _csrf: 'x', c: chave, texto: 'não vai' } });
  assert.equal(semToken.status, 403);
  assert.notEqual(t.ultimoWhatsapp().corpo.text.body, 'não vai');
});
