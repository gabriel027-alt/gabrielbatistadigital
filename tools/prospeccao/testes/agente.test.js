import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classificar, decidir, buscaDoNicho } from '../agente/cerebro.js';
import { assinaturaValida, lerWebhook } from '../agente/whatsapp.js';
import { criarAgente, mesmoNumero } from '../agente/agente.js';
import { Workspace } from '../nucleo/workspace.js';

const lead = { id: 'lead_x', contatoNome: 'Dra. Paula Carvalho', cidade: 'Cláudio - MG', nicho: 'ortodontista' };

test('classifica as respostas típicas', () => {
  assert.equal(classificar('Agradecemos sua mensagem. Em breve retornaremos.'), 'automatica');
  assert.equal(classificar('No momento não tenho interesse'), 'recusa');
  assert.equal(classificar('Já tem uma pessoa cuidando do marketing'), 'recusa');
  assert.equal(classificar('Quanto custa?'), 'preco');
  assert.equal(classificar('Qual o valor?'), 'preco');
  assert.notEqual(classificar('quero valorizar meu trabalho'), 'preco');
  assert.equal(classificar('Você é um robô?'), 'robo');
  assert.equal(classificar('Foi sim rsrs'), 'neutra');
  assert.equal(classificar('Como assim?'), 'pergunta');
  assert.equal(classificar('Amei!!'), 'interesse');
});

test('sequência: elogio → Google → prévia → Gabriel', () => {
  let d = decidir({ conversa: { etapa: 'elogio-enviado' }, lead, texto: 'Mandam sim, bastante!', temPrevia: true });
  assert.equal(d.etapa, 'google-enviado');
  assert.match(d.enviar[0].texto, /"ortodontista em Cláudio" no Google/);
  d = decidir({ conversa: { etapa: 'google-enviado', respostasAgente: 1 }, lead, texto: 'Nunca pesquisei não', temPrevia: true });
  assert.equal(d.etapa, 'previa-enviada');
  assert.equal(d.enviar[0].imagem, true);
  assert.match(d.enviar[0].texto, /Dra\. Paula/);
  d = decidir({ conversa: { etapa: 'previa-enviada', respostasAgente: 2 }, lead, texto: 'Amei, como funciona?', temPrevia: true });
  assert.equal(d.etapa, 'com-gabriel');
  assert.equal(d.avisar, 'urgente');
  assert.equal(d.resultado, 'yes');
});

test('preço, recusa e pergunta vão para o Gabriel sem inventar', () => {
  assert.equal(decidir({ conversa: {}, lead, texto: 'quanto fica?', temPrevia: true }).etapa, 'com-gabriel');
  const r = decidir({ conversa: {}, lead, texto: 'não tenho interesse, obrigada', temPrevia: true });
  assert.equal(r.etapa, 'encerrada');
  assert.equal(r.resultado, 'no');
  assert.equal(decidir({ conversa: {}, lead, texto: 'Mas por que pergunta?', temPrevia: true }).etapa, 'com-gabriel');
  assert.equal(decidir({ conversa: { etapa: 'google-enviado' }, lead, texto: 'não', temPrevia: false }).etapa, 'com-gabriel');
  assert.equal(decidir({ conversa: { etapa: 'com-gabriel' }, lead, texto: 'oi?', temPrevia: true }).enviar.length, 0);
  assert.equal(decidir({ conversa: { etapa: 'elogio-enviado', respostasAgente: 3 }, lead, texto: 'ok', temPrevia: true }).etapa, 'com-gabriel');
});

test('nicho vira a busca do Google', () => {
  assert.equal(buscaDoNicho({ nicho: 'harmonização facial' }), 'harmonização facial');
  assert.equal(buscaDoNicho({ nicho: 'estética', procedimento: 'criolipólise' }), 'criolipólise');
  assert.equal(buscaDoNicho({ nicho: 'dentista', agente: { busca: 'lentes de contato dental' } }), 'lentes de contato dental');
});

test('números brasileiros com e sem o 9', () => {
  assert.ok(mesmoNumero('553899998888', '+55 38 9 9999-8888')); // segredos:permitir (número de mentira)
  assert.ok(mesmoNumero('5538999998888', '38 99999-8888')); // segredos:permitir (número de mentira)
  assert.ok(!mesmoNumero('5531999998888', '38 99999-8888')); // segredos:permitir (número de mentira)
});

test('assinatura do webhook e leitura', () => {
  const corpo = Buffer.from(JSON.stringify({ entry: [{ changes: [{ value: { contacts: [{ wa_id: '5538', profile: { name: 'Ana' } }], messages: [{ from: '5538', id: 'm1', timestamp: '1', type: 'text', text: { body: 'oi' } }] } }] }] }));
  const sig = `sha256=${crypto.createHmac('sha256', 'abc').update(corpo).digest('hex')}`;
  assert.ok(assinaturaValida(corpo, sig, 'abc'));
  assert.ok(!assinaturaValida(corpo, sig, 'outra'));
  const { recebidas } = lerWebhook(JSON.parse(corpo));
  assert.deepEqual([recebidas[0].texto, recebidas[0].nome], ['oi', 'Ana']);
});

test('agente de ponta a ponta no modo teste, sem rede', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agente-'));
  const ws = new Workspace('t', { pasta, cofre: { proteger: (s) => s, desproteger: (s) => s } });
  ws.salvarPrivado({ agenteToken: 'EAAx', agenteNumeroId: '123', agenteTesteNumero: '5538988887777', telegramToken: 't', telegramChatId: '1' }); // segredos:permitir (número de mentira)
  const chamadas = [];
  const buscar = async (url, op) => { chamadas.push({ url, corpo: op?.body && typeof op.body === 'string' ? JSON.parse(op.body) : null }); return { ok: true, status: 200, json: async () => ({ ok: true, id: 'x' }) }; };
  const agente = criarAgente({ ws, buscar, esperar: async () => {} });
  const msg = (id, texto) => ({ entry: [{ changes: [{ value: { messages: [{ from: '553888887777', id, timestamp: '1', type: 'text', text: { body: texto } }] } }] }] }); // segredos:permitir (número de mentira)
  await agente.processar(msg('a', 'Foi sim rsrs'));
  await agente.processar(msg('a', 'Foi sim rsrs'));
  const enviadas = chamadas.filter((c) => c.corpo?.type === 'text').map((c) => c.corpo.text.body);
  assert.equal(enviadas.length, 1);
  assert.match(enviadas[0], /pesquisou "harmonização facial em Montes Claros"/);
  assert.ok(chamadas.some((c) => c.url.includes('api.telegram.org')));
  await agente.processar(msg('b', 'nunca'));
  assert.equal(agente.conversas.todos()[0].etapa, 'com-gabriel', 'sem prévia montada, passa para o Gabriel');
});
