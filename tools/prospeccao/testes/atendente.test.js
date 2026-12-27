import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { responder, validarRoteiro, abertoAgora, roteiroModelo } from '../atendente/roteiro.js';
import * as cad from '../atendente/cadastro.js';
import { relatorioDoMes } from '../atendente/atendente.js';
import { criarAgente } from '../agente/agente.js';
import { Workspace } from '../nucleo/workspace.js';

// Segunda, 28/12/2026, 10h e 23h em Brasília.
const DIA = Date.parse('2026-12-28T10:00:00-03:00');
const NOITE = Date.parse('2026-12-28T23:00:00-03:00');

const roteiro = {
  ...roteiroModelo('Academia Teste'),
  horario: { texto: 'Seg a sex, das 6h às 22h.', funcionamento: { seg: ['06:00', '22:00'], ter: ['06:00', '22:00'], qua: ['06:00', '22:00'], qui: ['06:00', '22:00'], sex: ['06:00', '22:00'] } },
  respostas: [
    { assunto: 'endereço', palavras: ['endereco', 'onde fica'], texto: 'Rua das Flores, 10, Centro.' },
    { assunto: 'aula experimental', palavras: ['experimental', 'conhecer'], texto: 'A aula experimental é grátis, é só agendar.' },
  ],
  convite: 'Quer agendar uma aula experimental pra conhecer?',
};

test('o roteiro do modelo pede o que falta preencher com o dono', () => {
  const erros = validarRoteiro(roteiroModelo('X'));
  assert.ok(erros.some((e) => /horário/.test(e)));
  assert.ok(erros.some((e) => /endereço/.test(e)));
  assert.deepEqual(validarRoteiro(roteiro), []);
  assert.ok(validarRoteiro({ ...roteiro, precos: { autorizado: true, texto: '' } }).some((e) => /valores/.test(e)));
});

test('horário de funcionamento em hora de Brasília', () => {
  assert.equal(abertoAgora(roteiro.horario.funcionamento, DIA), true);
  assert.equal(abertoAgora(roteiro.horario.funcionamento, NOITE), false);
  assert.equal(abertoAgora(roteiro.horario.funcionamento, Date.parse('2026-12-27T10:00:00-03:00')), false, 'domingo sem horário: fechado');
  assert.equal(abertoAgora(undefined, NOITE), true, 'sem horário cadastrado, conta como aberto');
});

test('primeiro contato: saúda, responde o assunto e convida; o "sim" ao convite vira fechamento', () => {
  let d = responder({ roteiro, conversa: {}, texto: 'Oi, onde fica a academia?', agora: DIA });
  assert.deepEqual(d.enviar, [roteiro.saudacao, 'Rua das Flores, 10, Centro.', roteiro.convite]);
  assert.equal(d.etapa, 'atendendo');
  assert.equal(d.avisar, 'nada');
  d = responder({ roteiro, conversa: { ...d.estado, etapa: d.etapa }, texto: 'Sim!', agora: DIA });
  assert.equal(d.intencao, 'fechamento');
  assert.equal(d.etapa, 'com-dono');
  assert.equal(d.avisar, 'urgente');
  assert.deepEqual(d.enviar, [roteiro.fechamento]);
});

test('preço: sem autorização passa ao dono; com autorização responde o texto aprovado', () => {
  const sem = responder({ roteiro, conversa: { saudou: true }, texto: 'Quanto custa a mensalidade?', agora: DIA });
  assert.equal(sem.etapa, 'com-dono');
  assert.equal(sem.intencao, 'preco');
  assert.match(sem.enviar[0], /valores certinho/);
  const com = responder({ roteiro: { ...roteiro, precos: { autorizado: true, texto: 'Planos a partir de R$ 99.' } }, conversa: { saudou: true }, texto: 'qual o valor?', agora: DIA });
  assert.equal(com.etapa, 'atendendo');
  assert.equal(com.enviar[0], 'Planos a partir de R$ 99.');
  assert.notEqual(responder({ roteiro, conversa: { saudou: true }, texto: 'quero valorizar meu treino', agora: DIA }).intencao, 'preco');
});

