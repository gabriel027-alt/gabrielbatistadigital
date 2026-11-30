import test from 'node:test';
import assert from 'node:assert/strict';
import { pontuar } from '../busca/pontuacao.js';
import { marcaFranquia } from '../busca/franquias.js';
import { lerDuckDuckGo, lerExpertise, lerUrlsColadas, urlExpertise, DIRETORIOS } from '../busca/fontes.js';
import { executarBusca } from '../busca/buscar.js';
import { criarWsTeste } from './ajuda.js';

test('nota: problema no site pesa mais, sinais somam, cada ponto tem motivo', () => {
  const r = pontuar({
    achados: [{ codigo: 'sem-viewport', rotulo: 'Sem viewport' }, { codigo: 'cta-outra-pagina', rotulo: 'Pedido em outra página' }],
    sinais: { anosNoMercado: 42, contratando: 'Join our team', avaliacoes: { nota: 4.8, total: 120 } },
    emails: ['office@empresa.test'], dominio: 'empresa.test', anunciaGoogle: 'sim',
  });
  assert.equal(r.nota, 30 + 15 + 10 + 10 + 10 + 5 + 10 + 5);
  assert.ok(r.motivos.every((m) => m.pontos > 0 && m.motivo));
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
  assert.equal(urlExpertise('NC', 'Raleigh', 'house cleaning'), 'https://www.expertise.com/nc/raleigh/house-cleaning-services');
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
