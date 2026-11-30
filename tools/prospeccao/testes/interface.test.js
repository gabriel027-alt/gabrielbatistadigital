import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura } from './ajuda.js';

/** Cliente mínimo que guarda o cookie de sessão. */
export async function entrar(url, pin = '482913') {
  let cookie = '';
  const pedir = async (caminho, { metodo = 'GET', corpo = null, cabecalhos = {} } = {}) => {
    const r = await fetch(new URL(caminho, url), {
      method: metodo, redirect: 'manual',
      headers: { ...(cookie ? { Cookie: cookie } : {}), ...(corpo ? { 'Content-Type': 'application/x-www-form-urlencoded', Origin: url.replace(/\/$/, '') } : {}), ...cabecalhos },
      body: corpo ? new URLSearchParams(corpo).toString() : undefined,
    });
    const set = r.headers.get('set-cookie');
    if (set && set.startsWith('sessao=')) cookie = set.split(';')[0];
    return r;
  };
  await pedir('/pin/criar', { metodo: 'POST', corpo: { pin, pin2: pin } });
  if (!cookie) await pedir('/entrar', { metodo: 'POST', corpo: { pin } });
  const html = await (await pedir('/')).text();
  const csrf = html.match(/name="_csrf" value="([a-f0-9]+)"/)?.[1];
  return { pedir, csrf, cookie: () => cookie };
}

test('servidor escuta só em 127.0.0.1 e exige PIN', async (t) => {
  const ws = criarWsTeste();
  const app = criarServidor({ ws, porta: 0 });
  const { endereco, url } = await app.iniciar();
  t.after(() => app.parar());
  assert.equal(endereco, '127.0.0.1');

  const semSessao = await fetch(url, { redirect: 'manual' });
  assert.equal(semSessao.status, 303);
  assert.equal(semSessao.headers.get('location'), '/pin/criar');
  assert.match(semSessao.headers.get('content-security-policy'), /frame-ancestors 'none'/);

  // Proteção contra DNS rebinding: Host diferente de 127.0.0.1/localhost é recusado.
  const status = await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: new URL(url).port, path: '/', headers: { Host: 'evil.test' } }, (r) => { r.resume(); resolve(r.statusCode); });
  });
  assert.equal(status, 421);

  const c = await entrar(url);
  assert.ok(c.csrf, 'sessão aberta com token');
  for (const rota of ['/', '/buscar', '/numeros', '/registro', '/configuracoes', '/conversas', '/respostas']) {
    const r = await c.pedir(rota);
    assert.equal(r.status, 200, rota);
  }

  // POST sem token ou de outra origem é recusado.
  assert.equal((await c.pedir('/pausar', { metodo: 'POST', corpo: { _csrf: 'x' } })).status, 403);
  assert.equal((await c.pedir('/pausar', { metodo: 'POST', corpo: { _csrf: c.csrf }, cabecalhos: { Origin: 'http://evil.test' } })).status, 403);
  assert.equal(ws.config().regras.pausado, false);
  assert.equal((await c.pedir('/pausar', { metodo: 'POST', corpo: { _csrf: c.csrf } })).status, 303);
  assert.equal(ws.config().regras.pausado, true);

  // PIN errado não entra.
  const errado = await fetch(new URL('/entrar', url), { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'pin=111111' });
  assert.equal(errado.status, 401);
});

test('Aprovar fica desligado na tela até a lista fechar, e o servidor confere de novo', async (t) => {
  const ws = criarWsTeste();
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const c = await entrar(url);
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 2);
  let html = await (await c.pedir(`/lead/${lead.id}`)).text();
  assert.match(html, /data-atalho="a" disabled/);
  assert.match(html, /class="frase com-prova"/);
  assert.equal((await c.pedir(`/rascunho/${rascunhoId}/aprovar`, { metodo: 'POST', corpo: { _csrf: c.csrf } })).status, 303);
  assert.equal(ws.registro.ler().at(-1).acao, 'aprovacao-recusada');
  configurarAssinatura(ws);
  html = await (await c.pedir(`/lead/${lead.id}`)).text();
  assert.doesNotMatch(html, /data-atalho="a" disabled/);
  // Frase sem prova aparece riscada.
  ws.rascunhos.atualizar(rascunhoId, (r) => ({ ...r, frases: r.frases.map((f) => ({ ...f, provaIds: [] })) }));
  html = await (await c.pedir(`/lead/${lead.id}`)).text();
  assert.match(html, /class="frase sem-prova"/);
});
