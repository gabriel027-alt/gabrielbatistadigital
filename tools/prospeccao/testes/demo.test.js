import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROTEIRO_DEMO, ABERTURA_DEMO, SAIDA_DEMO, ehGatilhoDemo, ehSairDemo, TEXTO_LINK_DEMO } from '../atendente/demo.js';
import { validarRoteiro } from '../atendente/roteiro.js';
import * as cad from '../atendente/cadastro.js';
import { criarAgente } from '../agente/agente.js';
import { Workspace } from '../nucleo/workspace.js';

const DIA = Date.parse('2026-12-28T10:00:00-03:00');

test('a demonstração tem roteiro completo e reconhece abrir e sair', () => {
  assert.deepEqual(validarRoteiro(ROTEIRO_DEMO), []);
  assert.ok(ehGatilhoDemo(TEXTO_LINK_DEMO));
  assert.ok(ehGatilhoDemo('quero ver a DEMONSTRAÇÃO'));
  assert.ok(!ehGatilhoDemo('oi, tudo bem?'));
  assert.ok(ehSairDemo('Sair'));
  assert.ok(!ehSairDemo('quero sair mais cedo do trabalho'));
});

test('demonstração ao vivo no número do Gabriel: abre, responde como a clínica, passa ao Gabriel e sai', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
  let agora = DIA;
  const ws = new Workspace('t', { pasta, relogio: () => agora, cofre: { proteger: (s) => s, desproteger: (s) => s } });
  ws.salvarPrivado({ agenteToken: 'EAAx', agenteNumeroId: '123', telegramToken: 't', telegramChatId: '1' });
  const chamadas = []; let idTg = 100;
  const buscar = async (url, op) => {
    const corpo = op?.body && typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push({ url, corpo });
    const json = url.includes('api.telegram.org') ? { ok: true, result: { message_id: ++idTg } } : { ok: true, id: 'x' };
    return { ok: true, status: 200, json: async () => json };
  };
  const agente = criarAgente({ ws, buscar, esperar: async () => {} });
  const de = '5538977775555'; // segredos:permitir (número de mentira)
  let n = 0;
  const msg = (texto) => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '123' }, contacts: [{ wa_id: de, profile: { name: 'Ana' } }], messages: [{ from: de, id: `d${++n}`, timestamp: '1', type: 'text', text: { body: texto } }] } }] }] });
  const zaps = () => chamadas.filter((c) => c.corpo?.type === 'text').map((c) => c.corpo.text.body);
  const tgs = () => chamadas.filter((c) => c.url.includes('sendMessage')).map((c) => c.corpo.text);

  // Quem não é lead e não pediu a demonstração: o agente não responde.
  await agente.processar(msg('oi'));
  assert.equal(zaps().length, 0);

  await agente.processar(msg(TEXTO_LINK_DEMO));
  assert.equal(zaps().at(-1), ABERTURA_DEMO);
  assert.match(tgs().at(-1), /abriu a demonstração/);

  await agente.processar(msg('Onde fica a clínica?'));
  assert.ok(zaps().some((t) => /praça principal/.test(t)));
  assert.equal(zaps().at(-1), ROTEIRO_DEMO.convite);

  await agente.processar(msg('Quanto custa o botox?'));
  assert.ok(zaps().some((t) => /R\$ 900/.test(t)), 'valores autorizados na demonstração');

  await agente.processar(msg('Quero agendar uma avaliação'));
  assert.equal(zaps().at(-1), ROTEIRO_DEMO.fechamento);
  assert.match(tgs().at(-1), /🔥/);
  assert.match(tgs().at(-1), /\[Demonstração\]/);
  assert.doesNotMatch(tgs().at(-1), /\/start/);

  // O Gabriel responde pelo aviso: sai pelo número dele.
  const r = await agente.tratarTelegram({ update_id: 9, message: { chat: { id: 1 }, message_id: 9, text: 'Oi Ana! Aqui é o Gabriel.', reply_to_message: { message_id: idTg } } });
  assert.equal(r.acao, 'enviada');
  assert.ok(chamadas.at(-2).url.includes('/123/messages') || chamadas.some((c) => c.url.includes('/123/messages') && c.corpo?.text?.body === 'Oi Ana! Aqui é o Gabriel.'));

  await agente.processar(msg('SAIR'));
  assert.equal(zaps().at(-1), SAIDA_DEMO);
  const antes = zaps().length;
  await agente.processar(msg('oi de novo'));
  assert.equal(zaps().length, antes, 'depois de sair, volta a ser um número fora da prospecção');

  // A pasta da demonstração não vira cliente na lista.
  assert.equal(cad.listar(ws).length, 0);
});
