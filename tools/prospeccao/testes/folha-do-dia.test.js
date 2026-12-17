import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { montarFolha, gravarFolha, mensagensPorLead } from '../pulso/folha-do-dia.js';
import { normalizarTelefone, numeroParaLigar, salvarRoteiro } from '../nucleo/sequencia.js';
import { atualizarFolha, verificarAvisos } from '../pulso/avisos.js';
import { montarPulso } from '../pulso/pulso.js';
import { textoManha } from '../pulso/texto.js';
import { criarWsTeste } from './ajuda.js';

const DIA = 86400000;
// Terça, 15/12/2026 às 12h UTC (9h em Brasília); os leads foram enviados 4 e 2 dias antes.
const AGORA = Date.parse('2026-12-15T12:00:00Z');
const NUM = ['55', '31', '98888', '0000'].join('');

function preparar() {
  const ws = criarWsTeste();
  ws.relogio = () => AGORA;
  ws.leads.inserir({ canal: 'whatsapp', estado: 'enviado', enviadoEm: new Date(AGORA - 4 * DIA).toISOString(), empresa: 'Clínica Sol', contatoNome: 'Dr. Paulo', cidade: 'Belo Horizonte', nicho: 'harmonização facial', secretaria: true, whatsapp: { numero: NUM } });
  ws.leads.inserir({ canal: 'whatsapp', estado: 'enviado', enviadoEm: new Date(AGORA - 2 * DIA).toISOString(), empresa: 'Clínica Lua', contatoNome: 'Dra. Lua', cidade: 'Montes Claros', nicho: 'estética', toques: [{ tipo: 'previa', data: new Date(AGORA - 1.5 * DIA).toISOString() }] });
  return ws;
}

test('folha do dia: ligação e áudio com botão, dor, abertura pela recepção e copiloto offline', () => {
  const ws = preparar();
  const h = montarFolha(ws, AGORA);
  assert.match(h, /1 ligação\(ões\) · 1 áudio/);
  assert.match(h, new RegExp(`href="tel:\\+${NUM}"`));
  assert.match(h, /Falo com a recepção do Dr\. Paulo\? Com quem eu falo\?/);
  assert.match(h, /data-copiloto=/);
  assert.match(h, /Passaram para o gestor, dono ou sócio/);
  assert.match(h, /Texto do áudio/);
  assert.match(h, /Sem número na ferramenta/);
  assert.match(h, /<script>\/\/ Copiloto da conversa/);
});

test('folha do dia: grava no workspace e no Drive configurado; a rotina só roda em dia útil, das 8h às 20h', () => {
  const ws = preparar();
  const drive = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-'));
  ws.alterarConfig((c) => { c.folha = { drive }; });
  const r = gravarFolha(ws, AGORA);
  assert.deepEqual(r.erros, []);
  assert.ok(fs.existsSync(path.join(drive, 'folha-do-dia.html')));
  assert.ok(fs.existsSync(path.join(ws.pasta, 'folhas', 'folha-2026-12-15.html')));
  fs.rmSync(path.join(drive, 'folha-do-dia.html'));
  assert.equal(atualizarFolha(ws, Date.parse('2026-12-15T10:00:00Z')), null); // 7h em Brasília
  assert.equal(atualizarFolha(ws, Date.parse('2026-12-19T13:00:00Z')), null); // sábado
  assert.ok(atualizarFolha(ws, AGORA));
  assert.ok(fs.existsSync(path.join(drive, 'folha-do-dia.html')));
});

test('aviso da manhã no Telegram: depois do resumo, uma mensagem por lead com número e texto', async () => {
  const ws = preparar();
  ws.alterarConfig((c) => { c.folha = { ligada: false }; c.avisos = { ...(c.avisos || {}), canais: { windows: false, email: false, telegram: true } }; });
  const tg = [];
  // 8h30 em Brasília de uma terça.
  const r = await verificarAvisos(ws, { agora: Date.parse('2026-12-15T11:31:00Z'), enviar: async () => ({ ok: ['telegram'], erros: [] }), enviarTelegram: async (m) => { tg.push(m.texto); } });
  assert.equal(r[0].tipo, 'manha');
  assert.equal(tg.length, 3);
  assert.match(tg[0], /^Hoje: 1 ligação\(ões\) e 1 áudio/);
  assert.match(tg[1], /1\/2 · LIGAR · Dr\. Paulo/);
  assert.match(tg[1], new RegExp(`tel:\\+${NUM}[\\s\\S]*wa\\.me/${NUM}`));
  assert.match(tg[2], /2\/2 · ÁUDIO 30 s · Dra\. Lua/);
  // Sem op.enviarTelegram num envio de teste, nada sai pela rede.
  const ws2 = preparar();
  ws2.alterarConfig((c) => { c.folha = { ligada: false }; c.avisos = { ...(c.avisos || {}), canais: { windows: false, email: false, telegram: true } }; });
  await verificarAvisos(ws2, { agora: Date.parse('2026-12-15T11:31:00Z'), enviar: async () => ({ ok: [], erros: [] }) });
});

test('telefone do Google: normalizado, vira o botão de ligar na folha e no Telegram', () => {
  assert.equal(normalizarTelefone('(31) 3222-1234'), ['55', '3132221234'].join(''));
  assert.equal(normalizarTelefone('+55 31 3222-1234'), ['55', '3132221234'].join(''));
  assert.equal(normalizarTelefone('3222'), '');
  const ws = preparar();
  const l = ws.leads.todos().find((x) => /Paulo/.test(x.contatoNome || ''));
  assert.throws(() => salvarRoteiro(ws, l.id, { telefone: '1234' }), /DDD/);
  salvarRoteiro(ws, l.id, { telefone: '(31) 3222-1234' });
  const fixo = ['55', '3132221234'].join('');
  assert.deepEqual(numeroParaLigar(ws.leads.obter(l.id)), { numero: fixo, google: true });
  const h = montarFolha(ws, Date.parse('2026-12-15T13:00:00Z'));
  assert.match(h, new RegExp(`href="tel:\\+${fixo}">Ligar \\(Google\\)`));
  const tg = mensagensPorLead(ws, Date.parse('2026-12-15T13:00:00Z'));
  assert.match(tg[1], new RegExp(`Telefone do Google: \\+${fixo}\\nLigar: tel:\\+${fixo}`));
  assert.match(tg[1], new RegExp(`https://wa\\.me/${NUM}`));
});

test('aviso da manhã: a lista do dia pelo nome vem primeiro', () => {
  const ws = preparar();
  const t = textoManha(montarPulso(ws, AGORA));
  assert.match(t.corpo, /^LIGAR HOJE \(1\): Dr\. Paulo/);
  assert.match(t.corpo, /ÁUDIO HOJE \(1\): Dra\. Lua/);
  assert.match(t.corpo, /folha-do-dia\.html/);
});
