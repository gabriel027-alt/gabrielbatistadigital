import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toqueDevido, marcarToque } from '../nucleo/sequencia.js';
import { montarPulso } from '../pulso/pulso.js';
import { criarWsTeste } from './ajuda.js';

const DIA = 24 * 60 * 60 * 1000;
const T0 = Date.parse('2026-12-14T12:00:00Z');

function leadEnviado(extra = {}) {
  return { canal: 'whatsapp', estado: 'enviado', enviadoEm: new Date(T0).toISOString(), empresa: 'Clínica Lua', contatoNome: 'Dra. Lua', ...extra };
}

test('sequência: nada no dia 1; prévia no dia 2; ligação no dia 4; para com resposta', () => {
  const l = leadEnviado();
  assert.equal(toqueDevido(l, T0 + 1 * DIA), null);
  assert.equal(toqueDevido(l, T0 + 2 * DIA).tipo, 'previa');
  assert.match(toqueDevido({ ...l, secretaria: true }, T0 + 2 * DIA).textoRecepcao, /A da Dra\. Lua seguiria esse padrão/);
  assert.match(toqueDevido({ ...l, nicho: 'harmonização facial' }, T0 + 2 * DIA).texto, /gabrielbatistadigital\.com\.br\/propostas\/aura/);
  assert.match(toqueDevido({ ...l, nicho: 'dentista estético' }, T0 + 2 * DIA).texto, /modelos\/implantes/);
  assert.equal(toqueDevido({ ...l, toques: [{ tipo: 'previa' }] }, T0 + 3 * DIA), null);
  assert.equal(toqueDevido({ ...l, toques: [{ tipo: 'previa' }] }, T0 + 4 * DIA).tipo, 'ligacao');
  assert.equal(toqueDevido({ ...l, resultado: { tipo: 'outra' } }, T0 + 4 * DIA), null);
  assert.equal(toqueDevido({ ...l, canal: 'email' }, T0 + 4 * DIA), null);
});

test('sequência: marcar o toque grava e o Pulso avisa só o que está devido', () => {
  let agora = T0 + 2 * DIA;
  const ws = criarWsTeste({ relogio: () => agora });
  const l = ws.leads.inserir(leadEnviado());
  assert.ok(montarPulso(ws, agora).alertas.some((a) => a.chave === `toque:${l.id}:previa`));
  marcarToque(ws, l.id, 'previa');
  assert.equal(ws.leads.obter(l.id).toques[0].tipo, 'previa');
  assert.ok(!montarPulso(ws, agora).alertas.some((a) => a.chave.startsWith(`toque:${l.id}`)));
  agora = T0 + 4 * DIA;
  assert.ok(montarPulso(ws, agora).alertas.some((a) => a.chave === `toque:${l.id}:ligacao`));
  assert.throws(() => marcarToque(ws, l.id, 'spam'), /desconhecido/);
});
