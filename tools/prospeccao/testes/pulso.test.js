import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { montarPulso } from '../pulso/pulso.js';
import { verificarAvisos } from '../pulso/avisos.js';
import { textoManha } from '../pulso/texto.js';
import { enviarEmail, enviarTelegram, descobrirConversaTelegram, xmlNotificacao, enviarPorCanais } from '../pulso/canais.js';
import { calcularMetricas } from '../metricas/metricas.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, criarRascunhoPronto, entrar, AGORA } from './ajuda.js';

const DIA = 86400000;
const H = 3600000;

function semear(ws) {
  criarRascunhoPronto(ws, 0);
  ws.leads.inserir({ empresa: 'Perfil A', estado: 'conferir', cidade: 'Belo Horizonte', canal: 'whatsapp', instagram: { usuario: 'perfil.a' } });
  const velho = ws.leads.inserir({ empresa: 'Clínica Lembrete', estado: 'enviado', enviadoEm: new Date(AGORA - 8 * DIA).toISOString(), canal: 'email' });
  const resp = ws.leads.inserir({ empresa: 'Clínica Respondeu', estado: 'yes', enviadoEm: new Date(AGORA - 2 * DIA).toISOString(), resultado: { tipo: 'yes', data: new Date(AGORA - 3 * H).toISOString() } });
  return { velho, resp };
}

test('pulso: metas do dia, alertas por prioridade de dor e envios importados nos Números', () => {
  const ws = criarWsTeste();
  const { velho, resp } = semear(ws);
  ws.registro.anotar({ acao: 'instagram-conferido', alvo: 'lead_x' });
  const p = montarPulso(ws);
  const meta = (id) => p.metas.find((m) => m.id === id);
  assert.equal(meta('conferir').feito, 1);
  assert.equal(meta('conferir').meta, 2, 'meta nunca passa do que existe para conferir');
  assert.equal(meta('envios').meta, 0, 'sem o Brasil liberado no WhatsApp, não há meta de envio');
  assert.equal(meta('aprovar').ok, false);
  const chaves = p.alertas.map((a) => a.chave);
  assert.ok(chaves.includes(`lembrete:${velho.id}`));
  assert.ok(chaves.some((c) => c.startsWith(`resposta:${resp.id}`)));
  assert.equal(p.alertas[0].prioridade, 1, 'urgente primeiro');
  assert.ok(p.alertas.some((a) => a.prioridade === 2 && /para aprovar/.test(a.titulo)));
  assert.match(textoManha(p).corpo, /AGORA[\s\S]*Clínica Respondeu respondeu que quer[\s\S]*HOJE/);
  // Envio de antes da fila (importado à mão) conta nos Números.
  assert.equal(calcularMetricas(ws).total.envios, 2);
});

test('avisos: manhã uma vez, urgência nova uma vez, fim do dia, silêncio e canais desligados', async () => {
  const ws = criarWsTeste();
  semear(ws);
  const saidas = [];
  const enviar = async (msg, op) => { saidas.push({ msg, canais: op.canais }); return { ok: ['windows'], erros: [] }; };
  // Terça 10:00 em Brasília: sai o resumo da manhã (com as urgências dentro).
  let r = await verificarAvisos(ws, { enviar });
  assert.deepEqual(r.map((x) => x.tipo), ['manha']);
  assert.equal((await verificarAvisos(ws, { enviar })).length, 0, 'não repete');
  // Alguém respondeu depois: urgência nova sai na hora, uma vez.
  const novo = ws.leads.inserir({ empresa: 'Clínica Nova', estado: 'respondeu', resultado: { tipo: 'outra', data: new Date(AGORA).toISOString() } });
  r = await verificarAvisos(ws, { enviar });
  assert.deepEqual(r.map((x) => x.tipo), ['urgente']);
  assert.match(saidas.at(-1).msg.titulo, /Clínica Nova respondeu/);
  assert.equal((await verificarAvisos(ws, { enviar })).length, 0);
  // 18:05: fim do dia.
  r = await verificarAvisos(ws, { enviar, agora: AGORA + 8 * H + 5 * 60000 });
  assert.deepEqual(r.map((x) => x.tipo), ['fim']);
  assert.match(r[0].titulo, /Fim do dia: \d de \d metas batidas/);
  // 22:00 é horário de silêncio: nada sai, nem urgência nova.
  ws.leads.atualizar(novo.id, { resultado: { tipo: 'yes', data: new Date(AGORA + 11 * H).toISOString() } });
  assert.equal((await verificarAvisos(ws, { enviar, agora: AGORA + 12 * H })).length, 0);
  assert.ok(ws.registro.ler().some((l) => l.acao === 'aviso-enviado'));
  // Sem canal ligado, nada sai.
  ws.alterarConfig((c) => { c.avisos = { canais: { windows: false, email: false, telegram: false } }; });
  assert.equal((await verificarAvisos(ws, { enviar, forcar: 'teste' })).length, 0);
});

