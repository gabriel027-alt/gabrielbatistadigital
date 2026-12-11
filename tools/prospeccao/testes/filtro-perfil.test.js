import { test } from 'node:test';
import assert from 'node:assert/strict';
import { executarBusca, conferirInstagram } from '../busca/buscar.js';
import { filtroDePerfil, pontuar } from '../busca/pontuacao.js';
import { criarWsTeste } from './ajuda.js';

const NUM = ['55', '31', '9444', '43333'].join('');
const ddg = (url, titulo, trecho) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho}</a></div>`;
const semMedir = { analisar: async () => { throw new Error('não deveria medir'); } };

async function leadDoBuscador(trecho) {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'esteticista', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/estetica.sol/', 'Estética Sol (@estetica.sol)', trecho) }), pausa: 0 });
  return { ws, id: busca.leadIds[0] };
}

test('filtro de perfil: menos de 1.000 seguidores ou bio só com serviço barato; procedimento caro salva a bio', () => {
  assert.equal(filtroDePerfil({ seguidores: 850, fonteNumeros: 'conferido à mão no perfil' }).codigo, 'perfil-pequeno');
  assert.equal(filtroDePerfil({ seguidores: 1000 }), null);
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Design de sobrancelhas e cílios fio a fio. Agende pelo link' }).codigo, 'ticket-baixo');
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Massagem relaxante e drenagem linfática' }).codigo, 'ticket-baixo');
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Limpeza de pele, botox e preenchimento labial' }), null);
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Dra. Ana | Biomédica esteta | Sobrancelhas e harmonização' }), null);
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Clínica de estética em Montes Claros' }), null);
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Fotodepilação, Estética Facial e Corporal' }), null);
  assert.equal(filtroDePerfil({ seguidores: 4000, bioTexto: 'Depilação com cera e design de sobrancelhas' }).codigo, 'ticket-baixo');
});

test('publicações: menos de 100 baixa a nota, sem descartar', () => {
  const base = pontuar({ achados: [], sinais: { instagram: { seguidores: 5000 } }, nicho: 'esteticista' });
  const poucas = pontuar({ achados: [], sinais: { instagram: { seguidores: 5000, publicacoes: 60 } }, nicho: 'esteticista' });
  assert.equal(base.nota - poucas.nota, 8);
  assert.ok(poucas.motivos.some((m) => /60 publicações \(menos de 100\)/.test(m.motivo)));
  assert.equal(filtroDePerfil({ seguidores: 5000, publicacoes: 60 }), null);
});

test('buscador com menos de 1.000 seguidores: o lead nasce descartado, com o motivo', async () => {
  const { ws, id } = await leadDoBuscador('640 seguidores, 45 publicações - Estética em Montes Claros');
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'descartado');
  assert.match(lead.descarte.motivo, /perfil pequeno: 640 seguidores/);
  assert.equal(lead.descarte.filtro, 'perfil-pequeno');
});

test('conferência à mão: bio só de sobrancelha descarta; publicações ficam guardadas na prova', async () => {
  const { ws, id } = await leadDoBuscador('3.200 seguidores - Estética em Montes Claros');
  assert.equal(ws.leads.obter(id).estado, 'conferir');
  const r = await conferirInstagram(ws, id, { linkBio: `https://wa.me/${NUM}`, bioTexto: 'Design de sobrancelhas e lash lifting em Montes Claros', seguidores: '3200', publicacoes: '310' }, semMedir);
  assert.equal(r.filtro.codigo, 'ticket-baixo');
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'descartado');
  assert.equal(lead.instagram.publicacoes, 310);
  assert.ok(ws.provas.filtrar((p) => p.leadId === id && p.codigo === 'instagram-perfil').some((p) => /310 publicações/.test(p.rotulo)));
});

test('conferência à mão: perfil bom com poucas publicações continua na fila', async () => {
  const { ws, id } = await leadDoBuscador('12 mil seguidores - Estética em Montes Claros');
  const r = await conferirInstagram(ws, id, { linkBio: `https://wa.me/${NUM}`, bioTexto: 'Harmonização facial e bioestimuladores. Agende comigo', seguidores: '12000', publicacoes: '80' }, semMedir);
  assert.equal(r.filtro, undefined);
  assert.notEqual(ws.leads.obter(id).estado, 'descartado');
});

test('perfil parado: mais de 1 ano descarta; de 6 a 12 meses perde pontos em vez de ganhar', () => {
  const agora = Date.parse('2026-12-11T12:00:00Z');
  assert.equal(filtroDePerfil({ seguidores: 5000, ultimaPublicacao: '2024-10-21' }, agora).codigo, 'perfil-abandonado');
  assert.equal(filtroDePerfil({ seguidores: 5000, ultimaPublicacao: '2026-04-01' }, agora), null);
  assert.equal(filtroDePerfil({ seguidores: 5000, ultimaPublicacao: '2024-10-21' }), null, 'sem relógio não descarta');
  const parado = pontuar({ achados: [], sinais: { instagram: { seguidores: 5000, parado: true, ultimaPublicacao: '2026-04-01' } }, nicho: 'clínica de estética' });
  const ativo = pontuar({ achados: [], sinais: { instagram: { seguidores: 5000, parado: false } }, nicho: 'clínica de estética' });
  assert.equal(ativo.nota - parado.nota, 8);
  assert.match(parado.motivos.find((m) => /parado/.test(m.motivo)).motivo, /tende a não responder/);
});