import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { linksDoTexto, marcasDoArroba, seguidoresDoTexto, siteDoArroba, siteDoNegocio, telefoneDoTexto, testarLink, ultimaPublicacao } from '../busca/entrada.js';
import { avaliarExterior, cacarExterior, consultasExterior, limiteDoDia, mensagemExterior, paisDoDia, MERCADOS, BUSCAS_POR_DIA, CONFIRMACOES_POR_DIA } from '../busca/caca-exterior.js';
import { avaliarNegocio, NICHOS_CACA, CONSULTAS_POR_DIA } from '../busca/caca-diaria.js';

const resposta = (status, url) => ({ status, url });
const semDns = () => { const e = new TypeError('fetch failed'); e.cause = { code: 'ENOTFOUND' }; throw e; };

test('entrada: lê os endereços do perfil e ignora e-mail, @ e redes', () => {
  assert.deepEqual(linksDoTexto(`Decks. www.exemplo-deck.com | ${['contato', 'exemplo.com'].join('@')} @cabelo.fulana.co instagram.com/x`, 'exemplo'), ['www.exemplo-deck.com']);
  // Caso real de 31/12: "email inquiries at dominio" é e-mail, não site.
  assert.deepEqual(linksDoTexto('Call us or email inquiries at exemplofc.com. #Floors', 'exemplo'), []);
  assert.deepEqual(linksDoTexto('cabelo.fulana.co cabelo', 'cabelo.fulana.co'), []);
});

test('entrada: só chama de quebrado com prova clara', async () => {
  const t = async (link, fn) => (await testarLink(link, async (u) => fn(u))).estado;
  assert.equal(await t('naoexiste.com', semDns), 'quebrado');
  assert.equal(await t('x.com.br/pagina', (u) => resposta(404, u)), 'quebrado');
  assert.equal(await t('bento.me/negocio', () => resposta(200, 'https://linktr.ee/')), 'quebrado');
  assert.equal(await t('linktr.ee/negocio', () => resposta(200, 'https://linktr.ee/negocio')), 'pagina-de-links');
  assert.equal(await t('negocio.com', () => resposta(200, 'https://www.negocio.com/')), 'funciona');
  assert.equal(await t('negocio.com', (u) => resposta(403, u)), 'incerto');
  assert.equal(await t('negocio.com', () => { throw new DOMException('x', 'TimeoutError'); }), 'incerto');
  // Sem www não existe, mas com www abre: não está quebrado.
  assert.equal(await t('negocio.com', (u) => (u.includes('www.') ? resposta(200, u) : semDns())), 'funciona');
});

test('entrada: endereço do Meta nunca é aberto', async () => {
  const r = await testarLink('wa.me/5500000000000', async () => { throw new Error('não podia abrir'); });
  assert.equal(r.estado, 'meta');
});

test('entrada: seguidores e data da última publicação', () => {
  assert.equal(seguidoresDoTexto('- Followers: 2230 - Following: 10'), 2230);
  assert.equal(seguidoresDoTexto('* 1,031 followers * 5 following'), 1031);
  assert.equal(seguidoresDoTexto('12.5K followers'), 12500);
  assert.equal(new Date(ultimaPublicacao('on October 9, 2026 ... on December 17, 2026.')).toISOString().slice(0, 10), '2026-12-17');
  assert.equal(ultimaPublicacao('sem data'), null);
});

test('entrada: acha o site próprio na busca e ignora diretório', () => {
  const n = { usuario: 'abccustomcabinets', nome: 'ABC Custom Cabinets' };
  assert.equal(siteDoNegocio([{ url: 'https://www.houzz.com/x', titulo: 'ABC Custom Cabinets', trecho: '' }], n), null);
  assert.equal(siteDoNegocio([{ url: 'https://abckitchen.com/design', titulo: 'Kitchens', trecho: 'At ABC Custom Cabinets we build' }], n), 'abckitchen.com');
  assert.equal(siteDoNegocio([{ url: 'https://www.mbcabelofulana.com', titulo: 'x', trecho: '' }], { usuario: 'cabelo.fulana.co', nome: 'MB' }), 'mbcabelofulana.com');
  assert.equal(siteDoNegocio([{ url: 'https://abcpaint.com', titulo: 'Fulano Country Painting | Austin, TX', trecho: '' }], { usuario: 'fulano_austin', nome: 'Fulano Country Painting Austin', cidade: 'Austin Texas' }), 'abcpaint.com');
  assert.equal(siteDoNegocio([{ url: 'https://outraempresa.com', titulo: 'Outra', trecho: 'nada' }], n), null);
});

