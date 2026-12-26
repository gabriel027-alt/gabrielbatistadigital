import test from 'node:test';
import assert from 'node:assert/strict';
import { criarWsTeste } from './ajuda.js';
import { paginaFilaDia } from '../interface/pagina-fila-dia.js';
import { montarPulso } from '../pulso/pulso.js';
import { diaUtil, somarUteis, retornoDevido, marcarRetorno, marcarAguardando, encerrarRetorno, painelRetornos, trilhaDe, semEtapa } from '../nucleo/retorno.js';

const em = (dia, h = 12) => Date.parse(`${dia}T${String(h + 3).padStart(2, '0')}:00:00Z`); // meio-dia em Brasília
const lead = (o = {}) => ({ empresa: 'Studio Viva', contatoNome: 'Dra. Ana Lima', nicho: 'pilates', cidade: 'Montes Claros', canal: 'whatsapp', estado: 'enviado', enviadoEm: new Date(em('2026-12-21', 9)).toISOString(), ...o });

test('calendário: feriados e vésperas não são úteis; no recesso só a conversa quente anda', () => {
  assert.equal(diaUtil('2026-12-24'), false);
  assert.equal(diaUtil('2026-12-25'), false);
  assert.equal(diaUtil('2026-12-31'), false);
  assert.equal(diaUtil('2027-01-01'), false);
  assert.equal(diaUtil('2026-12-28'), true);
  assert.equal(diaUtil('2026-12-28', { frio: true }), false);
  assert.equal(somarUteis('2026-12-23', 2), '2026-12-29', 'pula 24, 25 e o fim de semana');
  assert.equal(somarUteis('2026-12-23', 1, { frio: true }), '2027-01-04', 'frio espera o recesso');
});

test('sem resposta: prova do Google, áudio e fim, em dias úteis; nunca no recesso', () => {
  const l = lead({ enviadoEm: new Date(em('2026-12-14', 9)).toISOString() });
  const r = retornoDevido(l, em('2026-12-16'));
  assert.equal(r.passo, 'google');
  assert.equal(r.devido, true);
  assert.match(r.texto, /^Oi, Dra\. Ana! Pesquisei "pilates em Montes Claros" no Google/);
  const noRecesso = retornoDevido(lead(), em('2026-12-28'));
  assert.equal(noRecesso.devido, false);
  assert.equal(noRecesso.quando, '2027-01-04', 'primeiro dia útil depois do recesso');
});

test('marcar o retorno passa para o próximo; um por dia; o último encerra', () => {
  let agora = em('2026-12-16');
  const ws = criarWsTeste({ relogio: () => agora });
  const l = ws.leads.inserir(lead({ enviadoEm: new Date(em('2026-12-14', 9)).toISOString() }));
  marcarRetorno(ws, l.id);
  assert.equal(retornoDevido(ws.leads.obter(l.id), agora), null, 'um por dia');
  agora = em('2027-01-05');
  const r2 = retornoDevido(ws.leads.obter(l.id), agora);
  assert.equal(r2.passo, 'audio');
  marcarRetorno(ws, l.id);
  agora = em('2027-01-08');
  const r3 = retornoDevido(ws.leads.obter(l.id), agora);
  assert.equal(r3.passo, 'fim');
  assert.match(r3.texto, /Um ótimo ano/);
  assert.equal(marcarRetorno(ws, l.id).encerrou, true);
  assert.equal(retornoDevido(ws.leads.obter(l.id), em('2027-01-20')), null);
});

test('quem nunca respondeu há mais de 10 dias úteis ganha uma retomada só, com feliz ano novo', () => {
  const l = lead({ enviadoEm: new Date(em('2026-12-07', 9)).toISOString() });
  assert.equal(trilhaDe(l, '2027-01-04'), 'retomada');
  const r = retornoDevido(l, em('2027-01-04'));
  assert.equal(r.devido, true);
  assert.match(r.texto, /Feliz ano novo! 🎉 Aqui é o Gabriel, te escrevi em dezembro/);
  assert.equal(retornoDevido(l, em('2026-12-29')).devido, false, 'no recesso, não');
});

