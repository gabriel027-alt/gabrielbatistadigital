import test from 'node:test';
import assert from 'node:assert/strict';
import { etapaDe, montarFunil, proximaAcao, DIA } from '../funil/funil.js';
import { aprovar } from '../regras/checklist.js';
import { marcarEnviado, registrarResultado } from '../regras/operacoes.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura, desligarEnsaio, AGORA, entrar } from './ajuda.js';

test('funil: cada estado do lead cai na etapa certa', () => {
  const agora = AGORA;
  const enviado = (dias) => new Date(agora - dias * DIA).toISOString();
  assert.equal(etapaDe({ estado: 'analisado' }, agora), 'analisado');
  assert.equal(etapaDe({ estado: 'conferir' }, agora), 'conferir');
  assert.equal(etapaDe({ estado: 'rascunho' }, agora), 'analisado');
  assert.equal(etapaDe({ estado: 'aprovado' }, agora), 'aprovado');
  assert.equal(etapaDe({ estado: 'enviado', enviadoEm: enviado(2) }, agora), 'enviado');
  assert.equal(etapaDe({ estado: 'enviado', enviadoEm: enviado(7) }, agora), 'lembrete');
  assert.equal(etapaDe({ estado: 'yes', resultado: { tipo: 'yes' } }, agora), 'respondeu');
  assert.equal(etapaDe({ estado: 'respondeu', resultado: { tipo: 'outra' } }, agora), 'respondeu');
  assert.equal(etapaDe({ estado: 'respondeu', resultado: { tipo: 'devolvido' } }, agora), 'encerrado');
  assert.equal(etapaDe({ estado: 'recusou', resultado: { tipo: 'no' } }, agora), 'encerrado');
  assert.equal(etapaDe({ estado: 'descartado' }, agora), null, 'descartados ficam fora do funil');
  assert.equal(etapaDe({ estado: 'analisando' }, agora), null);
});

test('funil: o cartão nunca oferece "Aprovar" quando a lista de verificação bloquearia', () => {
  const ws = criarWsTeste();
  // Sem endereço e sem conferência: bloqueado.
  const a = criarRascunhoPronto(ws, 0, { conferidas: false });
  let p = proximaAcao(ws, ws.leads.obter(a.lead.id), 'analisado', AGORA);
  assert.equal(p.acao, null);
  assert.ok(['conferir captura', 'preencher endereço em Configurações'].includes(p.texto), p.texto);
  configurarAssinatura(ws);
  p = proximaAcao(ws, ws.leads.obter(a.lead.id), 'analisado', AGORA);
  assert.equal(p.acao, null);
  assert.equal(p.texto, 'conferir captura');
  // Tudo conferido: oferece aprovar.
  for (const prova of ws.provas.filtrar((x) => x.leadId === a.lead.id)) ws.provas.atualizar(prova.id, { conferida: true });
  p = proximaAcao(ws, ws.leads.obter(a.lead.id), 'analisado', AGORA);
  assert.deepEqual(p.acao, { tipo: 'aprovar', rascunhoId: a.rascunhoId });
  // Pausado: some de novo.
  const c = ws.config(); c.regras.pausado = true; ws.salvarConfig(c);
  assert.equal(proximaAcao(ws, ws.leads.obter(a.lead.id), 'analisado', AGORA).acao, null);
});

test('funil: colunas, dias na etapa, conversão e filtros', () => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const a = criarRascunhoPronto(ws, 0, { email: 'a@a.test' });
  const b = criarRascunhoPronto(ws, 1, { email: 'b@b.test' });
  const c = criarRascunhoPronto(ws, 2, { email: 'c@c.test' });
  ws.leads.atualizar(c.lead.id, { cidade: 'Charlotte' });
  const { item: ib } = aprovar(ws, b.rascunhoId);
  const { item: ic } = aprovar(ws, c.rascunhoId);
  marcarEnviado(ws, ic.id);
  ws.avancar(8 * DIA);
  let f = montarFunil(ws);
  assert.deepEqual(['analisado', 'aprovado', 'enviado', 'lembrete'].map((e) => f.colunas[e].length), [1, 1, 0, 1]);
  assert.equal(f.colunas.lembrete[0].dias, 1, 'conta desde que o lembrete ficou devido');
  assert.equal(f.colunas.aprovado[0].proxima.ancora, 'enviar');
  registrarResultado(ws, c.lead.id, 'yes');
  f = montarFunil(ws);
  assert.equal(f.colunas.respondeu.length, 1);
  assert.deepEqual(f.conversao, { enviados: 1, responderam: 1, sim: 1 });
  assert.equal(montarFunil(ws, { cidade: 'Charlotte' }).colunas.analisado.length, 0);
  assert.equal(montarFunil(ws, { cidade: 'Raleigh' }).colunas.respondeu.length, 0);
  const so = montarFunil(ws, { precisa: true });
  assert.ok(Object.values(so.colunas).flat().every((x) => x.proxima.precisaDeMim));
  assert.ok(ib);
});