test('entrada: marca do @ acha o salão onde a pessoa trabalha', () => {
  assert.deepEqual(marcasDoArroba('fulana.dourado'), ['fulana', 'dourado']);
  assert.deepEqual(marcasDoArroba('veronahairextensions', 'Tampa Florida'), ['verona']);
  assert.deepEqual(marcasDoArroba('anacakesnashville', 'Nashville Tennessee'), []);
  assert.equal(siteDoNegocio([{ url: 'https://www.douradosalon.co/services', titulo: 'x', trecho: '' }], { usuario: 'fulana.dourado', nome: 'FULANA | COLOR SPECIALIST' }), 'douradosalon.co');
});

test('entrada: o mesmo telefone revela o site com outro nome', () => {
  const fone = ['555', '010', '0199'];
  const telefone = telefoneDoTexto(`Call (${fone[0]}) ${fone[1]}-${fone[2]} today`);
  assert.equal(telefone, fone.join(''));
  assert.equal(telefoneDoTexto('Followers: 1234'), '');
  const r = [{ url: 'https://reformasxy.com', titulo: 'Outro nome', trecho: `Ligue ${fone.join('.')}` }];
  assert.equal(siteDoNegocio(r, { usuario: 'abxy_rc', nome: 'ABXY', telefone }), 'reformasxy.com');
  assert.equal(siteDoNegocio(r, { usuario: 'abxy_rc', nome: 'ABXY' }), null);
});

test('entrada: testa o endereço óbvio, o @ com .com', async () => {
  const abre = async (u) => (u.includes('fulanajardins.com') ? resposta(200, u) : semDns());
  assert.equal(await siteDoArroba('fulana.jardins', ['.com'], abre), 'fulanajardins.com');
  assert.equal(await siteDoArroba('outrajardins', ['.com.au', '.com'], abre), null);
  assert.equal(await siteDoArroba('abc', ['.com'], abre), null);
});

const agora = Date.parse('2027-01-04T10:09:00Z'); // segunda, 7h09 em Brasília
const bom = 'Custom decks in Nashville, Tennessee. Call for a free quote. Followers: 316 [Photo on December 17, 2026.]';

test('exterior: um país por dia útil, com limite que sobe na segunda semana', () => {
  const dias = ['04', '05', '06', '07', '08', '09', '10'].map((d) => paisDoDia(Date.parse(`2027-01-${d}T10:09:00Z`)));
  assert.deepEqual(dias, ['US', 'PT', 'AU', 'US', 'PT', null, null]);
  assert.equal(limiteDoDia(agora), 5);
  assert.equal(limiteDoDia(Date.parse('2027-01-11T10:09:00Z')), 10);
});

test('exterior: Brasil e exterior juntos cabem na cota grátis da Tavily', () => {
  assert.ok((BUSCAS_POR_DIA + CONFIRMACOES_POR_DIA + CONSULTAS_POR_DIA) * 21 <= 1000);
});

test('exterior: a rotação de cada país passa por todas as combinações', () => {
  for (const pais of Object.keys(MERCADOS)) {
    const total = MERCADOS[pais].nichos.length * MERCADOS[pais].cidades.length;
    const vistas = new Set();
    for (let d = 0; d < Math.ceil(total / BUSCAS_POR_DIA); d += 1) for (const q of consultasExterior(pais, d)) vistas.add(q.texto);
    assert.equal(vistas.size, total, pais);
  }
});

