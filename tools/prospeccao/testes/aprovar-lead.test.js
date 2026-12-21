import { test } from 'node:test';
import assert from 'node:assert/strict';
import { executarBusca, conferirInstagram, aprovarLead } from '../busca/buscar.js';
import { lerPerfil } from '../busca/ler-perfil.js';
import { cartaoDecisao } from '../interface/pagina-lead.js';
import { criarWsTeste } from './ajuda.js';

const LOCAL = ['31', '9444', '43333'].join('');
const NUM = `55${LOCAL}`;
const ddg = (url, titulo, trecho) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho}</a></div>`;
const semMedir = { analisar: async () => { throw new Error('não deveria medir'); } };
const ctx = { sessao: { csrf: 'x' } };

async function lead(trecho = '12 mil seguidores - Harmonização em Montes Claros') {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dra.lua/', 'Dra. Lua (@dra.lua)', trecho) }), pausa: 0 });
  return { ws, id: busca.leadIds[0] };
}

test('print pequeno: "wa.me/" lido como "wa-nV" vira o link certo; palavra comum não vira link', () => {
  const topo = ['dra.lua', '1.644 publicações 38,3 mil seguidores 7.216 seguindo', 'Biomédica em Montes Claros'];
  for (const lido of [`@ wa-nV${LOCAL}`, `wa-me/${LOCAL}`, `wa.me${LOCAL}`, `wa.me/${LOCAL}`]) {
    assert.equal(lerPerfil([...topo, lido].join('\n'), { origem: 'print' }).campos.linkBio, `https://wa.me/${LOCAL}`, lido);
  }
  assert.equal(lerPerfil([...topo, 'Wanda Mendes atende aqui'].join('\n'), { origem: 'print' }).campos.linkBio, undefined);
});

test('conferência sem contato não descarta: fica em Conferir e pede o número; link da bio sem o 55 vale', async () => {
  const { ws, id } = await lead();
  await conferirInstagram(ws, id, { linkBio: '', bioTexto: 'Harmonização facial. Agende sua avaliação', seguidores: '12000' }, semMedir);
  let l = ws.leads.obter(id);
  assert.equal(l.estado, 'conferir');
  assert.equal(l.faltaContato, true);
  assert.match(String(cartaoDecisao(l, ctx)), /Não achei o WhatsApp[\s\S]*Aprovar este lead/);
  await conferirInstagram(ws, id, { linkBio: `wa.me/${LOCAL}`, bioTexto: 'Harmonização facial. Agende sua avaliação', seguidores: '12000' }, semMedir);
  l = ws.leads.obter(id);
  assert.equal(l.estado, 'analisado');
  assert.equal(l.whatsapp.numero, NUM);
  assert.equal(l.faltaContato, false);
  assert.equal(String(cartaoDecisao(l, ctx)), '', 'aprovado: o quadro some');
});

test('sem contato e perfil pequeno: o filtro continua descartando', async () => {
  const { ws, id } = await lead();
  await conferirInstagram(ws, id, { linkBio: '', bioTexto: 'Harmonização facial', seguidores: '300' }, semMedir);
  assert.equal(ws.leads.obter(id).descarte.filtro, 'perfil-pequeno');
});

test('aprovar: pede só o WhatsApp, vence o filtro e recupera um descarte por engano', async () => {
  const { ws, id } = await lead();
  await assert.rejects(aprovarLead(ws, id, { contato: '' }, semMedir), /cole o WhatsApp/);
  ws.leads.atualizar(id, { estado: 'descartado', descarte: { motivo: 'sem WhatsApp público na página' } });
  assert.match(String(cartaoDecisao(ws.leads.obter(id), ctx)), /Descartado por engano\?[\s\S]*sem WhatsApp público/);
  await aprovarLead(ws, id, { contato: `https://wa.me/${NUM}?text=Oi+2026` }, semMedir);
  const l = ws.leads.obter(id);
  assert.equal(l.estado, 'analisado');
  assert.equal(l.descarte, null);
  assert.equal(l.whatsapp.numero, NUM);
  assert.ok(ws.registro.ler().some((r) => r.acao === 'lead-aprovado' && r.alvo === id));
  await assert.rejects(aprovarLead(ws, id, { contato: NUM }, semMedir), /já está aprovado/);

  const pequeno = await lead();
  pequeno.ws.leads.atualizar(pequeno.id, { instagram: { ...pequeno.ws.leads.obter(pequeno.id).instagram, seguidores: 700 } });
  await aprovarLead(pequeno.ws, pequeno.id, { contato: LOCAL }, semMedir);
  assert.equal(pequeno.ws.leads.obter(pequeno.id).estado, 'analisado');
});

test('aprovar um perfil com "e mais 2" links não pede o site: o Gabriel já viu os links', async () => {
  const { ws, id } = await lead();
  ws.leads.atualizar(id, { instagram: { ...ws.leads.obter(id).instagram, bioTexto: `Harmonização facial\nwa.me/${NUM} e mais 2`, linkBio: `https://wa.me/${NUM}` } });
  await aprovarLead(ws, id, { contato: NUM }, semMedir);
  assert.equal(ws.leads.obter(id).estado, 'analisado');
});

test('link curto (wa.me/message e wa.me/qr) aprova na hora e pede o número depois', async () => {
  for (const tipo of ['message', 'qr']) {
    const { ws, id } = await lead();
    await aprovarLead(ws, id, { contato: `wa.me/${tipo}/FP2C7ABCDEF1` }, semMedir);
    let l = ws.leads.obter(id);
    assert.equal(l.estado, 'analisado');
    assert.equal(l.faltaNumero, true);
    assert.equal(l.instagram.linkBio, `https://wa.me/${tipo}/FP2C7ABCDEF1`);
    assert.match(String(cartaoDecisao(l, ctx)), /Falta só o número/);
    await assert.rejects(aprovarLead(ws, id, { contato: `wa.me/${tipo}/FP2C7ABCDEF1` }, semMedir), /número com DDD/);
    await aprovarLead(ws, id, { contato: LOCAL }, semMedir);
    l = ws.leads.obter(id);
    assert.equal(l.whatsapp.numero, NUM);
    assert.equal(l.faltaNumero, false);
    assert.equal(String(cartaoDecisao(l, ctx)), '');
  }
});