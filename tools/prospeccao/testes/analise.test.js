import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { interpretar } from '../analise/achados.js';
import { analisarSite, abrirNavegador } from '../analise/analisar.js';
import { executarBusca } from '../busca/buscar.js';
import { SITES } from './fixtures/sites.js';
import { criarWsTeste, pastaTemporaria } from './ajuda.js';

const base = {
  viewportMeta: 'width=device-width, initial-scale=1', larguraTela: 375, alturaTela: 812, larguraPagina: 375, alturaPagina: 3000,
  ctas: [{ texto: 'Get a quote', topo: 100, outraPagina: false }], formularioNaPagina: true, telefones: [{ texto: '919', topo: 80 }],
  telefoneNoTexto: '919-555-0100', navLinks: [{ texto: 'Home', direita: 60 }], emails: ['a@b.test'], anos: [], copyright: 2026, caracteres: 3000, fonteBase: 16,
};
const codigos = (r) => r.achados.map((a) => a.codigo);

test('análise (regras): site bom é descartado por honestidade', () => {
  const r = interpretar({ celular: base }, 2026);
  assert.deepEqual(codigos(r), []);
  assert.equal(r.veredito.abordar, false);
  assert.match(r.veredito.motivo, /site bom/);
});

test('análise (regras): sem viewport, largura, menu, dobra, outra página, telefone', () => {
  assert.ok(codigos(interpretar({ celular: { ...base, viewportMeta: null, larguraTela: 980 } })).includes('sem-viewport'));
  const largo = interpretar({ celular: { ...base, larguraPagina: 768, navLinks: [{ texto: 'Home', direita: 60 }, { texto: 'Revie…', direita: 500 }] } });
  assert.ok(codigos(largo).includes('overflow-horizontal') && codigos(largo).includes('menu-cortado'));
  assert.ok(codigos(interpretar({ celular: { ...base, ctas: [{ texto: 'Free Quote', topo: 1680 }] } })).includes('cta-abaixo-da-dobra'));
  // Botão na primeira tela que leva à página de agendamento não é problema.
  assert.ok(!codigos(interpretar({ celular: { ...base, formularioNaPagina: false, ctas: [{ texto: 'Quote', topo: 100, outraPagina: true }] } })).includes('cta-outra-pagina'));
  assert.ok(codigos(interpretar({ celular: { ...base, formularioNaPagina: false, ctas: [{ texto: 'Quote', topo: 1500, outraPagina: true }] } })).includes('cta-outra-pagina'));
  // Formulário na primeira tela conta como pedido disponível.
  assert.ok(!codigos(interpretar({ celular: { ...base, ctas: [{ texto: 'Book', topo: 2200 }], campos: [{ topo: 700, rotulo: 'Full name' }] } })).includes('cta-abaixo-da-dobra'));
  // Viewport de largura fixa que não reduz a página (width=320 num aparelho de 375) não é problema.
  assert.deepEqual(codigos(interpretar({ celular: { ...base, viewportMeta: 'width=320, user-scalable=yes', tipoViewport: 'largura-fixa', larguraTela: 320, larguraPagina: 320, escala: 1.17 } })), []);
  // "Não existe botão" no celular, mas existe no PC: vira medição incerta (não abordar com isso).
  const semNada = { ...base, ctas: [], campos: [], formularioNaPagina: false };
  assert.deepEqual(codigos(interpretar({ celular: semNada, pc: { ctas: [{ texto: 'Book', topo: 300 }] } })).filter((c) => /cta/.test(c)), []);
  assert.ok(codigos(interpretar({ celular: semNada, pc: { ctas: [{ texto: 'Book', topo: 300 }] } })).includes('medicao-incerta'));
  assert.ok(codigos(interpretar({ celular: semNada, pc: { ctas: [], campos: [] } })).includes('sem-cta'));
  // Menu escondido fora da tela (off-canvas) não é "menu cortado"; item atravessando a borda é.
  const offCanvas = codigos(interpretar({ celular: { ...base, navLinks: [{ texto: 'Home', esquerda: 400, direita: 700 }, { texto: 'About', esquerda: 400, direita: 700 }] } }));
  assert.ok(!offCanvas.includes('menu-cortado'));
  assert.ok(codigos(interpretar({ celular: { ...base, navLinks: [{ texto: 'Revie…', esquerda: 340, direita: 420 }] } })).includes('menu-cortado'));
  // Sobra de poucos pixels: registrada, mas não é motivo de contato.
  const leve = interpretar({ celular: { ...base, larguraPagina: 382 } });
  assert.deepEqual(codigos(leve), ['overflow-leve']);
  assert.equal(leve.veredito.abordar, false);
  // Janela sobreposta é achado próprio, não "falta de botão".
  assert.ok(codigos(interpretar({ celular: { ...base, sobreposicoes: [{ fracao: 40, texto: 'Hi! Welcome', chat: false }] } })).includes('sobreposicao'));
  assert.ok(codigos(interpretar({ celular: { ...base, telefones: [] } })).includes('sem-telefone-clicavel'));
});

