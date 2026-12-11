import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Supressao } from '../regras/supressao.js';
import { situacaoPais, filtrarLiberaveis, fusoDoLead, PAISES } from '../regras/paises.js';
import { limiteEfetivo, LIMITE_MAXIMO, situacaoLimite } from '../regras/limite.js';
import { proximaManha, emSilencio } from '../regras/agenda.js';
import { classificarNivel } from '../regras/nivel.js';
import { registrarResultado, salvarRegras, avaliarRiscos } from '../regras/operacoes.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura, desligarEnsaio, AGORA } from './ajuda.js';
import { aprovar } from '../regras/checklist.js';

/* ---------- Supressão ---------- */
test('supressão: quem disse "no" nunca mais recebe, nem com letra maiúscula', () => {
  const ws = criarWsTeste();
  const s = new Supressao(ws.pasta, ws.relogio);
  s.adicionar('Dono@Empresa.test', 'respondeu no');
  assert.equal(s.conferir('dono@empresa.test').suprimido, true);
  assert.equal(s.conferir(' DONO@EMPRESA.TEST ').suprimido, true);
  assert.equal(s.conferir('outro@empresa.test').suprimido, false);
});

test('supressão por domínio pega qualquer endereço do domínio', () => {
  const ws = criarWsTeste();
  const s = new Supressao(ws.pasta, ws.relogio);
  s.adicionar('@empresa.test', 'domínio');
  assert.equal(s.conferir('qualquer@empresa.test').suprimido, true);
  assert.equal(s.conferirLead({ emails: [], dominio: 'empresa.test' }).suprimido, true);
});

test('supressão é só de acréscimo: não existe remover', () => {
  assert.equal(typeof Supressao.prototype.remover, 'undefined');
  assert.equal(typeof Supressao.prototype.apagar, 'undefined');
});

test('resultado "no" suprime o lead e bloqueia nova aprovação', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 0);
  registrarResultado(ws, lead.id, 'no');
  assert.equal(new Supressao(ws.pasta).conferir(lead.emails[0]).suprimido, true);
  assert.throws(() => aprovar(ws, rascunhoId), /Fora da lista de recusa/);
});

/* ---------- Países ---------- */
test('país sem regra conferida fica bloqueado, mesmo se pedirem para liberar', () => {
  assert.equal(situacaoPais('BR', ['US', 'BR']).liberado, false);
  assert.equal(situacaoPais('PT', ['PT']).liberado, false);
  assert.equal(situacaoPais('XX', ['XX']).liberado, false);
  assert.equal(situacaoPais('US', []).liberado, false);
  assert.equal(situacaoPais('US', ['US']).liberado, true);
  assert.deepEqual(filtrarLiberaveis(['US', 'BR', 'ES', 'ZZ']), ['US']);
  assert.deepEqual(PAISES.US.requisitos.slice(0, 2), ['endereco_postal', 'linha_recusa']);
});

test('lead de país bloqueado não pode ser aprovado', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 0);
  ws.leads.atualizar(lead.id, { pais: 'CA' });
  assert.throws(() => aprovar(ws, rascunhoId), /País liberado/);
});

test('liberar país novo religa o modo de ensaio; país não conferido é ignorado', () => {
  const ws = criarWsTeste();
  desligarEnsaio(ws);
  salvarRegras(ws, { paisesLiberados: [] });
  assert.equal(ws.config().regras.ensaio, false);
  salvarRegras(ws, { paisesLiberados: ['US', 'BR'] });
  assert.deepEqual(ws.config().regras.paisesLiberados, ['US']);
  assert.equal(ws.config().regras.ensaio, true);
});

/* ---------- Limite ---------- */
test('limite diário: teto rígido, sem exceção', () => {
  assert.equal(limiteEfetivo({ regras: { limiteDiario: 3 } }), 3);
  assert.equal(limiteEfetivo({ regras: { limiteDiario: 500 } }), LIMITE_MAXIMO);
  assert.equal(limiteEfetivo({ regras: { limiteDiario: -2 } }), 0);
  const ws = criarWsTeste();
  assert.throws(() => salvarRegras(ws, { limiteDiario: 50 }), /entre 0 e/);
});

test('quarta aprovação do dia é bloqueada; cancelar libera a vaga; no dia seguinte zera', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const ids = [0, 1, 2, 0].map((i, k) => criarRascunhoPronto(ws, i, { email: `x${k}@empresa${k}.test` }).rascunhoId);
  const itens = ids.slice(0, 3).map((id) => aprovar(ws, id).item);
  assert.deepEqual(situacaoLimite(ws), { limite: 3, usados: 3, restante: 0, dentro: false, canal: 'email' });
  assert.throws(() => aprovar(ws, ids[3]), /limite do dia/);
  ws.fila.atualizar(itens[0].id, { estado: 'cancelado' });
  assert.equal(situacaoLimite(ws).usados, 2);
  ws.fila.atualizar(itens[0].id, { estado: 'agendado' });
  ws.avancar(24 * 3600000);
  assert.equal(situacaoLimite(ws).usados, 0);
});