test('conversa parada: a etapa decide o passo; preço pede Pix ou cartão e lembra o prazo real', () => {
  let agora = em('2026-12-24');
  const ws = criarWsTeste({ relogio: () => agora });
  const l = ws.leads.inserir(lead({ estado: 'respondeu', resultado: { tipo: 'outra' } }));
  assert.equal(semEtapa(ws.leads.obter(l.id)), true);
  marcarAguardando(ws, l.id, 'preco');
  agora = em('2026-12-29');
  const r = retornoDevido(ws.leads.obter(l.id), agora);
  assert.equal(r.passo, 'decidir');
  assert.equal(r.devido, true, 'conversa quente anda no recesso');
  assert.match(r.texto, /primeira semana de janeiro\. Prefere fazer o sinal no Pix ou no cartão\?/);
  marcarRetorno(ws, l.id);
  agora = em('2027-01-14');
  marcarRetorno(ws, l.id);
  agora = em('2027-01-20');
  assert.match(retornoDevido(ws.leads.obter(l.id), agora).texto, /vale até 31\/01/);
  marcarAguardando(ws, l.id, 'previa');
  agora = em('2027-01-22');
  assert.equal(retornoDevido(ws.leads.obter(l.id), agora).passo, 'viu', 'nova etapa recomeça a contagem');
  encerrarRetorno(ws, l.id);
  assert.equal(retornoDevido(ws.leads.obter(l.id), em('2027-02-10')), null);
});

test('painel junta os de hoje, os próximos e os sem etapa', () => {
  const ws = criarWsTeste({ relogio: () => em('2027-01-04') });
  ws.leads.inserir(lead({ enviadoEm: new Date(em('2026-12-07', 9)).toISOString() }));
  ws.leads.inserir(lead({ empresa: 'B', estado: 'respondeu', resultado: { tipo: 'outra' } }));
  ws.leads.inserir(lead({ empresa: 'C', canal: 'email' }));
  const p = painelRetornos(ws);
  assert.equal(p.hoje.length, 1);
  assert.equal(p.semEtapa.length, 1);
});

test('retornos frios: no máximo 10 por dia; os outros vão para os dias seguintes', () => {
  const ws = criarWsTeste({ relogio: () => em('2027-01-04') });
  for (let i = 0; i < 23; i += 1) ws.leads.inserir(lead({ empresa: `L${i}`, enviadoEm: new Date(em('2026-12-07', 9) + i * 60000).toISOString() }));
  const p = painelRetornos(ws);
  assert.equal(p.hoje.length, 10);
  assert.equal(p.hoje[0].lead.empresa, 'L0', 'as mais antigas primeiro');
  const dias = {};
  for (const x of p.proximos) dias[x.r.quando] = (dias[x.r.quando] || 0) + 1;
  assert.deepEqual(dias, { '2027-01-05': 10, '2027-01-06': 3 });
});
test('a Fila do dia mostra os retornos de hoje e os sem etapa; o Pulso junta num alerta só', () => {
  const ws = criarWsTeste({ relogio: () => em('2027-01-04') });
  ws.leads.inserir(lead({ enviadoEm: new Date(em('2026-12-22', 9)).toISOString(), whatsapp: { numero: '55' + '38' + '9'.repeat(9) } }));
  ws.leads.inserir(lead({ empresa: 'Clínica B', estado: 'respondeu', resultado: { tipo: 'outra' } }));
  const html = String(paginaFilaDia({ ws, sessao: { csrf: 'x' }, config: ws.config() }));
  assert.match(html, /Primeiro: retornos de hoje \(1\)/);
  assert.match(html, /Pesquisei &quot;pilates em Montes Claros&quot;|Pesquisei "pilates em Montes Claros"/);
  assert.match(html, /wa\.me\//);
  assert.match(html, /Responderam e pararam: em que pé está\? \(1\)/);
  const p = montarPulso(ws);
  assert.ok(p.alertas.some((a) => a.titulo === 'Retornos de hoje: 1'));
  assert.ok(p.alertas.some((a) => /sem etapa/.test(a.titulo)));
});