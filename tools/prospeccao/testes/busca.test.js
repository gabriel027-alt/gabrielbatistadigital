import test from 'node:test';
import assert from 'node:assert/strict';
import { pontuar } from '../busca/pontuacao.js';
import { marcaFranquia } from '../busca/franquias.js';
import { lerDuckDuckGo, lerExpertise, lerUrlsColadas, urlExpertise, urlsExpertise, DIRETORIOS } from '../busca/fontes.js';
import { pareceTitulo, escolherNome } from '../busca/nome.js';
import { executarBusca } from '../busca/buscar.js';
import { criarWsTeste } from './ajuda.js';

test('nota: problema no site pesa mais, sinais somam, cada ponto tem motivo', () => {
  const r = pontuar({
    achados: [{ codigo: 'sem-viewport', rotulo: 'Sem viewport' }, { codigo: 'cta-outra-pagina', rotulo: 'Pedido em outra página' }],
    sinais: { anosNoMercado: 42, contratando: 'Join our team', avaliacoes: { nota: 4.8, total: 120, visivel: true, trecho: '120 reviews' } },
    emails: ['office@empresa.test'], dominio: 'empresa.test', anunciaGoogle: 'sim',
  });
  assert.equal(r.nota, 30 + 15 + 10 + 10 + 10 + 5 + 10 + 5);
  assert.ok(r.motivos.every((m) => m.pontos > 0 && m.motivo));
});

test('avaliações só nos dados estruturados (invisíveis ao visitante) não dão ponto', () => {
  const r = pontuar({ achados: [], sinais: { avaliacoes: { nota: 4.7, total: 1037, visivel: false } } });
  assert.equal(r.nota, 0);
});

test('nome da empresa: título de página não vira nome; fontes fortes primeiro', () => {
  const ctx = { cidade: 'Charlotte', regiao: 'NC' };
  assert.equal(pareceTitulo('House Cleaning Service Charlotte NC', ctx), true);
  assert.equal(pareceTitulo('House Cleaning in Charlotte, NC', ctx), true);
  assert.equal(pareceTitulo('House Cleaning Services On Demand', ctx), true);
  for (const nome of ["Let's Clean Charlotte", 'The Cleaning Collective CLT', 'My Cleaning Angel', 'Class-Act Maid Service', 'Pro Cleaning Solutions']) assert.equal(pareceTitulo(nome, ctx), false, nome);
  assert.deepEqual(escolherNome({ titulo: 'House Cleaning Service Charlotte NC | The Cleaning Collective CLT', logoAlt: 'Brand Logo', ...ctx }), { nome: 'The Cleaning Collective CLT', fonte: 'título da página', confianca: 'media' });
  assert.equal(escolherNome({ titulo: '🥇 House Cleaning Services On Demand | My Cleaning Angel ®', schemaNome: 'My Cleaning Angel', ...ctx }).confianca, 'alta');
  assert.equal(escolherNome({ titulo: '🥇 House Cleaning Services On Demand | My Cleaning Angel ®', ...ctx }).nome, 'My Cleaning Angel');
  assert.equal(escolherNome({ titulo: 'House Cleaning Service Charlotte NC', dominio: 'x.test', ...ctx }).confianca, 'baixa');
  assert.equal(escolherNome({ nomeDiretorio: 'Anita&apos;s Cleaning, Corp.', ...ctx }).nome, "Anita's Cleaning, Corp.");
});

test('nota: sem achado é zero; limitada a 100; achado repetido conta uma vez', () => {
  assert.equal(pontuar({}).nota, 0);
  const muitos = ['sem-viewport', 'overflow-horizontal', 'cta-abaixo-da-dobra', 'cta-outra-pagina', 'menu-cortado', 'sem-telefone-clicavel', 'sem-viewport'].map((codigo) => ({ codigo }));
  const r = pontuar({ achados: muitos, sinais: { anosNoMercado: 30, contratando: 'x', avaliacoes: { nota: 5, total: 300 } }, anunciaGoogle: 'sim' });
  assert.equal(r.nota, 100);
  assert.equal(r.motivos.filter((m) => m.motivo === 'sem-viewport').length, 1);
});

test('franquias ficam de fora (nome ou domínio)', () => {
  assert.equal(marcaFranquia({ titulo: 'The Maids of Raleigh | House Cleaning' }), 'the maids');
  assert.equal(marcaFranquia({ titulo: 'Home', dominio: 'mollymaid.com' }), 'molly maid');
  assert.equal(marcaFranquia({ titulo: 'Green Alternative Cleaning Services', dominio: 'greenalternativeclean.com' }), null);
});

test('leitura das fontes públicas', () => {
  const ddg = lerDuckDuckGo('<a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.limpeza.test%2F&amp;rut=x">Limpeza &amp; Cia</a><a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Anúncio</a>');
  assert.deepEqual(ddg, [{ titulo: 'Limpeza & Cia', url: 'https://www.limpeza.test/', fonte: 'duckduckgo' }]);
  const exp = lerExpertise('<script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"@type":"ListItem","item":{"@type":"LocalBusiness","name":"Clean A","url":"https://clean-a.test"}}]}</script>');
  assert.equal(exp[0].titulo, 'Clean A');
  assert.equal(urlExpertise('NC', 'Charlotte', 'house cleaning'), 'https://www.expertise.com/nc/charlotte/house-cleaning');
  assert.equal(urlsExpertise('NC', 'Charlotte', 'house cleaning services')[1], 'https://www.expertise.com/nc/charlotte/house-cleaning-services');
  assert.equal(lerUrlsColadas('limpeza.test\nhttps://b.test/x, nada').length, 2);
  assert.ok(DIRETORIOS.test('yelp.com') && DIRETORIOS.test('www.facebook.com'.replace('www.', '')));
});

test('busca descarta diretório, franquia e domínio suprimido, sempre com motivo', async () => {
  const ws = criarWsTeste();
  const { Supressao } = await import('../regras/supressao.js');
  new Supressao(ws.pasta).adicionar('@recusou.test', 'no');
  const falsoFetch = async () => ({ ok: true, text: async () => '<a class="result__a" href="https://www.yelp.com/x">Yelp list</a><a class="result__a" href="https://twomaids.test">Two Maids Raleigh</a><a class="result__a" href="https://recusou.test">Recusou</a>' });
  const busca = await executarBusca(ws, { nicho: 'house cleaning', cidade: 'Raleigh', pais: 'US', fontes: ['duckduckgo'] }, { buscar: falsoFetch, analisar: async () => { throw new Error('não deveria analisar'); } });
  const motivos = busca.descartados.map((d) => d.motivo);
  assert.ok(motivos.some((m) => /diretório/.test(m)));
  assert.ok(motivos.some((m) => /franquia/.test(m)));
  assert.ok(motivos.some((m) => /recusa/.test(m)));
  assert.equal(ws.leads.todos().length, 0);
});

test('lista da Expertise que não existe vira nota clara, sem derrubar a busca', async () => {
  const ws = criarWsTeste();
  const falsoFetch = async () => ({ ok: false, status: 404, text: async () => '' });
  const busca = await executarBusca(ws, { nicho: 'house cleaning', cidade: 'Charlotte', regiao: 'NC', pais: 'US', fontes: ['expertise'] }, { buscar: falsoFetch });
  assert.match(busca.erros[0], /nenhuma lista encontrada para Charlotte.*house-cleaning.*Cole o link/);
});