test('funil: indicador de rolagem só aparece quando o quadro transborda', async (t) => {
  const { abrirNavegador } = await import('../analise/analisar.js');
  const ws = criarWsTeste({ relogio: Date.now });
  criarRascunhoPronto(ws, 0, { email: 'a@a.test' });
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  const nav = await abrirNavegador();
  t.after(async () => { await nav.close(); await app.parar(); });
  const abrir = async (opcoes) => {
    const ctx = await nav.newContext(opcoes);
    const p = await ctx.newPage();
    await p.goto(`${url}pin/criar`);
    if (await p.locator('#pin2').count()) { await p.fill('#pin', '482913'); await p.fill('#pin2', '482913'); } else { await p.goto(`${url}entrar`); await p.fill('#pin', '482913'); }
    await p.click('button[type=submit]');
    await p.waitForURL(url);
    await p.goto(`${url}funil`);
    return { ctx, p };
  };
  const estado = (p) => p.evaluate(() => {
    const e = document.querySelector('[data-quadro]');
    return { transborda: e.dataset.transborda, oculto: e.querySelector('[data-quadro-controles]').hidden, esquerda: e.classList.contains('tem-esquerda'), direita: e.classList.contains('tem-direita'), status: e.querySelector('[data-quadro-status]').textContent };
  });

  const pc = await abrir({ viewport: { width: 1440, height: 900 } });
  let s = await estado(pc.p);
  assert.equal(s.transborda, 'sim');
  assert.equal(s.oculto, false);
  assert.deepEqual([s.esquerda, s.direita], [false, true]);
  const [, visiveis, total] = s.status.match(/^(\d+) de (\d+) colunas visíveis/) || [];
  assert.equal(Number(total), 10); // "Conferir à mão" (Instagram) + 9
  assert.ok(Number(visiveis) >= 5, `cabem ${visiveis} colunas a 1440 px`);
  await pc.p.getByRole('button', { name: 'Ver mais colunas à direita' }).click();
  await pc.p.waitForFunction(() => document.querySelector('.quadro').scrollLeft > 0);
  await pc.p.waitForTimeout(400);
  s = await estado(pc.p);
  assert.equal(s.esquerda, true);
  assert.match(s.status, /\(2 a /);
  await pc.ctx.close();

  const cel = await abrir({ viewport: { width: 375, height: 812 }, isMobile: true });
  s = await estado(cel.p);
  assert.equal(s.transborda, 'nao');
  assert.equal(s.oculto, true, 'no celular as colunas são seções; sem indicador');
  assert.deepEqual([s.esquerda, s.direita], [false, false]);
  await cel.ctx.close();
});

test('funil: tela abre, sem arrastar; aprovar pelo cartão passa pela mesma conferência e volta ao funil', async (t) => {
  const ws = criarWsTeste();
  configurarAssinatura(ws);
  desligarEnsaio(ws);
  const a = criarRascunhoPronto(ws, 0, { email: 'a@a.test' });
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  const htmlFunil = await (await cli.pedir('/funil')).text();
  assert.match(htmlFunil, /<h1>Funil<\/h1>/);
  assert.doesNotMatch(htmlFunil, /draggable/);
  assert.match(htmlFunil, new RegExp(`/rascunho/${a.rascunhoId}/aprovar`));
  for (const nome of ['Proposta', 'Fechado', 'Cliente']) assert.match(htmlFunil, new RegExp(`${nome}</span> <span class="selo neutro" data-icone="·">em breve`));
  const r = await cli.pedir(`/rascunho/${a.rascunhoId}/aprovar`, { metodo: 'POST', corpo: { _csrf: cli.csrf, voltar: '/funil' } });
  assert.equal(r.headers.get('location'), '/funil');
  assert.equal(ws.leads.obter(a.lead.id).estado, 'aprovado');
  // Rascunho bloqueado não aprova nem pelo endereço direto.
  const b = criarRascunhoPronto(ws, 1, { email: 'b@b.test', conferidas: false });
  await cli.pedir(`/rascunho/${b.rascunhoId}/aprovar`, { metodo: 'POST', corpo: { _csrf: cli.csrf, voltar: '/funil' } });
  assert.equal(ws.leads.obter(b.lead.id).estado, 'rascunho');
  assert.doesNotMatch(await (await cli.pedir('/funil')).text(), new RegExp(`/rascunho/${b.rascunhoId}/aprovar`));
});
