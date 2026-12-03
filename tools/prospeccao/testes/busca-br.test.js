import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultasDe, situacaoDuckDuckGo, buscarDuckDuckGo, lerDiretorio, pareceLista } from '../busca/fontes.js';
import { executarBusca, diagnosticar } from '../busca/buscar.js';
import { criarWsTeste } from './ajuda.js';

const resultado = (url, titulo) => `<a rel="nofollow" class="result__a" href="${url}">${titulo}</a>`;

test('consultas do Brasil: nicho com cidade e estado, e a variação "em <cidade>"', () => {
  assert.deepEqual(consultasDe({ nicho: 'clínica de estética', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR' }), ['clínica de estética Belo Horizonte MG', 'clínica de estética em Belo Horizonte']);
  assert.deepEqual(consultasDe({ nicho: 'med spa', cidade: 'Austin', regiao: 'TX', pais: 'US' }), ['med spa Austin TX']);
});

test('DuckDuckGo: região br-pt e idioma pt-BR; página sem resultados vira bloqueio, nunca zero silencioso', async () => {
  let pedido;
  const ok = async (url, op) => { pedido = { url, idioma: op.headers['Accept-Language'] }; return { ok: true, text: async () => resultado('https://clinica.test', 'Clínica') }; };
  await buscarDuckDuckGo('clínica de estética Belo Horizonte MG', ok, { pais: 'BR' });
  assert.match(pedido.url, /kl=br-pt/);
  assert.match(pedido.idioma, /^pt-BR/);
  assert.equal(situacaoDuckDuckGo(resultado('https://a.test', 'A')), 'ok');
  assert.equal(situacaoDuckDuckGo('<div class="no-results">No results found</div>'), 'sem-resultado');
  assert.equal(situacaoDuckDuckGo('<html><body>Please try again</body></html>'), 'bloqueio');
  const bloqueado = async () => ({ ok: true, text: async () => '<html>desafio</html>' });
  await assert.rejects(buscarDuckDuckGo('x', bloqueado, { pais: 'BR' }), (e) => e.bloqueio === true);
});

test('diretório: os sites das clínicas listadas viram candidatos com a fonte; redes e outros diretórios ficam de fora', () => {
  assert.ok(pareceLista({ titulo: 'Clínicas', dominio: 'doctoralia.com.br' }));
  assert.ok(pareceLista({ titulo: '10 clínicas de estética em BH', dominio: 'blog.test' }));
  assert.ok(!pareceLista({ titulo: 'Clínica Bela', dominio: 'clinicabela.test' }));
  const html = [
    '<a href="https://www.clinicasesteticas.com.br/outra">interno</a>',
    '<a href="https://clinicabela.test/">Clínica Bela</a>',
    '<a href="https://clinicabela.test/contato">Contato</a>',
    '<a href="https://www.instagram.com/clinicabela">Instagram</a>',
    '<a href="https://www.doctoralia.com.br/x">Doctoralia</a>',
    '<a href="https://api.whatsapp.com/send?phone=5531999990000&text=oi">WhatsApp</a>', // segredos:permitir
  ].join('');
  const lista = lerDiretorio(html, 'https://www.clinicasesteticas.com.br/mg/belo-horizonte');
  assert.deepEqual(lista.map((c) => c.url), ['https://clinicabela.test/', 'https://wa.me/5531999990000']); // segredos:permitir
  assert.ok(lista.every((c) => c.fonte === 'diretório (clinicasesteticas.com.br)'));
});

test('diretório em dois níveis: a lista leva aos perfis, o perfil dá o site da clínica (ou o WhatsApp, sem site)', async () => {
  const { lerPerfis, lerPerfil, buscarDiretorio } = await import('../busca/fontes.js');
  const base = 'https://clinicasesteticas.com.br/mg/belo-horizonte/';
  const lista = '<a href="/procedimentos/">x</a><a href="/mg/belo-horizonte/santa-amelia/clinica-a/">A</a><a href="/mg/belo-horizonte/centro/clinica-b/">B</a><a href="/mg/belo-horizonte/centro/clinica-b/">B</a>';
  assert.deepEqual(lerPerfis(lista, base), ['https://clinicasesteticas.com.br/mg/belo-horizonte/santa-amelia/clinica-a/', 'https://clinicasesteticas.com.br/mg/belo-horizonte/centro/clinica-b/']);
  const perfilA = '<h1>Clínica A</h1><a href="https://waze.com/ul?x">Waze</a><a href="https://api.whatsapp.com/send?phone=5531900000001&text=oi">Zap</a><a href="https://clinica-a.test/">site</a>'; // segredos:permitir
  const perfilB = '<h1>Clínica B</h1><a href="https://api.whatsapp.com/send?phone=5531900000002">Zap</a>'; // segredos:permitir
  assert.deepEqual(lerPerfil(perfilA, 'https://clinicasesteticas.com.br/p/a').map((c) => [c.titulo, c.url]), [['Clínica A', 'https://clinica-a.test/']]);
  assert.equal(lerPerfil(perfilB, 'https://clinicasesteticas.com.br/p/b')[0].url, 'https://wa.me/5531900000002'); // segredos:permitir
  const paginas = { [base]: lista, 'https://clinicasesteticas.com.br/mg/belo-horizonte/santa-amelia/clinica-a/': perfilA, 'https://clinicasesteticas.com.br/mg/belo-horizonte/centro/clinica-b/': perfilB };
  const falso = async (url) => ({ ok: true, text: async () => paginas[url] || '' });
  const achados = await buscarDiretorio(base, falso, 'BR', { pausa: 0 });
  assert.deepEqual(achados.map((c) => c.url), ['https://clinica-a.test/', 'https://wa.me/5531900000002']); // segredos:permitir
  assert.ok(achados.every((c) => c.fonte === 'diretório (clinicasesteticas.com.br)'));
});

test('busca BR: Expertise fica de fora sem erro, diretório expande e zero sempre tem motivo', async () => {
  const ws = criarWsTeste();
  const urls = [];
  const falso = async (url) => {
    urls.push(url);
    if (/duckduckgo/.test(url)) return { ok: true, text: async () => resultado('https://www.clinicasesteticas.com.br/mg/bh', 'Clínicas de estética em BH') };
    return { ok: true, text: async () => '<a href="https://clinicabela.test/">Clínica Bela</a>' };
  };
  const analisadas = [];
  const analisar = async (url) => { analisadas.push(url); return { url, data: new Date().toISOString(), capturas: [], achados: [], sinais: {}, medicoes: { celular: {} }, veredito: { abordar: false, motivo: 'sem WhatsApp público no site' } }; };
  const busca = await executarBusca(ws, { nicho: 'clínica de estética', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', canal: 'whatsapp', fontes: ['duckduckgo', 'expertise'], maximo: 10 }, { buscar: falso, analisar, navegador: {}, pausa: 0 });
  assert.ok(!urls.some((u) => /expertise/.test(u)));
  assert.equal(busca.erros.length, 0);
  assert.equal(busca.fontesInfo.consultas.length, 2);
  assert.deepEqual(analisadas, ['https://clinicabela.test/']);
  assert.equal(busca.diagnostico.motivo, 'todos-descartados');
  assert.match(busca.diagnostico.texto, /sem WhatsApp público no site \(1\)/);
  assert.ok(busca.descartados.some((d) => d.fonte === 'diretório (clinicasesteticas.com.br)'));
});

test('busca bloqueada: tenta de novo uma vez e o diagnóstico diz "bloqueio"', async () => {
  const ws = criarWsTeste();
  let chamadas = 0;
  const falso = async () => { chamadas += 1; return { ok: true, text: async () => '<html>desafio</html>' }; };
  const busca = await executarBusca(ws, { nicho: 'dentista', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', fontes: ['duckduckgo'] }, { buscar: falso, pausa: 0 });
  assert.equal(chamadas, 4); // 2 consultas × 2 tentativas
  assert.equal(busca.encontrados, 0);
  assert.equal(busca.diagnostico.motivo, 'bloqueio');
});

test('resumo da rodada diz a aprovação real e o porquê do zero', async () => {
  const { situacaoRotacao, textoResumo } = await import('../rodada/rodada.js');
  const cr = { ativos: [1, 2, 3], proposta: { estado: 'aprovada', aprovadaEm: '2026-12-03T02:49:00.000Z' } };
  const s = situacaoRotacao(cr, 'America/Sao_Paulo');
  assert.equal(s.texto, 'Rotação aprovada em 02/12/2026, 23:49; 3 item(ns) ativo(s).');
  assert.equal(situacaoRotacao({ ativos: [], proposta: { estado: 'aguardando' } }, 'America/Sao_Paulo').estado, 'aguardando');
  const texto = textoResumo({ item: { nicho: 'clínica de estética', cidade: 'Belo Horizonte', regiao: 'MG' }, rotacao: s, encontrados: 0, diagnostico: { motivo: 'bloqueio', texto: 'A busca achou 0: o DuckDuckGo bloqueou a consulta automática.' }, novos: [], descartados: [], remedidos: 0, mudaram: [], filaCancelada: [], briefs: [], aguardandoAprovacao: [], erros: [] });
  assert.match(texto, /^Rotação aprovada em 02\/12\/2026, 23:49/);
  assert.doesNotMatch(texto, /aguardando/);
  assert.match(texto, /0 encontrado\(s\)/);
  assert.match(texto, /por quê: A busca achou 0: o DuckDuckGo bloqueou/);
});

test('resumo semanal lista cada envio com data, empresa e canal', async () => {
  const { resumoSemanal } = await import('../metricas/metricas.js');
  const ws = criarWsTeste();
  const lead = ws.leads.inserir({ empresa: 'Fitts Cleaning', dominio: 'fitts.test', nicho: 'house cleaning', cidade: 'Raleigh', idioma: 'en', canal: 'email' });
  ws.fila.inserir({ leadId: lead.id, estado: 'enviado', canal: 'email', enviadoEm: new Date(ws.relogio() - 86400000).toISOString() });
  const texto = resumoSemanal(ws);
  assert.match(texto, /Envios: 1/);
  assert.match(texto, /\d{2}\/\d{2} \d{2}:\d{2} · Fitts Cleaning \(fitts\.test\) · e-mail · sem resposta/);
});

test('diagnóstico: erro na fonte, nenhum resultado e tudo filtrado', () => {
  assert.equal(diagnosticar({ candidatos: 0, analisados: 0, aproveitados: 0, erros: ['DuckDuckGo: HTTP 500'] }).motivo, 'erro-fonte');
  assert.equal(diagnosticar({ candidatos: 0, analisados: 0, aproveitados: 0 }).motivo, 'nenhum-resultado');
  const f = diagnosticar({ candidatos: 3, analisados: 0, aproveitados: 0, descartados: [{ motivo: 'franquia (X)' }, { motivo: 'franquia (X)' }, { motivo: 'já analisado antes' }] });
  assert.equal(f.motivo, 'todos-filtrados');
  assert.match(f.texto, /franquia \(X\) \(2\)/);
});