test('exterior: filtro do perfil', () => {
  const a = (texto, pais = 'US') => avaliarExterior({ texto, pais, agora });
  assert.equal(a(bom).ok, true);
  assert.match(a(bom.replace('December 17, 2026', 'November 23, 2024')).motivo, /sem publicação/);
  assert.match(a('Decks in Nashville, Tennessee. Followers: 316').motivo, /não apareceu/);
  assert.match(a(bom.replace('316', '41611')).motivo, /15 mil/);
  assert.match(a(`${bom} Academy`).motivo, /estrutura/);
  assert.match(a(bom, 'PT').motivo, /país/);
  assert.match(a(`${bom} email only, no DMs`).motivo, /direct/);
});

test('exterior: Portugal e Austrália oferecem parar; mensagem em inglês tem tradução', () => {
  assert.match(mensagemExterior({ pais: 'AU', quebrado: false }).texto, /rather not hear from me/);
  assert.match(mensagemExterior({ pais: 'PT', quebrado: true }).texto, /não receber mensagens minhas/);
  assert.ok(mensagemExterior({ pais: 'US', quebrado: true }).traducao);
  for (const pais of Object.keys(MERCADOS)) assert.match(mensagemExterior({ pais, quebrado: false }).texto, /Gabriel/);
});

/** Workspace mínimo em pasta temporária: só o que a caça usa. */
function wsFalso(quando = agora) {
  const leads = []; const provas = []; const registro = [];
  return {
    pasta: fs.mkdtempSync(path.join(os.tmpdir(), 'caca-ext-')), relogio: () => quando, privado: () => ({ tavilyChave: 'tvly-teste' }),
    leads: { todos: () => leads, inserir: (l) => { const n = { id: `lead_${leads.length}`, ...l }; leads.push(n); return n; } },
    provas: { inserir: (p) => provas.push(p) }, registro: { anotar: (r) => registro.push(r) }, dados: { leads, provas, registro },
  };
}
const tavily = (perfis, web) => async (_u, op) => {
  const q = JSON.parse(op.body);
  return { ok: true, json: async () => ({ results: q.include_domains.length ? perfis : web(q.query) }) };
};
const perfil = (u, nome, content) => ({ url: `https://www.instagram.com/${u}`, title: `${nome} (@${u})`, content });

test('exterior: grava o quebrado primeiro, tira quem tem site, e não repete no dia', async () => {
  const ws = wsFalso();
  const perfis = [perfil('decksum', 'Decks Um', bom), perfil('decksdois', 'Decks Dois', `${bom} www.decksdois.com`), perfil('deckstres', 'Decks Tres', `${bom} deckstres.com`), perfil('deckquatro', 'Deck Quatro', bom)];
  const web = (q) => (q.includes('Deck Quatro') ? [{ url: 'https://deckquatro.com', title: '', content: '' }] : []);
  const abrir = async (u) => (u.includes('deckstres') ? resposta(200, u) : semDns());
  const r = await cacarExterior(ws, { buscar: tavily(perfis, web), abrir });
  assert.equal(r.estado, 'feita');
  assert.deepEqual(r.aproveitados.map((a) => a.usuario), ['decksdois', 'decksum']);
  assert.equal(r.descartes['já tem site funcionando'], 2);
  const lead = ws.dados.leads[0];
  assert.equal(lead.estado, 'conferir');
  assert.equal(lead.pais, 'US');
  assert.match(lead.notas, /Link quebrado no perfil: www\.decksdois\.com/);
  assert.match(lead.notas, /Tradução:/);
  assert.equal((await cacarExterior(ws, { buscar: tavily(perfis, web), abrir })).estado, 'ja-feita');
});

test('exterior: a confirmação mostra perfil grande, site citado e seguidores que faltavam', async () => {
  const semNumero = bom.replace('Followers: 316 ', '');
  const perfis = ['grandona', 'citasite', 'semnumero', 'pequena'].map((u) => perfil(u, `${u} Xy`, semNumero));
  const web = (q) => {
    const u = ['grandona', 'citasite', 'semnumero', 'pequena'].find((n) => q.includes(n));
    const t = { grandona: 'Followers: 51313', citasite: 'Followers: 900 Check out my work and book through my website', semnumero: 'sem dado', pequena: 'Followers: 700' }[u];
    return [{ url: `https://www.instagram.com/${u}`, title: u, content: t }];
  };
  const r = await cacarExterior(wsFalso(), { buscar: tavily(perfis, web), abrir: semDns });
  assert.deepEqual(r.aproveitados.map((a) => [a.usuario, a.seguidores]), [['pequena', 700]]);
});

