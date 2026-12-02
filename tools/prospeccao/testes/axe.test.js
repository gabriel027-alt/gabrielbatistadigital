import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { criarServidor } from '../interface/servidor.js';
import { abrirNavegador } from '../analise/analisar.js';
import { criarWsTeste, criarRascunhoPronto, configurarAssinatura, desligarEnsaio } from './ajuda.js';
import { aprovar } from '../regras/checklist.js';
import { marcarEnviado } from '../regras/operacoes.js';

const axeFonte = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Contraste AA (WCAG 2.1 A/AA) medido pelo axe nas telas principais, nos dois temas. */
test('axe: telas principais sem violação AA, tema claro e escuro', async (t) => {
  const ws = criarWsTeste({ relogio: Date.now });
  configurarAssinatura(ws);
  const a = criarRascunhoPronto(ws, 0);
  const b = criarRascunhoPronto(ws, 1, { email: 'b@b.test' });
  const c = criarRascunhoPronto(ws, 2, { email: 'c@c.test' });
  desligarEnsaio(ws);
  const { item } = aprovar(ws, b.rascunhoId);
  const { item: itemC } = aprovar(ws, c.rascunhoId);
  marcarEnviado(ws, itemC.id);
  const c2 = ws.config(); c2.regras.ensaio = true; ws.salvarConfig(c2);
  ws.buscas.inserir({ nicho: 'house cleaning', cidade: 'Raleigh', regiao: 'NC', pais: 'US', idioma: 'en', fontes: ['duckduckgo'], encontrados: 5, leadIds: [a.lead.id], descartados: [{ titulo: 'The Maids', dominio: 'themaids.test', fonte: 'duckduckgo', motivo: 'franquia (the maids)' }], erros: [] });

  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  const navegador = await abrirNavegador();
  t.after(async () => { await navegador.close(); await app.parar(); });

  const telas = ['/', '/funil', '/funil?precisa=1', '/buscar', `/lead/${a.lead.id}`, `/lead/${a.lead.id}?editar=1`, `/lead/${b.lead.id}`, `/lead/${c.lead.id}`, '/numeros', '/registro', '/configuracoes', '/conversas'];
  for (const tema of ['claro', 'escuro']) {
    const ctx = await navegador.newContext({ colorScheme: tema === 'escuro' ? 'dark' : 'light', viewport: { width: 1280, height: 900 }, bypassCSP: true });
    await ctx.addCookies([{ name: 'tema', value: tema, url }]);
    const pagina = await ctx.newPage();
    await pagina.goto(`${url}pin/criar`);
    if (await pagina.locator('#pin2').count()) {
      await pagina.fill('#pin', '482913');
      await pagina.fill('#pin2', '482913');
    } else {
      await pagina.goto(`${url}entrar`);
      await pagina.fill('#pin', '482913');
    }
    // Página de entrar também passa pelo axe.
    await pagina.addScriptTag({ content: axeFonte });
    const entrada = await pagina.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    assert.deepEqual(entrada.violations.map((v) => v.id), [], `entrar (${tema})`);
    await pagina.click('button[type=submit]');
    await pagina.waitForURL(`${url}`);

    for (const tela of telas) {
      await t.test(`${tela} · ${tema}`, async () => {
        await pagina.goto(`${url}${tela.slice(1)}`);
        const temaAplicado = await pagina.evaluate(() => document.documentElement.getAttribute('data-theme'));
        assert.equal(temaAplicado, tema);
        await pagina.addScriptTag({ content: axeFonte });
        const r = await pagina.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
        const resumo = r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')} ${v.nodes[0]?.failureSummary?.split('\n')[1] || ''}`);
        assert.deepEqual(resumo, []);
      });
    }
    if (tema === 'claro') {
      await t.test('celular 375x812: nenhuma tela rola para o lado', async () => {
        const cel = await navegador.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
        await cel.addCookies(await ctx.cookies());
        const p = await cel.newPage();
        // Endereço longo sem espaço (link de agendamento) não pode alargar a página.
        ws.provas.inserir({ leadId: a.lead.id, codigo: 'cta-outra-pagina', tipo: 'medicao', rotulo: 'Pedido em outra página', valor: { href: `https://agenda.example.test/${'x'.repeat(80)}` }, conferida: false });
        for (const tela of telas) {
          await p.goto(`${url}${tela.slice(1)}`);
          const larg = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
          assert.deepEqual(larg, [375, 375], tela);
        }
        await cel.close();
      });
      await t.test('menu fica em uma linha a 800 px (sem quebrar em três)', async () => {
        await pagina.setViewportSize({ width: 800, height: 900 });
        await pagina.goto(url);
        const alturas = await pagina.evaluate(() => ({ nav: document.querySelector('.nav').getBoundingClientRect().height, link: document.querySelector('.nav a').getBoundingClientRect().height }));
        assert.ok(alturas.nav <= alturas.link + 12, JSON.stringify(alturas));
        await pagina.setViewportSize({ width: 1280, height: 900 });
      });
    }
    await ctx.close();
  }
  assert.ok(item);
});
