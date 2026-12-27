import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { triarPlano, LIMITE_PLANO } from '../interface/pagina-cerebro.js';
import { lerFrontmatter, lerAgentes, lerMemoria, lerIdeias, lerPropostas, decidirProposta, adicionarProposta, ORDEM_AGENTES, registrarExecucao, lerLinhaDoTempo } from '../cerebro/leitor.js';

const alerta = (prioridade, chave, detalhe = '') => ({ prioridade, chave, titulo: chave, detalhe, link: '/' });

test('triagem: resposta recente primeiro, antigos fora, no máximo 7', () => {
  const alertas = [
    alerta(1, 'lembrete:a', 'Enviado há 9 dias, sem resposta.'),
    alerta(1, 'lembrete:b', 'Enviado há 24 dias, sem resposta.'),
    alerta(1, 'resposta:c:x', 'Registrado há 5h. Responda.'),
    alerta(1, 'resposta:d:x', 'Registrado há 200h. Responda.'),
    alerta(1, 'toque:e:ligar', 'Dia 10 sem resposta.'),
    alerta(2, 'aprovar:hoje', 'A mais antiga espera há 2 dia(s).'),
    alerta(3, 'melhoria:descarte', 'só no Pulso'),
  ];
  const { itens, antigos } = triarPlano(alertas);
  assert.deepEqual(itens.map((i) => i.chave), ['resposta:c:x', 'lembrete:a', 'aprovar:hoje']);
  assert.equal(antigos, 3);
  const muitos = Array.from({ length: 12 }, (_, i) => alerta(1, `resposta:${i}:x`, 'Registrado há 2h.'));
  const r = triarPlano(muitos);
  assert.equal(r.itens.length, LIMITE_PLANO);
  assert.equal(r.antigos, 12 - LIMITE_PLANO);
});

test('frontmatter e os 7 agentes do projeto existem com modelo', () => {
  assert.deepEqual(lerFrontmatter('---\nname: x\nmodel: opus\n---\ncorpo'), { name: 'x', model: 'opus' });
  const ws = { pasta: fs.mkdtempSync(path.join(os.tmpdir(), 'cb-')), relogio: Date.now };
  const ag = lerAgentes(ws);
  assert.equal(ag.length, ORDEM_AGENTES.length);
  for (const a of ag) {
    assert.ok(a.existe, `falta .claude/agents/${a.id}.md`);
    assert.ok(['haiku', 'sonnet', 'opus'].includes(a.modelo), `${a.id}: modelo ${a.modelo}`);
  }
});

test('ao vivo: trabalhando por tarefa, entregou fecha a tarefa, velho vira parado', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-'));
  let t = Date.parse('2026-12-24T13:00:00Z');
  const ws = { pasta, relogio: () => t };
  registrarExecucao(ws, { agente: 'cacador', estado: 'trabalhando', tarefa: 'A' });
  registrarExecucao(ws, { agente: 'cacador', estado: 'trabalhando', tarefa: 'B' });
  registrarExecucao(ws, { agente: 'cacador', estado: 'entregou', tarefa: 'A', nota: '10' });
  let c = lerAgentes(ws).find((a) => a.id === 'cacador');
  assert.equal(c.estado, 'trabalhando');
  assert.deepEqual(c.ativos.map((x) => x.tarefa), ['B']);
  assert.equal(lerLinhaDoTempo(ws).length, 3);
  t += 2 * 60 * 60 * 1000;
  c = lerAgentes(ws).find((a) => a.id === 'cacador');
  assert.equal(c.estado, 'entregou');
  assert.equal(c.vezes, 1);
});

test('memória e ideias são lidas, sem dado de lead', () => {
  const mem = lerMemoria();
  assert.ok(mem.length >= 5);
  assert.ok(lerIdeias().length >= 5);
  for (const m of fs.readdirSync(path.join(import.meta.dirname, '..', 'cerebro', 'memoria'))) {
    const t = fs.readFileSync(path.join(import.meta.dirname, '..', 'cerebro', 'memoria', m), 'utf8');
    assert.doesNotMatch(t, /\(\d{2}\)\s?\d{4,5}-\d{4}|\b55\d{10,11}\b|@\w+\.\w+/, `${m} tem telefone ou e-mail`);
  }
});

test('proposta: aprovar grava uma vez só', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-'));
  const anotados = [];
  const ws = { pasta, relogio: () => Date.parse('2026-12-24T10:00:00Z'), registro: { anotar: (e) => anotados.push(e) } };
  fs.writeFileSync(path.join(pasta, 'cerebro-propostas.json'), JSON.stringify([{ id: 'p1', mudanca: 'x', prova: 'y' }]));
  assert.equal(decidirProposta(ws, 'p1', 'aprovada').decisao, 'aprovada');
  assert.equal(lerPropostas(ws)[0].decisao, 'aprovada');
  assert.equal(anotados[0].acao, 'cerebro-proposta');
  assert.throws(() => decidirProposta(ws, 'p1', 'recusada'), /já foi decidida/);
  assert.throws(() => decidirProposta(ws, 'p2', 'aprovada'), /não encontrada/);
  assert.throws(() => decidirProposta(ws, 'p1', 'talvez'), /inválida/);
});

test('proposta nova do radar: entra uma vez, sem repetir a que está aberta', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-'));
  const ws = { pasta, relogio: () => Date.parse('2026-12-28T10:00:00Z'), registro: { anotar: () => {} } };
  const dados = { autor: 'radar', arquivo: 'docs/comercial/CONTRATO-ATENDENTE-WHATSAPP.md', mudanca: 'atualizar a cláusula 6 com a tabela nova da Meta', prova: 'documentação oficial da Meta' };
  const p = adicionarProposta(ws, dados);
  assert.equal(p.autor, 'radar');
  assert.equal(adicionarProposta(ws, dados).repetida, true);
  assert.equal(lerPropostas(ws).length, 1);
  assert.throws(() => adicionarProposta(ws, { autor: 'radar', arquivo: 'x', mudanca: 'y' }), /prova/);
});