test('exterior: em Portugal só entra quem dá para confirmar que é empresa', async () => {
  const ws = wsFalso();
  const texto = 'Remodelações em Lisboa. Orçamento grátis. Followers: 400 [Photo on December 20, 2026.]';
  const perfis = [perfil('obrasum', 'Obras Um', texto), perfil('obrasdois', 'Obras Dois', texto)];
  const web = (q) => (q.includes('Obras Dois') ? [{ url: 'https://www.racius.com/x', title: 'Obras Dois, Lda', content: '' }] : [{ url: 'https://www.racius.com/y', title: 'Outra Firma, Lda', content: '' }]);
  const r = await cacarExterior(ws, { pais: 'PT', buscar: tavily(perfis, web), abrir: semDns });
  assert.deepEqual(r.aproveitados.map((a) => a.usuario), ['obrasdois']);
  assert.match(ws.dados.leads[0].notas, /Direção-Geral do Consumidor/);
});

test('exterior: Portugal com menos de 3 leads em 2 dias dá lugar aos EUA', async () => {
  const terca = Date.parse('2027-01-05T10:09:00Z');
  const ws = wsFalso(terca);
  const nada = { buscar: tavily([], () => []), abrir: semDns };
  assert.equal((await cacarExterior(ws, nada)).pais, 'PT');
  ws.relogio = () => terca + 3 * 864e5; // sexta
  assert.equal((await cacarExterior(ws, nada)).pais, 'PT');
  ws.relogio = () => terca + 7 * 864e5; // terça seguinte
  const r = await cacarExterior(ws, nada);
  assert.equal(r.pais, 'US');
  assert.equal(r.trocado, true);
  // Pedido à mão continua valendo.
  assert.equal((await cacarExterior(ws, { ...nada, pais: 'PT', forcar: true })).pais, 'PT');
});

test('exterior: --teste não grava, cota acabada não avança a rotação', async () => {
  const ws = wsFalso();
  await cacarExterior(ws, { gravar: false, buscar: tavily([perfil('decksum', 'Decks Um', bom)], () => []), abrir: semDns });
  assert.equal(ws.dados.leads.length, 0);
  assert.equal(fs.existsSync(path.join(ws.pasta, 'caca-exterior-estado.json')), false);
  const r = await cacarExterior(ws, { buscar: async () => ({ ok: false, status: 432 }) });
  assert.equal(r.estado, 'cota');
  assert.equal(JSON.parse(fs.readFileSync(path.join(ws.pasta, 'caca-exterior-estado.json'), 'utf8')).proximo.US, 0);
});

test('Brasil: nichos de serviço caro, com o ramo no perfil e os endereços para testar', () => {
  assert.ok(NICHOS_CACA.every((n) => n.ramo));
  const ramo = NICHOS_CACA.find((n) => n.nicho === 'móveis planejados').ramo;
  const base = { usuario: 'moveisfulano', titulo: 'Fulano Móveis Planejados', trecho: 'Montes Claros. Peça seu orçamento', seguidores: 3000, cidade: 'Montes Claros', ramo };
  assert.equal(avaliarNegocio(base).ok, true);
  assert.deepEqual(avaliarNegocio({ ...base, trecho: `${base.trecho} www.moveisfulano.com.br` }).links, ['www.moveisfulano.com.br']);
  assert.match(avaliarNegocio({ ...base, titulo: 'Fulano Pizzaria' }).motivo, /nicho/);
  assert.match(avaliarNegocio({ ...base, seguidores: 90000 }).motivo, /30 mil/);
  assert.match(avaliarNegocio({ ...base, trecho: 'Montes Claros. Nossas unidades' }).motivo, /estrutura/);
});
