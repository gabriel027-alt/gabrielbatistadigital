import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { criarCanalWeb, lerConteudo, chaveNumero, arquivosDoCanal, LIMITE_POR_HORA } from '../agente/whatsapp-web.js';
import { criarAgente } from '../agente/agente.js';
import * as caixa from '../agente/caixa.js';
import { criarWsTeste } from './ajuda.js';

// Números de mentira (DDD 38, nunca de gente de verdade).
const LEAD = '5538977776666'; // segredos:permitir (número de mentira)

function sockFalso() {
  const feitos = [];
  let n = 0;
  return {
    feitos,
    signalRepository: { lidMapping: { getPNForLID: async (lid) => (lid === '999@lid' ? `${LEAD}@s.whatsapp.net` : null) } },
    sendPresenceUpdate: async (tipo, jid) => feitos.push({ presenca: tipo, jid }),
    presenceSubscribe: async () => {},
    readMessages: async (keys) => feitos.push({ lida: keys.map((k) => k.id) }),
    sendMessage: async (jid, conteudo) => { feitos.push({ jid, ...conteudo }); return { key: { id: `meu-${++n}`, fromMe: true } }; },
  };
}

function montar({ receber = async () => {}, doGabriel = async () => {} } = {}) {
  const ws = criarWsTeste();
  let t = 1_000_000;
  const canal = criarCanalWeb({ ws, aoReceber: receber, aoEnviarDoGabriel: doGabriel, esperar: async () => {}, agora: () => t });
  const sock = sockFalso();
  canal._definirSocket(sock);
  fs.writeFileSync(arquivosDoCanal(ws).estado, JSON.stringify({ estado: 'conectado' }));
  return { ws, canal, sock, avancar: (ms) => { t += ms; }, agora: () => t };
}

const recebida = (jid, id, texto, extra = {}) => ({ key: { remoteJid: jid, id, fromMe: false, ...extra }, message: { conversation: texto }, messageTimestamp: 1000, pushName: 'Érika' });

test('lê o texto e o tipo das mensagens e compara números com ou sem o 9', () => {
  assert.deepEqual(lerConteudo({ conversation: 'Oi' }), { texto: 'Oi', tipo: 'text' });
  assert.deepEqual(lerConteudo({ extendedTextMessage: { text: 'Olá' } }), { texto: 'Olá', tipo: 'text' });
  assert.equal(lerConteudo({ imageMessage: { caption: 'foto' } }).tipo, 'image');
  assert.equal(lerConteudo({ audioMessage: {} }).tipo, 'audio');
  assert.equal(chaveNumero('5538977776666'), chaveNumero('3877776666')); // segredos:permitir (número de mentira)
});

test('recebe só conversa nova: ignora histórico, grupos e status, e acha o número por trás do LID', async () => {
  const chegou = [];
  const t = montar({ receber: async (m) => chegou.push(m) });
  await t.canal._tratarMensagens({ type: 'append', messages: [recebida(`${LEAD}@s.whatsapp.net`, 'h1', 'antiga')] });
  await t.canal._tratarMensagens({ type: 'notify', messages: [recebida('123-456@g.us', 'g1', 'grupo'), recebida('status@broadcast', 's1', 'status')] }); // segredos:permitir (identificador de grupo de mentira)
  assert.equal(chegou.length, 0, 'histórico, grupo e status nunca chegam ao agente');

  await t.canal._tratarMensagens({ type: 'notify', messages: [recebida('999@lid', 'l1', 'Oi! Obrigada 😊')] });
  assert.equal(chegou.length, 1);
  assert.equal(chegou[0].de, LEAD, 'o LID vira o número de telefone');
  assert.equal(chegou[0].texto, 'Oi! Obrigada 😊');
  assert.equal(chegou[0].nome, 'Érika');
});

test('o que o Gabriel manda pelo celular passa a conversa para ele; o que o agente mandou não', async () => {
  const doGabriel = [];
  const t = montar({ doGabriel: async (m) => doGabriel.push(m) });
  await t.canal._tratarMensagens({ type: 'notify', messages: [recebida(`${LEAD}@s.whatsapp.net`, 'a', 'Oi')] });
  const r = await t.canal.enviarTexto({ para: LEAD, texto: 'Oi! Tudo bem?' });
  await t.canal._tratarMensagens({ type: 'notify', messages: [{ ...recebida(`${LEAD}@s.whatsapp.net`, r.key.id, 'Oi! Tudo bem?'), key: { remoteJid: `${LEAD}@s.whatsapp.net`, id: r.key.id, fromMe: true } }] });
  assert.equal(doGabriel.length, 0, 'a própria resposta do agente não conta como do Gabriel');
  await t.canal._tratarMensagens({ type: 'notify', messages: [{ ...recebida(`${LEAD}@s.whatsapp.net`, 'x9', 'Deixa que eu falo com ela'), key: { remoteJid: `${LEAD}@s.whatsapp.net`, id: 'x9', fromMe: true } }] });
  assert.equal(doGabriel.length, 1);
  assert.equal(doGabriel[0].para, LEAD);
});