test('envio registrado à mão (fora da Fila do dia) conta no limite do dia do canal', () => {
  const ws = criarWsTeste();
  const hoje = new Date(ws.relogio()).toISOString();
  ws.leads.inserir({ empresa: 'Clínica Exemplo', canal: 'whatsapp', estado: 'enviado', enviadoEm: hoje });
  ws.leads.inserir({ empresa: 'Estúdio Exemplo', canal: 'whatsapp', estado: 'respondeu', enviadoEm: hoje });
  ws.leads.inserir({ empresa: 'Spa Exemplo', canal: 'email', estado: 'enviado', enviadoEm: hoje });
  const daFila = ws.leads.inserir({ empresa: 'Fila Exemplo', canal: 'whatsapp', estado: 'enviado', enviadoEm: hoje });
  ws.fila.inserir({ leadId: daFila.id, canal: 'whatsapp', estado: 'enviado', aprovadoEm: new Date(ws.relogio() - 86400000).toISOString() });
  assert.equal(situacaoLimite(ws, ws.relogio(), 'whatsapp').usados, 2, 'os dois à mão; o da Fila contou no dia em que foi aprovado');
  assert.equal(situacaoLimite(ws, ws.relogio(), 'email').usados, 1);
  ws.avancar(24 * 3600000);
  assert.equal(situacaoLimite(ws, ws.relogio(), 'whatsapp').usados, 0);
});

/* ---------- Agenda ---------- */
test('agendamento cai na manhã do destinatário em dia útil', () => {
  // Terça 08:00 em Raleigh (antes da janela 08:30): 08:30 do mesmo dia.
  assert.equal(new Date(proximaManha(AGORA, 'America/New_York')).toISOString(), '2026-12-01T13:30:00.000Z');
  // Sexta 11:00 em Raleigh: segunda 08:30.
  const sexta = Date.parse('2026-12-04T16:00:00Z');
  assert.equal(new Date(proximaManha(sexta, 'America/New_York')).toISOString(), '2026-12-07T13:30:00.000Z');
  assert.equal(fusoDoLead('US', 'CA'), 'America/Los_Angeles');
  assert.equal(emSilencio(Date.parse('2026-12-01T02:00:00Z'), 'America/Sao_Paulo'), true);
  assert.equal(emSilencio(AGORA, 'America/Sao_Paulo'), false);
});

/* ---------- Nível ---------- */
test('nível: preço/contrato/garantia sobe para "Só você"; dúvida sobe; nunca desce', () => {
  assert.equal(classificarNivel({ texto: 'The project is $750.', categoria: 'agradecimento', categoriasAuto: ['agradecimento'] }).nivel, 'so-voce');
  assert.equal(classificarNivel({ texto: 'Posso garantir o prazo.', categoria: 'x', categoriasAuto: ['x'] }).nivel, 'so-voce');
  assert.equal(classificarNivel({ texto: 'Thanks!', primeiroContato: true }).nivel, 'aprovacao');
  assert.equal(classificarNivel({ texto: 'Thanks!', categoria: 'agradecimento', categoriasAuto: ['agradecimento'], confianca: 0.5 }).nivel, 'aprovacao');
  assert.equal(classificarNivel({ texto: 'Thanks!', categoria: 'agradecimento', categoriasAuto: ['agradecimento'] }).nivel, 'automatico');
});

/* ---------- Pausa automática ---------- */
test('pausa automática por devoluções ou spam, e aprovação parada', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const a = criarRascunhoPronto(ws, 0, { email: 'a@a.test' });
  const b = criarRascunhoPronto(ws, 1, { email: 'b@b.test' });
  const c = criarRascunhoPronto(ws, 2, { email: 'c@c.test' });
  registrarResultado(ws, a.lead.id, 'devolvido');
  assert.equal(ws.config().regras.pausado, false);
  registrarResultado(ws, b.lead.id, 'devolvido');
  assert.equal(ws.config().regras.pausado, true);
  assert.throws(() => aprovar(ws, c.rascunhoId), /Ferramenta ativa/);
  assert.equal(avaliarRiscos(ws), null);
});

test('workspace novo vem com ensaio ligado e limite 3', () => {
  const ws = criarWsTeste();
  assert.equal(ws.config().regras.ensaio, true);
  assert.equal(ws.config().regras.limiteDiario, 3);
  assert.ok(fs.existsSync(path.join(ws.pasta, 'textos.json')));
});
