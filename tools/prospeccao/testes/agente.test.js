import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classificar, decidir, buscaDoNicho, lerFiltro, lerDores } from '../agente/cerebro.js';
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

test('sequência: elogio → filtro → Google → prévia → Gabriel', () => {
  let d = decidir({ conversa: { etapa: 'elogio-enviado' }, lead, texto: 'Mandam sim, bastante!', temPrevia: true });
  assert.equal(d.etapa, 'filtro-enviado');
  assert.match(d.enviar[0].texto, /já têm site ou já fizeram anúncio/);
  d = decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'Não, só o Instagram mesmo', temPrevia: true });
  assert.equal(d.etapa, 'google-enviado');
  assert.equal(d.filtro, 'nunca');
  assert.match(d.enviar[0].texto, /"ortodontista em Cláudio" no Google/);
  d = decidir({ conversa: { etapa: 'google-enviado', respostasAgente: 2 }, lead, texto: 'Nunca pesquisei não', temPrevia: true });
  assert.equal(d.etapa, 'previa-enviada');
  assert.equal(d.enviar[0].imagem, true);
  assert.match(d.enviar[0].texto, /Dra\. Paula/);
  d = decidir({ conversa: { etapa: 'previa-enviada', respostasAgente: 2 }, lead, texto: 'Amei, como funciona?', temPrevia: true });
  assert.equal(d.etapa, 'com-gabriel');
  assert.equal(d.avisar, 'urgente');
  assert.equal(d.resultado, 'yes');
});

test('preço, recusa e pergunta vão para o Gabriel sem inventar', () => {
  const preco = decidir({ conversa: {}, lead, texto: 'quanto fica?', temPrevia: true });
  assert.equal(preco.etapa, 'com-gabriel');
  assert.doesNotMatch(preco.enviar[0].texto, /\?|página/, 'no preço, segura sem nova pergunta e sem "página" (27/12)');
  const r = decidir({ conversa: {}, lead, texto: 'não tenho interesse, obrigada', temPrevia: true });
  assert.equal(r.etapa, 'encerrada');
  assert.equal(r.resultado, 'no');
  assert.equal(decidir({ conversa: {}, lead, texto: 'Mas por que pergunta?', temPrevia: true }).etapa, 'com-gabriel');
  assert.equal(decidir({ conversa: { etapa: 'google-enviado' }, lead, texto: 'não', temPrevia: false }).etapa, 'com-gabriel');
  assert.equal(decidir({ conversa: { etapa: 'com-gabriel' }, lead, texto: 'oi?', temPrevia: true }).enviar.length, 0);
  assert.equal(decidir({ conversa: { etapa: 'elogio-enviado', respostasAgente: 3 }, lead, texto: 'ok', temPrevia: true }).etapa, 'com-gabriel');
});

test('filtro do Oliveira: lê a resposta e decide sem confundir "já temos site" com recusa', () => {
  assert.equal(lerFiltro('Já tivemos site, mas não deu resultado'), 'ruim');
  assert.equal(lerFiltro('Fizemos anúncio uma vez, gastei e nada'), 'ruim');
  assert.equal(lerFiltro('Temos site e o anúncio dá muito resultado'), 'estruturado');
  assert.equal(lerFiltro('Nunca fiz'), 'nunca');
  assert.equal(lerFiltro('não, só pelo insta'), 'nunca');
  assert.equal(lerFiltro('tenho um site sim'), 'neutro');
  assert.equal(lerFiltro('Não tenho interesse'), 'recusa');
  const estr = decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'Já temos site e a agência cuida do anúncio, dá bastante retorno', temPrevia: true });
  assert.equal(estr.etapa, 'com-gabriel');
  assert.equal(estr.avisar, 'normal');
  assert.equal(estr.enviar.length, 0);
  const ruim = decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'Já tive site, desativei', temPrevia: true });
  assert.equal(ruim.etapa, 'google-enviado');
  assert.match(ruim.enviar[0].texto, /^Entendi, isso acontece muito/);
  const neutro = decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'Já temos site', temPrevia: true });
  assert.equal(neutro.etapa, 'google-enviado', 'site sem dizer se funciona não é recusa');
  assert.equal(decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'quanto custa?', temPrevia: true }).etapa, 'com-gabriel');
  assert.equal(decidir({ conversa: { etapa: 'filtro-enviado', respostasAgente: 1 }, lead, texto: 'Por quê?', temPrevia: true }).etapa, 'com-gabriel');
});

