import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoDoDestino, linksDaDescricao, emailDaDescricao, avaliarCriador, cacarCriadores, atividadeDoCanal } from '../busca/criadores.js';

test('destino: checkout cru da plataforma, página de links, rede e site próprio', () => {
  assert.deepEqual(tipoDoDestino('https://pay.hotmart.com/X123'), { tipo: 'plataforma', plataforma: 'hotmart' });
  assert.deepEqual(tipoDoDestino('https://pay.kiwify.com.br/abc'), { tipo: 'plataforma', plataforma: 'kiwify' });
  assert.equal(tipoDoDestino('https://linktr.ee/fulana').tipo, 'pagina-de-links');
  assert.equal(tipoDoDestino('https://instagram.com/fulana').tipo, 'rede');
  assert.equal(tipoDoDestino('https://metodofulana.com.br/').tipo, 'site');
});

test('Canva e Wix são dor; site de patrocinador não descarta; hotm.io é Hotmart', () => {
  assert.equal(tipoDoDestino('https://bruna.my.canva.site/').tipo, 'construtor');
  assert.deepEqual(tipoDoDestino('https://hotm.io/x'), { tipo: 'plataforma', plataforma: 'hotmart' });
  const patrocinio = avaliarCriador({ nome: 'Ana Bolos', inscritos: 40_000, descricao: 'Curso de bolos', destinos: [{ url: 'a', final: 'https://pay.kiwify.com.br/z', tipo: 'plataforma', plataforma: 'kiwify' }, { url: 'b', final: 'https://www.ton.com.br/', tipo: 'site' }] });
  assert.equal(patrocinio.aprovado, true);
  const proprio = avaliarCriador({ nome: 'Renata Bacha', inscritos: 40_000, descricao: 'Curso', destinos: [{ url: 'c', final: 'https://renatabacha.com.br/', tipo: 'site' }] });
  assert.equal(proprio.aprovado, false);
  const canva = avaliarCriador({ nome: 'Bia', inscritos: 40_000, descricao: 'Curso', destinos: [{ url: 'd', final: 'https://bia.my.canva.site/', tipo: 'construtor' }] });
  assert.match(canva.dor, /construtor/);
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
  const comSite = avaliarCriador({ nome: 'Fulana', inscritos: 40_000, descricao: 'Curso', destinos: [...checkout, { url: 'y', final: 'https://fulana.com.br', tipo: 'site' }] });
  assert.equal(comSite.aprovado, false);
  assert.match(comSite.motivos.join(), /página própria/);
  assert.equal(avaliarCriador({ inscritos: 40_000, descricao: 'vlogs de viagem', destinos: [] }).aprovado, false);
});

test('busca pela API (falsa), segue os links e põe os aprovados primeiro', async () => {
  const chamadas = [];
  const buscar = async (u) => {
    chamadas.push(u.pathname);
    const corpo = u.pathname.endsWith('/search')
      ? { items: [{ id: { videoId: 'va' }, snippet: { channelId: 'A' } }, { id: { videoId: 'vb' }, snippet: { channelId: 'B' } }] }
      : u.pathname.endsWith('/videos')
        ? { items: [{ id: 'vb', snippet: { channelId: 'B', title: 'Como sair das dívidas', description: 'Mentoria: https://bit.ly/x' } }] }
        : { items: [
        { id: 'A', snippet: { title: 'Grande', description: 'Curso https://pay.hotmart.com/z', country: 'BR' }, statistics: { subscriberCount: '2000000', videoCount: '900' } },
        { id: 'B', snippet: { title: 'Fulana Ensina', customUrl: '@fulana', description: 'contato fulana@mail.test', country: 'BR' }, statistics: { subscriberCount: '35000', videoCount: '120' } },
      ] };
    return { ok: true, json: async () => corpo };
  };
  const seguir = async (url) => ({ final: url.includes('bit.ly') ? 'https://pay.kiwify.com.br/q' : url, tipo: 'site', siteProprio: null });
  const r = await cacarCriadores('finanças', { chave: 'AIza-teste', buscar, seguir });
  assert.deepEqual(chamadas, ['/youtube/v3/search', '/youtube/v3/videos', '/youtube/v3/channels', '/youtube/v3/playlistItems']);
  assert.equal(r.find((x) => x.nome === 'Fulana Ensina').video.titulo, 'Como sair das dívidas');
  assert.equal(r[0].nome, 'Fulana Ensina');
  assert.equal(r[0].aprovado, true);
  assert.equal(r[0].email, 'fulana@mail.test');
  assert.equal(r[0].url, 'https://www.youtube.com/@fulana');
  assert.equal(r[1].aprovado, false);
});

test('canal parado ou sem público sai; ativo fica', async () => {
  const base = { nome: 'Fulana', inscritos: 40_000, descricao: 'Curso', destinos: [{ url: 'x', final: 'https://pay.hotmart.com/a', tipo: 'plataforma', plataforma: 'hotmart' }] };
  assert.equal(avaliarCriador({ ...base, atividade: { dias: 5, vistas: 4000 } }).aprovado, true);
  assert.match(avaliarCriador({ ...base, atividade: { dias: 180, vistas: 4000 } }).motivos.join(), /parado/);
  assert.match(avaliarCriador({ ...base, atividade: { dias: 5, vistas: 100 } }).motivos.join(), /pouca gente/);
  const agora = Date.parse('2027-01-02T12:00:00Z');
  const buscar = async (u) => ({ ok: true, json: async () => (u.pathname.endsWith('/playlistItems')
    ? { items: [{ contentDetails: { videoId: 'a', videoPublishedAt: '2026-12-30T12:00:00Z' } }, { contentDetails: { videoId: 'b', videoPublishedAt: '2026-12-01T12:00:00Z' } }] }
    : { items: [{ statistics: { viewCount: '900' } }, { statistics: { viewCount: '100' } }] }) });
  assert.deepEqual(await atividadeDoCanal({ id: 'UCabc' }, { chave: 'AIza-teste', buscar, agora }), { dias: 3, vistas: 900 });
});

test('--sem-produto: quem ensina e ainda não vende; quem vende ou só faz vlog fica fora', () => {
  const c = { nome: 'Fulana', inscritos: 40_000, descricao: 'Oi, gente', destinos: [], video: { titulo: 'Tutorial de cachos passo a passo' } };
  const ok = avaliarCriador(c, { semProduto: true });
  assert.equal(ok.aprovado, true);
  assert.match(ok.dor, /não vende nada ainda/);
  assert.equal(avaliarCriador({ ...c, descricao: 'Conheça meu curso' }, { semProduto: true }).aprovado, false);
  assert.equal(avaliarCriador({ ...c, video: { titulo: 'Viagem em família' } }, { semProduto: true }).aprovado, false);
});

test('sem chave, explica onde colocar', async () => {
  await assert.rejects(() => cacarCriadores('x', { chave: null }), /chave do YouTube/);
});
