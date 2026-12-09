import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seguirLinkDaBio, siteNaPagina, ehEncurtador } from '../busca/seguir-link.js';
import { executarBusca, conferirInstagram } from '../busca/buscar.js';
import { criarWsTeste } from './ajuda.js';

const NUM = '5531955554444'; // segredos:permitir
const ddg = (url, titulo, trecho) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho}</a></div>`;
const analiseFalsa = (url) => ({ url, data: new Date().toISOString(), capturas: [], recortes: {}, achados: [], sinais: {}, medicoes: { celular: { titulo: 'Site', whatsapps: [] } }, veredito: { abordar: false, motivo: 'site bom' } });

/** Internet falsa: cada endereço responde o que a tabela manda; endereço do Meta nunca pode ser pedido. */
function internet(tabela) {
  const pedidos = [];
  const buscar = async (url) => {
    pedidos.push(url);
    if (/wa\.me|whatsapp\.com|instagram\.com|facebook\.com/.test(url)) throw new Error(`abriu o Meta: ${url}`);
    const r = tabela[url];
    if (!r) throw new Error('sem resposta');
    return typeof r === 'string' ? { status: 301, location: r, html: '' } : { status: 200, location: null, html: r.html };
  };
  return { buscar, pedidos };
}

const PINK = `<html><body><a href="https://wa.me/${NUM}">WhatsApp</a>
  <a href="https://pink.med/dra.x/procedimentos">Procedimentos</a>
  <a href="https://www.youtube.com/watch?v=1">Vídeo</a>
  <a href="https://cdn.pink.med/foto.webp">foto</a>
  <a href="https://draxsalles.test/">Website</a>
  <a href="https://portal.cfm.org.br/busca-medicos/">Verificado junto ao CFM</a></body></html>`;

test('página de links: acha o site próprio (botão "Website"), ignora WhatsApp, vídeo, CFM e a própria plataforma', () => {
  assert.equal(siteNaPagina(PINK, 'https://pink.med/dra.x'), 'https://draxsalles.test/');
  const linktree = '<script id="__NEXT_DATA__">{"links":[{"url":"https:\\/\\/www.instagram.com\\/x"},{"url":"https:\\/\\/clinicay.test\\/agendar"}]}</script>';
  assert.equal(siteNaPagina(linktree, 'https://linktr.ee/y'), 'https://clinicay.test/agendar', 'Linktree monta os botões por JSON');
  assert.equal(siteNaPagina(`<a href="https://wa.me/${NUM}">Agende</a>`, 'https://linktr.ee/z'), null);
  assert.ok(ehEncurtador('https://bit.ly/abc'));
});

test('encurtador até o WhatsApp: segue o bit.ly e para no wa.me sem abrir o Meta', async () => {
  const net = internet({ 'https://bit.ly/_Dr': `https://wa.me/${NUM}` });
  const r = await seguirLinkDaBio('https://bit.ly/_Dr', { buscar: net.buscar });
  assert.equal(r.tipo, 'meta');
  assert.equal(r.final, `https://wa.me/${NUM}`);
  assert.deepEqual(net.pedidos, ['https://bit.ly/_Dr']);
  await assert.rejects(seguirLinkDaBio('https://bit.ly/sumiu', { buscar: net.buscar }), /não abriu/);
});