test('reclamação e pedido de pessoa vão ao dono; fora do horário avisa que a equipe responde quando abrir', () => {
  assert.equal(responder({ roteiro, conversa: {}, texto: 'Quero cancelar meu plano', agora: DIA }).intencao, 'reclamacao');
  const pessoa = responder({ roteiro, conversa: {}, texto: 'quero falar com alguém', agora: NOITE });
  assert.equal(pessoa.etapa, 'com-dono');
  assert.match(pessoa.enviar[0], /fora do horário/);
  const fechado = responder({ roteiro, conversa: { saudou: true }, texto: 'Vocês estão fechados hoje?', agora: DIA });
  assert.equal(fechado.intencao, 'horario', '"fechados" é pergunta de horário, não fechamento');
});

test('não entendeu: oferece os assuntos uma vez e, na seguinte, passa ao dono', () => {
  let d = responder({ roteiro, conversa: { saudou: true }, texto: 'tem estacionamento coberto pra moto?', agora: DIA });
  assert.equal(d.etapa, 'atendendo');
  assert.match(d.enviar[0], /endereço, aula experimental e horários/);
  d = responder({ roteiro, conversa: { ...d.estado, etapa: d.etapa }, texto: 'e vestiário com armário?', agora: DIA });
  assert.equal(d.etapa, 'com-dono');
  assert.equal(d.avisar, 'normal');
});

test('com o dono, o atendente fica quieto; depois de 12 horas sem o dono, volta a atender', () => {
  const conversa = { etapa: 'com-dono', saudou: true, ultimaDoDono: new Date(DIA).toISOString() };
  const quieto = responder({ roteiro, conversa, texto: 'onde fica?', agora: DIA + 3600_000 });
  assert.deepEqual(quieto.enviar, []);
  assert.equal(quieto.etapa, 'com-dono');
  const volta = responder({ roteiro, conversa, texto: 'onde fica?', agora: DIA + 13 * 3600_000 });
  assert.equal(volta.etapa, 'atendendo');
  assert.equal(volta.enviar[0], 'Rua das Flores, 10, Centro.');
});

