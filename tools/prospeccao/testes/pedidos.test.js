import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarPedido, buscarPedidos, lerFreelas, lerPph, limpar, linhaDoPedido } from '../busca/pedidos.js';

const AGORA = Date.parse('2026-12-29T22:00:00-03:00');
const HORA = 3_600_000;
const cartao = ({ id = 1, titulo = 'Cria&ccedil;&atilde;o de landing page', horas = 3, propostas = 12, exclusivo = '' } = {}) => `<li class="result-item " data-id="${id}">
${exclusivo ? `<img title="Projeto Exclusivo. Ficará disponível para todos os profissionais em ${exclusivo}.">` : ''}
<h1 class="title">
<a href="/project/pedido-${id}?fs=t">${titulo}</a></h1>
Publicado: <b class="datetime" cp-datetime="${AGORA - horas * HORA}"></b> Propostas: <b>${propostas}</b>
<div data-content="Preciso de uma p&aacute;gina de vendas.&lt;br/&gt;Obrigado"></div>`;
const PPH = '<li class="list__item x"><span>$192</span><a class="item__url x" href="https://www.peopleperhour.com/freelance-jobs/a/b/one-page-site-77">One page website</a><p class="item__desc x">I need a site</p><span>20 hours ago</span><span>9<!-- --> <!-- -->proposals</span>';

test('lê o cartão do 99Freelas: título com acento, data, propostas e exclusividade', () => {
  const [p] = lerFreelas(cartao({ exclusivo: '23h44m55s' }));
  assert.equal(p.titulo, 'Criação de landing page');
  assert.equal(p.id, '99f-1');
  assert.equal(p.propostas, 12);
  assert.equal(p.url, 'https://www.99freelas.com.br/project/pedido-1');
  assert.equal(p.exclusivoAte, '23h44m55s');
  assert.equal(p.descricao, 'Preciso de uma página de vendas. Obrigado');
  assert.match(linhaDoPedido(p, AGORA), /há 3 h, 12 propostas; só assinante por mais 23h44m55s/);
});

test('lê o cartão do PeoplePerHour', () => {
  const [p] = lerPph(PPH, AGORA);
  assert.equal(p.propostas, 9);
  assert.equal(p.orcamento, '$192');
  assert.equal(p.publicadoEm, AGORA - 20 * HORA);
});

test('filtro: só o serviço do Gabriel, recente e com pouca concorrência', () => {
  const um = (o) => avaliarPedido(lerFreelas(cartao(o))[0], AGORA);
  assert.equal(um({}).ok, true);
  assert.equal(um({ horas: 100 }).motivo, 'antigo');
  assert.equal(um({ propostas: 300 }).motivo, '300 propostas');
  assert.equal(um({ titulo: 'Landing page para SaaS com API' }).ok, false);
  assert.equal(um({ titulo: 'Gateway de pagamentos em site de rifa' }).ok, false);
  assert.equal(um({ titulo: 'Logotipo' }).ok, true, 'a descrição pede uma página');
  assert.ok(um({ propostas: 5 }).pontos > um({ propostas: 50 }).pontos);
});

test('descrição que só cita site não basta', () => {
  const p = { titulo: 'Prospecção B2B', descricao: 'Empresa de tecnologia. Vendemos sites e sistemas.', publicadoEm: AGORA, propostas: 5 };
  assert.equal(avaliarPedido(p, AGORA).motivo, 'outro serviço');
});

test('busca: não repete, uma falha não derruba as outras e página vazia conta como falha', async () => {
  const fontes = [{ id: '99freelas', url: 'a' }, { id: '99freelas', url: 'b' }, { id: 'pph', url: 'c' }, { id: 'pph', url: 'd' }];
  const paginas = { a: cartao({ id: 1 }) + cartao({ id: 2, propostas: 50 }), b: cartao({ id: 1 }), d: '<html></html>' };
  const buscar = async (url) => (url in paginas ? { ok: true, text: async () => paginas[url] } : { ok: false, status: 403 });
  const r = await buscarPedidos({ buscar, agora: AGORA, pausaMs: 0, fontes });
  assert.deepEqual(r.pedidos.map((p) => p.id), ['99f-1', '99f-2']);
  assert.deepEqual(r.falhas.map((f) => f.url), ['c', 'd']);
  assert.match(r.falhas[1].erro, /nenhum pedido lido/);
});

test('limpar troca as entidades do HTML', () => {
  assert.equal(limpar('S&atilde;o &quot;Jo&atilde;o&quot; &amp; cia&#33;'), 'São "João" & cia!');
});