test('conferência obrigatória: pink.med na bio leva ao site próprio, e é o site que é medido (caso Dra. Marcela)', async () => {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'cirurgia plástica', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dra.x/', 'Dra. X (@dra.x)', '33,8 mil seguidores') }), pausa: 0 });
  const id = busca.leadIds[0];
  const net = internet({ 'https://pink.med/dra.x': { html: PINK } });
  const medidas = [];
  await conferirInstagram(ws, id, { linkBio: 'pink.med/dra.x', bioTexto: 'Cirurgia plástica de mãe para mãe', seguidores: '33800' },
    { seguir: (u) => seguirLinkDaBio(u, { buscar: net.buscar }), analisar: async (url) => { medidas.push(url); return analiseFalsa(url); } });
  assert.deepEqual(medidas, ['https://draxsalles.test/'], 'mede o site final, não a página de links');
  const lead = ws.leads.obter(id);
  assert.equal(lead.site, 'https://draxsalles.test/');
  assert.equal(lead.estado, 'descartado', 'site bom: não vira "sem site"');
  assert.equal(lead.instagram.linkSeguido.siteProprio, 'https://draxsalles.test/');
  const perfil = ws.provas.filtrar((p) => p.leadId === id && p.codigo === 'instagram-perfil')[0];
  assert.match(perfil.rotulo, /seguido até o site https:\/\/draxsalles\.test\//);
});

test('conferência obrigatória: sem conseguir seguir o link, não termina; com o site escrito à mão (ou "nenhum"), termina', async () => {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'cirurgia plástica', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dr.k/', 'Dr. K (@dr.k)', '46 mil seguidores') }), pausa: 0 });
  const id = busca.leadIds[0];
  const quebrado = { seguir: async () => { throw new Error('respondeu 403'); }, analisar: async () => { throw new Error('não deveria medir'); } };
  const dados = { linkBio: 'https://bit.ly/_DrK', bioTexto: `Cirurgião plástico em BH. Agendamentos (31) 9555-54444`, bioTemAgendar: 'sim' };
  await assert.rejects(conferirInstagram(ws, id, dados, quebrado), /Não consegui seguir o link da bio .*"Site do link"/);
  assert.equal(ws.leads.obter(id).estado, 'conferir', 'nada gravado');
  // O Gabriel abriu: o bit.ly vai para o WhatsApp, não há site.
  await conferirInstagram(ws, id, { ...dados, siteFinal: 'nenhum', linkBio: `https://wa.me/${NUM}` }, quebrado);
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'analisado');
  assert.equal(lead.instagram.linkSeguido.digitado, true);
  // Com o site escrito à mão, é ele que é medido.
  const medidas = [];
  await conferirInstagram(ws, id, { ...dados, siteFinal: 'drk.test' }, { ...quebrado, analisar: async (url) => { medidas.push(url); return analiseFalsa(url); } });
  assert.deepEqual(medidas, ['https://drk.test']);
});

test('site que dá 403 também no navegador do Gabriel: "fora do ar" conferido à mão qualifica com o WhatsApp da página de links', async () => {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'cirurgia plástica', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dra.a/', 'Dra. A (@dra.a)', '5.600 seguidores') }), pausa: 0 });
  const id = busca.leadIds[0];
  const net = internet({ 'https://linktr.ee/dra.a': { html: '<a href="http://www.draa.test/">Site Dra A</a>' } });
  await conferirInstagram(ws, id, { linkBio: 'linktr.ee/dra.a', bioTexto: 'Cirurgiã plástica em BH', whatsappNumero: NUM, siteForaDoAr: 'sim', erroSite: '403 Forbidden' },
    { seguir: (u) => seguirLinkDaBio(u, { buscar: net.buscar }), analisar: async () => { throw new Error('não deveria medir: o Gabriel já viu o erro'); } });
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'analisado');
  assert.ok(lead.motivos.some((m) => /não abre para quem visita \(403 Forbidden\), conferido à mão/.test(m.motivo)));
  assert.equal(lead.whatsapp.numero, NUM);
});

test('bio com vários links ("e mais 1"): só o WhatsApp não basta para dizer "sem site"', async () => {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'cirurgia plástica', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dra.m/', 'Dra. M (@dra.m)', '33 mil seguidores') }), pausa: 0 });
  const id = busca.leadIds[0];
  const nunca = { seguir: async () => { throw new Error('não deveria seguir'); }, analisar: async () => { throw new Error('não deveria medir'); } };
  const dados = { linkBio: `https://wa.me/${NUM}`, bioTexto: 'Cirurgia plástica de mãe para mãe\npink.med/dra.m e mais 1' };
  await assert.rejects(conferirInstagram(ws, id, dados, nunca), /mais de um link/);
  await conferirInstagram(ws, id, { ...dados, siteFinal: 'nenhum' }, nunca);
  assert.equal(ws.leads.obter(id).estado, 'analisado');
});
