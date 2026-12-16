import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toqueDevido, marcarToque, salvarRoteiro, registrarLigacao, concluirConversa, conversaPendente, dorDe } from '../nucleo/sequencia.js';
import { montarPulso } from '../pulso/pulso.js';
import { criarWsTeste } from './ajuda.js';

const DIA = 24 * 60 * 60 * 1000;
const T0 = Date.parse('2026-12-14T12:00:00Z');
const NUM = ['55', '38', '99999', '0000'].join('');

function leadEnviado(extra = {}) {
  return { canal: 'whatsapp', estado: 'enviado', enviadoEm: new Date(T0).toISOString(), empresa: 'Clínica Lua', contatoNome: 'Dra. Lua', ...extra };
}
const feito = (tipo, quando) => ({ tipo, data: new Date(quando).toISOString() });

test('sequência: nada no dia 1; projeto no dia 2; áudio no dia seguinte; ligação no dia 4; para com resposta', () => {
  const l = leadEnviado();
  assert.equal(toqueDevido(l, T0 + 1 * DIA), null);
  assert.equal(toqueDevido(l, T0 + 2 * DIA).tipo, 'previa');
  assert.match(toqueDevido({ ...l, secretaria: true }, T0 + 2 * DIA).textoRecepcao, /a da Dra\. Lua seria criada do zero/);
  assert.match(toqueDevido({ ...l, nicho: 'harmonização facial' }, T0 + 2 * DIA).texto, /gabrielbatistadigital\.com\.br\/propostas\/aura/);
  assert.match(toqueDevido({ ...l, nicho: 'dentista estético' }, T0 + 2 * DIA).texto, /modelos\/implantes/);
  // Um toque por dia: o áudio não aparece no mesmo dia do projeto.
  const comPrevia = { ...l, toques: [feito('previa', T0 + 2 * DIA)] };
  assert.equal(toqueDevido(comPrevia, T0 + 2 * DIA + 3600e3), null);
  assert.equal(toqueDevido(comPrevia, T0 + 3 * DIA).tipo, 'audio');
  const comAudio = { ...l, toques: [feito('previa', T0 + 2 * DIA), feito('audio', T0 + 3 * DIA)] };
  assert.equal(toqueDevido(comAudio, T0 + 3 * DIA + 7200e3), null);
  assert.equal(toqueDevido(comAudio, T0 + 4 * DIA).tipo, 'ligacao');
  assert.equal(toqueDevido({ ...l, resultado: { tipo: 'outra' } }, T0 + 4 * DIA), null);
  assert.equal(toqueDevido({ ...l, canal: 'email' }, T0 + 4 * DIA), null);
});

test('sequência: abordagem com o projeto no dia 0 pede o áudio no dia 2', () => {
  const l = leadEnviado({ toques: [feito('previa', T0)] });
  assert.equal(toqueDevido(l, T0 + 2 * DIA).tipo, 'audio');
});

test('sequência: dias pelo calendário de Brasília; lead atrasado vai direto para a ligação; acaba no dia 14', () => {
  // Enviado às 21h de Brasília: às 9h do dia seguinte já é o dia 1, e no outro, o dia 2 (só 36 horas depois).
  const noite = leadEnviado({ enviadoEm: '2026-12-15T00:00:00.000Z' });
  assert.equal(toqueDevido(noite, Date.parse('2026-12-15T12:00:00Z')), null);
  assert.equal(toqueDevido(noite, Date.parse('2026-12-16T12:00:00Z')).tipo, 'previa');
  const atrasado = leadEnviado();
  assert.equal(toqueDevido(atrasado, T0 + 6 * DIA).tipo, 'ligacao');
  assert.equal(toqueDevido(atrasado, T0 + 15 * DIA), null);
});

test('sequência: recepção que disse "vou repassar" pede a ligação 2 dias depois, sem mais texto', () => {
  const r = leadEnviado({ estado: 'respondeu', secretaria: true, resultado: { tipo: 'outra', data: new Date(T0 + DIA).toISOString() } });
  assert.equal(toqueDevido(r, T0 + 2 * DIA), null);
  const t = toqueDevido(r, T0 + 3 * DIA);
  assert.equal(t.tipo, 'ligacao');
  assert.ok(t.recepcao);
  // Sem a marca de secretária, a resposta foi da doutora: a sequência para.
  assert.equal(toqueDevido({ ...r, secretaria: false }, T0 + 3 * DIA), null);
});