test('canais: e-mail pelo SMTP (senha de app), Telegram, notificação do Windows e falha de um canal não derruba os outros', async (t) => {
  // Servidor SMTP falso (sem TLS) que registra a conversa.
  const conversa = [];
  const srv = net.createServer((s) => {
    s.setEncoding('utf8');
    s.on('error', () => {});
    s.write('220 ok\r\n');
    let dados = false;
    s.on('data', (d) => {
      conversa.push(d);
      if (dados) { if (d.endsWith('\r\n.\r\n')) { dados = false; s.write('250 aceito\r\n'); } return; }
      if (d.startsWith('EHLO')) s.write('250-oi\r\n250 AUTH LOGIN\r\n');
      else if (d.startsWith('AUTH')) s.write('334 VXNlcm5hbWU6\r\n');
      else if (conversa.length === 3) s.write('334 UGFzc3dvcmQ6\r\n');
      else if (conversa.length === 4) s.write(Buffer.from(d.trim(), 'base64').toString() === 'abcdefghijklmnop' ? '235 ok\r\n' : '535 recusado\r\n');
      else if (d.startsWith('MAIL') || d.startsWith('RCPT')) s.write('250 ok\r\n');
      else if (d.startsWith('DATA')) { dados = true; s.write('354 manda\r\n'); }
      else if (d.startsWith('QUIT')) s.end('221 tchau\r\n');
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const conectar = () => net.connect(srv.address().port, '127.0.0.1');
  await enviarEmail({ usuario: 'eu@exemplo.test', senha: 'abcd efgh ijkl mnop', para: 'eu@exemplo.test', titulo: 'Bom dia', corpo: 'Metas: 1/3 ✓' }, { conectar });
  const corpo = conversa.find((c) => c.includes('Subject:'));
  assert.match(corpo, /Subject: =\?UTF-8\?B\?/);
  assert.match(Buffer.from(corpo.split('\r\n\r\n')[1].replace(/\r\n\.?/g, ''), 'base64').toString(), /Metas: 1\/3 ✓/);
  await assert.rejects(enviarEmail({ usuario: 'eu@exemplo.test', senha: 'errada', para: 'eu@exemplo.test', titulo: 'x', corpo: 'y' }, { conectar: () => { conversa.length = 0; return conectar(); } }), /senha de app/);

  const pedidos = [];
  const buscar = async (url, op) => { pedidos.push({ url, op }); return { status: 200, json: async () => (url.endsWith('getUpdates') ? { ok: true, result: [{ message: { chat: { id: 42, first_name: 'Gabriel' } } }] } : { ok: true }) }; };
  await enviarTelegram({ token: '123:abc', chatId: '42', texto: 'oi' }, { buscar });
  assert.equal(JSON.parse(pedidos[0].op.body).chat_id, '42');
  assert.deepEqual(await descobrirConversaTelegram('123:abc', { buscar }), { chatId: '42', nome: 'Gabriel' });

  assert.match(xmlNotificacao({ titulo: 'A & B <c>', curto: '"x"', link: 'http://127.0.0.1:4317/pulso' }), /A &amp; B &lt;c&gt;.*&quot;x&quot;/);
  const r = await enviarPorCanais({ titulo: 't', curto: 'c', corpo: 'b' }, { canais: { windows: true, email: true, telegram: false }, privado: {}, fns: { windows: async () => {} } });
  assert.deepEqual(r.ok, ['windows']);
  assert.match(r.erros[0].erro, /falta o endereço ou a senha de app/);
});

test('tela Pulso: mostra metas e prioridades, salva canais sem exibir segredos, testa e conecta o Telegram', async (t) => {
  const ws = criarWsTeste();
  semear(ws);
  const chamadas = [];
  const app = criarServidor({ ws, porta: 0, avisosFn: async (_ws, op) => { chamadas.push(op.forcar); return [{ ok: ['windows'], erros: [] }]; }, telegramFn: async () => ({ chatId: '99', nome: 'Gabriel' }) });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  const pagina = await (await cli.pedir('/pulso')).text();
  assert.match(pagina, /Metas de hoje/);
  assert.match(pagina, /Agora/);
  assert.match(pagina, /Clínica Lembrete/);
  const segredo = ['senha', 'de', 'app', 'xyz'].join('');
  const r = await cli.pedir('/pulso/config', { metodo: 'POST', corpo: new URLSearchParams([['_csrf', cli.csrf], ['canais', 'windows'], ['canais', 'telegram'], ['manha', '07:45'], ['fimDoDia', '18:30'], ['diasUteis', '1'], ['urgencias', '1'], ['enviosWhatsapp', '5'], ['perfisConferidos', '8'], ['aprovacaoZerada', '1'], ['avisoEmail', 'eu@exemplo.test'], ['avisoSenhaApp', segredo], ['telegramToken', `123456789:${'A'.repeat(30)}`]]) });
  assert.equal(r.status, 303);
  const c = ws.config();
  assert.deepEqual(c.avisos.canais, { windows: true, email: false, telegram: true });
  assert.equal(c.avisos.manha, '07:45');
  assert.equal(c.metas.enviosWhatsapp, 5);
  assert.equal(ws.privado().avisoSenhaApp, segredo);
  const depois = await (await cli.pedir('/pulso')).text();
  assert.ok(!depois.includes(segredo), 'a senha de app nunca volta para a tela');
  assert.match(depois, /guardada \(deixe vazio para manter\)/);
  await cli.pedir('/pulso/telegram', { metodo: 'POST', corpo: { _csrf: cli.csrf } });
  assert.equal(ws.privado().telegramChatId, '99');
  const teste = await cli.pedir('/pulso/enviar', { metodo: 'POST', corpo: { _csrf: cli.csrf, tipo: 'teste' } });
  assert.match(decodeURIComponent(teste.headers.get('location')), /Enviado por: windows/);
  assert.deepEqual(chamadas, ['teste']);
  const ruim = await cli.pedir('/pulso/config', { metodo: 'POST', corpo: { _csrf: cli.csrf, telegramToken: 'nao-e-token' } });
  assert.match(decodeURIComponent(ruim.headers.get('location')), /erro=.*formato/);
});
