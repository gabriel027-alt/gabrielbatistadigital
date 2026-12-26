import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoDoDestino, linksDaDescricao, emailDaDescricao, avaliarCriador, cacarCriadores } from '../busca/criadores.js';

test('destino: checkout cru da plataforma, página de links, rede e site próprio', () => {
  assert.deepEqual(tipoDoDestino('https://pay.hotmart.com/X123'), { tipo: 'plataforma', plataforma: 'hotmart' });
  assert.deepEqual(tipoDoDestino('https://pay.kiwify.com.br/abc'), { tipo: 'plataforma', plataforma: 'kiwify' });
  assert.equal(tipoDoDestino('https://linktr.ee/fulana').tipo, 'pagina-de-links');
  assert.equal(tipoDoDestino('https://instagram.com/fulana').tipo, 'rede');
  assert.equal(tipoDoDestino('https://metodofulana.com.br/').tipo, 'site');
});

test('lê links e e-mail da descrição', () => {
  const d = 'Meu curso: https://hotm.art/abc. Contato: Parcerias@Fulana.test, insta https://instagram.com/f';
  assert.deepEqual(linksDaDescricao(d), ['https://hotm.art/abc', 'https://instagram.com/f']);
  assert.equal(emailDaDescricao(d), 'parcerias@fulana.test');
});

test('aprova canal médio que vende no checkout; descarta grande, pequeno e quem tem página própria', () => {
  const checkout = [{ url: 'x', final: 'https://pay.hotmart.com/a', tipo: 'plataforma', plataforma: 'hotmart' }];
  const ok = avaliarCriador({ inscritos: 40_000, descricao: 'Curso completo', destinos: checkout });
  assert.equal(ok.aprovado, true);
  assert.match(ok.dor, /checkout da hotmart/);
  assert.equal(avaliarCriador({ inscritos: 900_000, descricao: 'Curso', destinos: checkout }).aprovado, false);
  assert.equal(avaliarCriador({ inscritos: 3_000, descricao: 'Curso', destinos: checkout }).aprovado, false);
  const comSite = avaliarCriador({ inscritos: 40_000, descricao: 'Curso', destinos: [...checkout, { url: 'y', final: 'https://fulana.com.br', tipo: 'site' }] });
  assert.equal(comSite.aprovado, false);
  assert.match(comSite.motivos.join(), /página própria/);
  assert.equal(avaliarCriador({ inscritos: 40_000, descricao: 'vlogs de viagem', destinos: [] }).aprovado, false);
});

test('busca pela API (falsa), segue os links e põe os aprovados primeiro', async () => {
  const chamadas = [];
  const buscar = async (u) => {
    chamadas.push(u.pathname);
    const corpo = u.pathname.endsWith('/search')
      ? { items: [{ id: { channelId: 'A' } }, { id: { channelId: 'B' } }] }
      : { items: [
        { id: 'A', snippet: { title: 'Grande', description: 'Curso https://pay.hotmart.com/z', country: 'BR' }, statistics: { subscriberCount: '2000000', videoCount: '900' } },
        { id: 'B', snippet: { title: 'Fulana Ensina', customUrl: '@fulana', description: 'Mentoria: https://bit.ly/x contato fulana@mail.test', country: 'BR' }, statistics: { subscriberCount: '35000', videoCount: '120' } },
      ] };
    return { ok: true, json: async () => corpo };
  };
  const seguir = async (url) => ({ final: url.includes('bit.ly') ? 'https://pay.kiwify.com.br/q' : url, tipo: 'site', siteProprio: null });
  const r = await cacarCriadores('finanças', { chave: 'AIza-teste', buscar, seguir });
  assert.deepEqual(chamadas, ['/youtube/v3/search', '/youtube/v3/channels']);
  assert.equal(r[0].nome, 'Fulana Ensina');
  assert.equal(r[0].aprovado, true);
  assert.equal(r[0].email, 'fulana@mail.test');
  assert.equal(r[0].url, 'https://www.youtube.com/@fulana');
  assert.equal(r[1].aprovado, false);
});

test('sem chave, explica onde colocar', async () => {
  await assert.rejects(() => cacarCriadores('x', { chave: null }), /chave do YouTube/);
});