test('roteiro: textos ajustados ao lead (quem atende, a dor) e texto escrito à mão', () => {
  const ws = criarWsTeste({ relogio: () => T0 + 4 * DIA });
  const l = ws.leads.inserir(leadEnviado({ secretaria: true, cidade: 'Montes Claros', nicho: 'harmonização facial', toques: [feito('previa', T0), feito('audio', T0 + 2 * DIA)] }));
  assert.match(dorDe(ws.leads.obter(l.id)), /harmonização facial em Montes Claros no Google não encontra uma página própria/);
  salvarRoteiro(ws, l.id, { secretariaNome: 'Larissa', dor: 'O anúncio leva direto para o WhatsApp, sem uma página com os resultados' });
  const t = toqueDevido(ws.leads.obter(l.id), T0 + 4 * DIA);
  assert.equal(t.tipo, 'ligacao');
  assert.match(t.texto, /É a Larissa\?/);
  assert.match(t.texto, /Notei que o anúncio leva direto para o WhatsApp, sem uma página com os resultados\. Queria/);
  salvarRoteiro(ws, l.id, { secretariaNome: 'Larissa', ligacao: 'Texto meu, escrito à mão.' });
  assert.equal(toqueDevido(ws.leads.obter(l.id), T0 + 4 * DIA).texto, 'Texto meu, escrito à mão.');
  assert.equal(dorDe({ roteiro: { dor: 'Google não mostra a clínica' } }), 'Google não mostra a clínica.');
});

test('ligação: ninguém atendeu conta tentativa; marcou guarda a conversa; sem interesse vira recusa', () => {
  let agora = T0 + 4 * DIA;
  const ws = criarWsTeste({ relogio: () => agora });
  const base = { toques: [feito('previa', T0), feito('audio', T0 + 2 * DIA)], whatsapp: { numero: NUM } };
  const a = ws.leads.inserir(leadEnviado(base));
  registrarLigacao(ws, a.id, { resultado: 'nao-atendeu' });
  assert.equal(toqueDevido(ws.leads.obter(a.id), agora + 3600e3), null, 'tentativa de hoje: só amanhã');
  agora += DIA;
  assert.equal(toqueDevido(ws.leads.obter(a.id), agora).tentativas, 1);
  assert.throws(() => registrarLigacao(ws, a.id, { resultado: 'marcou' }), /quando/);
  registrarLigacao(ws, a.id, { resultado: 'marcou', quando: 'quinta 17h', nota: 'falei com a Larissa' });
  const depois = ws.leads.obter(a.id);
  assert.ok(conversaPendente(depois));
  assert.ok(depois.toques.some((t) => t.tipo === 'ligacao'));
  assert.ok(montarPulso(ws, agora).alertas.some((x) => x.chave === `conversa:${a.id}`));
  concluirConversa(ws, a.id);
  assert.ok(!conversaPendente(ws.leads.obter(a.id)));

  const b = ws.leads.inserir(leadEnviado({ ...base, whatsapp: { numero: ['55', '38', '99999', '0001'].join('') } }));
  registrarLigacao(ws, b.id, { resultado: 'sem-interesse' });
  assert.equal(ws.leads.obter(b.id).estado, 'recusou');

  const c = ws.leads.inserir(leadEnviado({ ...base, whatsapp: { numero: ['55', '38', '99999', '0002'].join('') } }));
  registrarLigacao(ws, c.id, { resultado: 'nao-atendeu' });
  agora += DIA;
  registrarLigacao(ws, c.id, { resultado: 'nao-atendeu' });
  assert.equal(toqueDevido(ws.leads.obter(c.id), agora + 2 * DIA), null, 'duas tentativas encerram a ligação');
});

test('sequência: marcar o toque grava e o Pulso avisa só o que está devido', () => {
  let agora = T0 + 2 * DIA;
  const ws = criarWsTeste({ relogio: () => agora });
  const l = ws.leads.inserir(leadEnviado());
  assert.ok(montarPulso(ws, agora).alertas.some((a) => a.chave === `toque:${l.id}:previa`));
  marcarToque(ws, l.id, 'previa');
  assert.equal(ws.leads.obter(l.id).toques[0].tipo, 'previa');
  assert.ok(!montarPulso(ws, agora).alertas.some((a) => a.chave.startsWith(`toque:${l.id}`)));
  agora = T0 + 3 * DIA;
  assert.ok(montarPulso(ws, agora).alertas.some((a) => a.chave === `toque:${l.id}:audio`));
  marcarToque(ws, l.id, 'audio');
  agora = T0 + 4 * DIA;
  assert.ok(montarPulso(ws, agora).alertas.some((a) => a.chave === `toque:${l.id}:ligacao`));
  assert.throws(() => marcarToque(ws, l.id, 'spam'), /desconhecido/);
});