test('sondagem: o dono diz a dor, o agente espelha, aprofunda e passa a proposta para o Gabriel', () => {
  assert.deepEqual(lerDores('Responder o WhatsApp, não dou conta'), ['atendimento']);
  assert.deepEqual(lerDores('aluno novo tá fraco esse fim de ano'), ['clientes']);
  assert.deepEqual(lerDores('a cobrança das mensalidades e a planilha'), ['cobranca', 'organizacao']);
  assert.deepEqual(lerDores('Foi sim rsrs'), []);
  assert.deepEqual(lerDores('o custo, tudo caro, aluguel subiu'), ['custos']);
  const loja = { id: 'l', cidade: 'Montes Claros - MG', nicho: 'academia' };
  let d = decidir({ conversa: { etapa: 'elogio-enviado' }, lead: loja, texto: 'Ah, responder o pessoal no WhatsApp, chega mensagem o dia todo', temPrevia: false });
  assert.equal(d.etapa, 'dor-aprofundada');
  assert.deepEqual(d.dores, ['atendimento']);
  assert.match(d.enviar[0].texto, /^Entendi, atendimento no WhatsApp pesa mesmo/);
  assert.match(d.enviar[0].texto, /fica pra depois\?$/);
  d = decidir({ conversa: { etapa: 'dor-aprofundada', respostasAgente: 1, dores: ['atendimento'] }, lead: loja, texto: 'Fica pra depois, e às vezes perco aluno', temPrevia: false });
  assert.equal(d.etapa, 'com-gabriel');
  assert.equal(d.avisar, 'urgente');
  assert.match(d.motivo, /atendimento no WhatsApp/);
  const sem = decidir({ conversa: { etapa: 'elogio-enviado' }, lead: loja, texto: 'Obrigado!', temPrevia: false });
  assert.equal(sem.etapa, 'filtro-enviado', 'sem dor dita, segue o filtro');
  assert.equal(decidir({ conversa: { etapa: 'elogio-enviado' }, lead: loja, texto: 'Não tenho interesse', temPrevia: false }).etapa, 'encerrada');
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
  assert.match(enviadas[0], /já têm site ou já fizeram anúncio/);
  assert.ok(chamadas.some((c) => c.url.includes('api.telegram.org')));
  await agente.processar(msg('b', 'nunca'));
  assert.match(chamadas.filter((c) => c.corpo?.type === 'text').map((c) => c.corpo.text.body).at(-1), /pesquisou "harmonização facial em Montes Claros"/);
  await agente.processar(msg('c', 'nunca'));
  assert.equal(agente.conversas.todos()[0].etapa, 'com-gabriel', 'sem prévia montada, passa para o Gabriel');
});

test('o Gabriel responde pelo Telegram: a resposta ao aviso vai para a pessoa pelo número da Meta (27/12)', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agente-tg-'));
  let agora = Date.parse('2026-12-28T10:00:00-03:00');
  const ws = new Workspace('t', { pasta, relogio: () => agora, cofre: { proteger: (s) => s, desproteger: (s) => s } });
  ws.salvarPrivado({ agenteToken: 'EAAx', agenteNumeroId: '123', agenteTesteNumero: '5538988887777', telegramToken: 't', telegramChatId: '1' }); // segredos:permitir (número de mentira)
  const chamadas = []; let idTg = 100;
  const buscar = async (url, op) => {
    const corpo = op?.body && typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push({ url, corpo });
    const json = url.includes('api.telegram.org') ? { ok: true, result: { message_id: ++idTg } } : { ok: true, id: 'x' };
    return { ok: true, status: 200, json: async () => json };
  };
  const agente = criarAgente({ ws, buscar, esperar: async () => {} });
  await agente.processar({ entry: [{ changes: [{ value: { messages: [{ from: '553888887777', id: 'a', timestamp: '1', type: 'text', text: { body: 'quanto custa?' } }] } }] }] }); // segredos:permitir (número de mentira)
  const aviso = chamadas.filter((c) => c.url.includes('sendMessage')).at(-1);
  assert.match(aviso.corpo.text, /deslize esta mensagem/);
  const idAviso = idTg;
  const tg = (texto, extra = {}) => ({ update_id: 1, message: { chat: { id: 1 }, message_id: 900, text: texto, ...extra } });

  assert.equal((await agente.tratarTelegram(tg('oi', { chat: { id: 999 } }))).acao, 'ignorada', 'outra conversa do Telegram não manda nada');
  assert.equal((await agente.tratarTelegram(tg('Oi!'))).acao, 'sem-alvo', 'sem responder a um aviso, não adivinha a pessoa');
  const r = await agente.tratarTelegram(tg('Oi, Dra.! Aqui é o Gabriel mesmo.', { reply_to_message: { message_id: idAviso } }));
  assert.equal(r.acao, 'enviada');
  const wa = chamadas.filter((c) => c.corpo?.type === 'text').at(-1);
  assert.equal(wa.corpo.text.body, 'Oi, Dra.! Aqui é o Gabriel mesmo.');
  assert.equal(wa.corpo.to, '5538988887777'); // segredos:permitir (número de mentira)
  const conv = agente.conversas.todos()[0];
  assert.equal(conv.etapa, 'com-gabriel');
  assert.equal(conv.historico.at(-1).de, 'gabriel');
  assert.match(chamadas.filter((c) => c.url.includes('sendMessage')).at(-1).corpo.text, /Enviado/);

  agora += 25 * 3600_000;
  assert.equal((await agente.tratarTelegram(tg('E aí?', { reply_to_message: { message_id: idAviso } }))).acao, 'fora-da-janela', 'depois de 24 horas a Meta não deixa: avisa sem tentar');
});