test('só responde quem escreveu, mostra "digitando…" antes e para no limite por hora', async () => {
  const t = montar();
  await assert.rejects(t.canal.enviarTexto({ para: LEAD, texto: 'Oi' }), /nunca escreveu/, 'nunca começa conversa');

  await t.canal._tratarMensagens({ type: 'notify', messages: [recebida(`${LEAD}@s.whatsapp.net`, 'a', 'Oi')] });
  await t.canal.enviarTexto({ para: LEAD, texto: 'Oi! Que bom falar com você.' });
  const tipos = t.sock.feitos.map((f) => f.presenca || (f.text ? 'texto' : '?'));
  assert.deepEqual(tipos.slice(-3), ['composing', 'paused', 'texto']);

  for (let i = 1; i < LIMITE_POR_HORA; i += 1) await t.canal.enviarTexto({ para: LEAD, texto: `${i}` });
  await assert.rejects(t.canal.enviarTexto({ para: LEAD, texto: 'mais uma' }), /parei por segurança/);
  t.avancar(3601_000);
  await t.canal.enviarTexto({ para: LEAD, texto: 'depois de uma hora, volta' });

  t.avancar(8 * 24 * 3600_000);
  await assert.rejects(t.canal.enviarTexto({ para: LEAD, texto: 'oi de novo' }), /mais de 7 dias/);
});

test('não manda nada se o aparelho não estiver conectado', async () => {
  const t = montar();
  await t.canal._tratarMensagens({ type: 'notify', messages: [recebida(`${LEAD}@s.whatsapp.net`, 'a', 'Oi')] });
  fs.writeFileSync(arquivosDoCanal(t.ws).estado, JSON.stringify({ estado: 'reconectando' }));
  await assert.rejects(t.canal.enviarTexto({ para: LEAD, texto: 'Oi' }), /não está conectado/);
});

function agenteComCanal() {
  const ws = criarWsTeste();
  ws.salvarPrivado({ agenteCanal: 'web', telegramToken: 't', telegramChatId: '1', agenteVerifyToken: 'v' });
  const telegram = [];
  const buscar = async (url, op) => {
    if (url.includes('api.telegram.org')) { telegram.push(JSON.parse(op.body)); return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: telegram.length } }) }; }
    throw new Error(`não devia chamar ${url}`);
  };
  const enviados = [];
  const canalWeb = { enviarTexto: async ({ para, texto }) => enviados.push({ para, texto }), enviarImagem: async ({ para, legenda }) => enviados.push({ para, texto: legenda, imagem: true }), marcarLida: async () => {} };
  const lead = ws.leads.inserir({ nome: 'Studio Teste', contatoNome: 'Érika', cidade: 'Montes Claros', nicho: 'pilates', canal: 'whatsapp', estado: 'enviado', whatsapp: { numero: LEAD } });
  const agente = criarAgente({ ws, buscar, esperar: async () => {}, canalWeb });
  return { ws, agente, enviados, telegram, lead, buscar };
}

test('com o canal do aparelho conectado, o agente responde por ele e não chama a Meta', async () => {
  const t = agenteComCanal();
  const r = await t.agente.tratarRecebida({ de: LEAD, id: 'a', texto: 'Oi! Obrigada 😊', tipo: 'text', nome: 'Érika', em: t.ws.relogio() });
  assert.equal(r.acao, 'tratada');
  assert.ok(t.enviados.length >= 1, 'a resposta saiu pelo canal');
  assert.equal(t.enviados[0].para, LEAD);
});

test('mensagem que chegou com o agente desligado não é respondida: vira aviso para o Gabriel', async () => {
  const t = agenteComCanal();
  const r = await t.agente.tratarRecebida({ de: LEAD, id: 'a', texto: 'Oi, ainda está aí?', tipo: 'text', nome: 'Érika', em: t.ws.relogio() - 3 * 3600_000, atrasada: true });
  assert.equal(r.acao, 'atrasada');
  assert.equal(t.enviados.length, 0);
  assert.match(t.telegram.at(-1).text, /enquanto o agente estava desligado/);
  assert.equal(caixa.listar(t.ws)[0].historico.at(-1).texto, 'Oi, ainda está aí?');
});

test('a tela pede ao processo do agente para mandar, com o token local', async () => {
  const t = agenteComCanal();
  await t.agente.tratarRecebida({ de: LEAD, id: 'a', texto: 'Oi! Obrigada 😊', tipo: 'text', nome: 'Érika', em: t.ws.relogio() });
  const conv = caixa.listar(t.ws)[0];
  const pedidos = [];
  const buscarTela = async (url, op) => { pedidos.push({ url, op }); return { ok: true, status: 200, json: async () => ({ ok: true, para: LEAD }) }; };
  const r = await caixa.responder(t.ws, conv.chave, 'Oi, Érika!', { buscar: buscarTela });
  assert.equal(r.para, LEAD);
  assert.match(pedidos[0].url, /127\.0\.0\.1:4320\/interno\/enviar/);
  assert.equal(pedidos[0].op.headers['x-gb-interno'], 'v');

  const r2 = await caixa.responder(t.ws, conv.chave, 'Pode ser às 10h?', { enviar: async (para, texto) => t.enviados.push({ para, texto }) });
  assert.equal(r2.para, LEAD);
  assert.equal(t.enviados.at(-1).texto, 'Pode ser às 10h?');
  assert.equal(caixa.obter(t.ws, conv.chave).etapa, 'com-gabriel');
});