test('vários clientes no mesmo servidor: roteamento pelo ID do número, aviso e resposta pelo Telegram do dono', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'atendente-'));
  let agora = DIA;
  const ws = new Workspace('t', { pasta, relogio: () => agora, cofre: { proteger: (s) => s, desproteger: (s) => s } });
  ws.salvarPrivado({ agenteToken: 'EAAx', agenteNumeroId: '123', telegramToken: 't', telegramChatId: '1' });
  const a = cad.criar(ws, { id: 'academia-a', nome: 'Academia A' });
  cad.atualizar(ws, a.id, { roteiro, numeroId: '900', ativo: true, copiaGabriel: false });
  const b = cad.criar(ws, { id: 'studio-b', nome: 'Studio B' });
  cad.atualizar(ws, b.id, { roteiro: { ...roteiro, saudacao: 'Oi! Aqui é o Studio B.' }, numeroId: '901', ativo: true });

  const chamadas = []; let idTg = 100;
  const buscar = async (url, op) => {
    const corpo = op?.body && typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push({ url, corpo });
    const json = url.includes('api.telegram.org') ? { ok: true, result: { message_id: ++idTg } } : { ok: true, id: 'x' };
    return { ok: true, status: 200, json: async () => json };
  };
  const agente = criarAgente({ ws, buscar, esperar: async () => {} });
  const msg = (numeroId, id, texto, de = '5538977776666') => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: numeroId }, contacts: [{ wa_id: de, profile: { name: 'Maria' } }], messages: [{ from: de, id, timestamp: '1', type: 'text', text: { body: texto } }] } }] }] }); // segredos:permitir (número de mentira)
  const zaps = () => chamadas.filter((c) => c.corpo?.type === 'text');
  const tgs = () => chamadas.filter((c) => c.url.includes('sendMessage'));

  // O dono da Academia A liga os avisos pelo /start <código>.
  const lig = await agente.tratarTelegram({ update_id: 1, message: { chat: { id: 55 }, message_id: 1, text: `/start ${a.codigoTelegram}` } });
  assert.equal(lig.acao, 'vinculado');
  assert.equal(cad.obter(ws, a.id).telegramChatId, '55');

  await agente.processar(msg('900', 'm1', 'Oi, onde fica?'));
  assert.ok(zaps().at(-1).url.includes('/900/messages'), 'responde pelo número da Academia A');
  assert.equal(zaps().at(-1).corpo.text.body, roteiro.convite);
  await agente.processar(msg('901', 'm2', 'Oi!'));
  assert.ok(zaps().at(-1).url.includes('/901/messages'));
  assert.equal(zaps().at(-1).corpo.text.body, 'Oi! Aqui é o Studio B.');
  const avisoB = tgs().find((c) => /Studio B/.test(c.corpo.text));
  assert.equal(avisoB, undefined, 'cumprimento não avisa ninguém');

  // Quer fechar: o dono da A recebe o aviso na conversa dele (55), sem cópia ao Gabriel.
  await agente.processar(msg('900', 'm3', 'quero sim'));
  const aviso = tgs().at(-1);
  assert.equal(String(aviso.corpo.chat_id), '55');
  assert.match(aviso.corpo.text, /🔥 Maria escreveu/);
  const idAviso = idTg;

  // Outra conversa do Telegram não manda nada; o dono responde deslizando o aviso.
  assert.equal((await agente.tratarTelegram({ update_id: 2, message: { chat: { id: 77 }, message_id: 2, text: 'oi', reply_to_message: { message_id: idAviso } } })).acao, 'ignorada');
  const r = await agente.tratarTelegram({ update_id: 3, message: { chat: { id: 55 }, message_id: 3, text: 'Oi Maria! Pode vir amanhã às 7h.', reply_to_message: { message_id: idAviso } } });
  assert.equal(r.acao, 'enviada');
  assert.ok(zaps().at(-1).url.includes('/900/messages'));
  assert.equal(zaps().at(-1).corpo.text.body, 'Oi Maria! Pode vir amanhã às 7h.');
  const conv = agente.atendentes.conversasDe(cad.obter(ws, a.id)).todos()[0];
  assert.equal(conv.etapa, 'com-dono');
  assert.equal(conv.historico.at(-1).de, 'dono');

  // Studio B sem avisos ligados: o aviso vai ao Gabriel, com o código para o dono.
  await agente.processar(msg('901', 'm4', 'quero falar com alguém'));
  assert.equal(String(tgs().at(-1).corpo.chat_id), '1');
  assert.match(tgs().at(-1).corpo.text, /\[Studio B\][\s\S]*\/start/);

  // Número desconhecido: ninguém responde e o Gabriel fica sabendo.
  const antes = zaps().length;
  await agente.processar(msg('555', 'm5', 'oi'));
  assert.equal(zaps().length, antes);
  assert.match(tgs().at(-1).corpo.text, /não é o seu nem de um cliente/);

  // Pausado: só repassa ao dono.
  cad.atualizar(ws, a.id, { ativo: false });
  await agente.processar(msg('900', 'm6', 'Oi de novo', '5538911112222')); // segredos:permitir (número de mentira)
  assert.equal(zaps().length, antes);
  assert.match(tgs().at(-1).corpo.text, /pausado/);

  const rel = relatorioDoMes(ws, cad.obter(ws, a.id), '2026-12');
  assert.equal(rel.pessoas, 2);
  assert.equal(rel.passagens, 1);
  assert.match(rel.texto, /Academia A/);

  cad.encerrar(ws, a.id);
  assert.equal(cad.obter(ws, a.id), null);
  assert.equal(fs.existsSync(cad.pastaDoCliente(ws, a.id)), false);
});