test('análise (regras): sem e-mail, franquia, site fora do ar e página vazia ficam de fora', () => {
  const problema = { ...base, viewportMeta: null, larguraTela: 980 };
  assert.match(interpretar({ celular: { ...problema, emails: [] } }).veredito.motivo, /sem e-mail/);
  assert.match(interpretar({ celular: { ...problema, franquia: 'independently owned and operated' } }).veredito.motivo, /franquia/);
  assert.match(interpretar({ celular: { erro: 'HTTP 500' } }).veredito.motivo, /não abriu/);
  assert.match(interpretar({ celular: { ...problema, caracteres: 50 } }).veredito.motivo, /vazia/);
  assert.equal(interpretar({ celular: problema }).veredito.abordar, true);
});

test('análise (regras): anos no mercado a partir do texto', () => {
  const r = interpretar({ celular: { ...base, anos: [{ trecho: 'since 1984', ano: 1984 }] } }, 2026);
  assert.equal(r.sinais.anosNoMercado, 42);
});

/* ---------- Integração com Playwright (Chrome instalado), sites locais ---------- */
let servidor;
let raiz;
let navegador;

test('análise no navegador (PC e 375x812), com capturas como prova', async (t) => {
  servidor = http.createServer((req, res) => {
    const corpo = SITES[req.url.split('?')[0]];
    res.writeHead(corpo ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(corpo || 'não encontrado');
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  raiz = `http://127.0.0.1:${servidor.address().port}`;
  navegador = await abrirNavegador();
  t.after(async () => { await navegador.close(); servidor.close(); });

  const pasta = pastaTemporaria('capturas');
  await t.test('sem viewport: achado, ano, e-mail e capturas', async () => {
    const r = await analisarSite(`${raiz}/sem-viewport`, { navegador, pastaCapturas: pasta, prefixo: 'velho' });
    const c = codigos(r);
    assert.ok(c.includes('sem-viewport'), c.join());
    assert.ok(c.includes('texto-pequeno'), c.join());
    assert.ok(c.includes('sem-telefone-clicavel'), c.join());
    assert.equal(r.sinais.anoFundacao, 1984);
    assert.deepEqual(r.medicoes.celular.emails, ['office@old-cleaning.test']);
    assert.equal(r.veredito.abordar, true);
    assert.ok(r.capturas.length >= 3);
    for (const cap of r.capturas) assert.ok(fs.statSync(`${pasta}/${cap.arquivo}`).size > 1000);
    assert.ok(r.medicoes.pc.larguraTela === 1366);
  });

  await t.test('largura, menu cortado e "contratando"', async () => {
    const r = await analisarSite(`${raiz}/largo`, { navegador });
    const c = codigos(r);
    assert.ok(c.includes('overflow-horizontal'), c.join());
    assert.ok(c.includes('menu-cortado'), c.join());
    assert.ok(r.sinais.contratando);
  });

  await t.test('site bom e site sem e-mail ficam de fora', async () => {
    assert.match((await analisarSite(`${raiz}/bom`, { navegador })).veredito.motivo, /site bom/);
    assert.match((await analisarSite(`${raiz}/sem-email`, { navegador })).veredito.motivo, /sem e-mail/);
    assert.match((await analisarSite(`${raiz}/franquia`, { navegador })).veredito.motivo, /franquia/);
    assert.match((await analisarSite(`${raiz}/nao-existe`, { navegador })).veredito.motivo, /não abriu/);
  });

  await t.test('busca completa com URLs coladas: leads, provas, nota e descartes com motivo', async () => {
    const ws = criarWsTeste();
    const urls = ['/sem-viewport', '/largo', '/bom', '/sem-email'].map((p) => `${raiz}${p}`).join('\n');
    // Mesmo host para os quatro: a busca deduplica por domínio, então usamos um por vez.
    const buscas = [];
    for (const u of urls.split('\n')) buscas.push(await executarBusca(ws, { nicho: 'house cleaning', cidade: 'Raleigh', regiao: 'NC', pais: 'US', fontes: [], urls: u }, { navegador }));
    const leads = ws.leads.todos();
    assert.equal(leads.length, 1, 'mesmo domínio não é analisado duas vezes');
    assert.match(buscas[1].descartados[0].motivo, /já analisado/);
    const lead = leads[0];
    assert.equal(lead.estado, 'analisado');
    assert.ok(lead.nota >= 30);
    assert.ok(lead.motivos.length >= 2);
    const provas = ws.provas.filtrar((p) => p.leadId === lead.id);
    assert.ok(provas.some((p) => p.codigo === 'captura-celular'));
    assert.ok(provas.some((p) => p.codigo === 'sem-viewport'));
    assert.ok(provas.some((p) => p.codigo === 'anos-no-mercado'));
  });
});
