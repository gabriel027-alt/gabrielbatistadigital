import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { avaliarRascunho } from '../qualidade/pipeline.js';
import { escreverComModelo } from '../escrita/escritor-modelo.js';
import { montarBrief } from '../escrita/brief.js';
import { lerJSON } from '../nucleo/armazenamento.js';
import { RAIZ_FERRAMENTA } from '../nucleo/caminhos.js';
import { salvarAnuncio } from '../busca/anuncio.js';
import { reanalisarLead } from '../busca/buscar.js';
import { criarWsTeste, criarRascunhoPronto } from './ajuda.js';

const config = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'workspace.json'));
const textos = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'textos.json'));

const L = 'lead_n2';
const captura = { id: 'p-cap', leadId: L, codigo: 'captura-celular', tipo: 'captura', rotulo: 'Captura no celular (375x812)', valor: {} };
const zap = { id: 'p-zap', leadId: L, codigo: 'whatsapp-publico', tipo: 'contato', rotulo: 'WhatsApp público', valor: { ondeTexto: 'link do WhatsApp no topo' } };
/** Uma prova por sinal novo (fixtures). */
const SINAIS = {
  'anuncio-ativo': { codigo: 'anuncio-ativo', tipo: 'anuncio', rotulo: 'Anúncio ativo em Meta, conferido à mão', valor: { plataforma: 'meta', destino: 'pagina-sem-agendar', fonte: 'https://www.facebook.com/ads/library/?id=1' } },
  'sem-site': { codigo: 'sem-site', tipo: 'medicao', rotulo: 'Sem site próprio: uma página do Linktree', valor: { plataforma: 'uma página do Linktree', id: 'linktree', url: 'https://linktr.ee/clinicax' } },
  'ssl-invalido': { codigo: 'ssl-invalido', tipo: 'medicao', rotulo: 'Certificado inválido', valor: { erro: 'net::ERR_CERT_DATE_INVALID' } },
  'link-pedido-quebrado': { codigo: 'link-pedido-quebrado', tipo: 'medicao', rotulo: 'O link "Agendar" leva a uma página que não existe (HTTP 404)', valor: { href: 'https://x.test/agendar', ctaTexto: 'Agendar', status: 404 } },
  'site-abandonado': { codigo: 'site-abandonado', tipo: 'medicao', rotulo: 'Rodapé com © 2019 e outros sinais', valor: { copyright: 2019, outros: ['sem-viewport'] } },
  'pagina-construtor': { codigo: 'pagina-construtor', tipo: 'medicao', rotulo: 'No lugar de um site próprio, o endereço abre um design do Canva', valor: { plataforma: 'um design do Canva', id: 'canva', url: 'https://www.canva.com/design/X/view' } },
  'tela-bloqueada': { codigo: 'tela-bloqueada', tipo: 'medicao', rotulo: 'Aviso de cookies em inglês cobre 100% da primeira tela no celular', valor: { fracao: 100, tipo: 'aviso de cookies', ingles: true } },
};
const PERDA = {
  'anuncio-ativo': { en: /ad sends people to a page with no booking button/, 'pt-BR': /anúncio leva para uma página sem botão de agendar/ },
  'sem-site': { en: /not a website of your own/, 'pt-BR': /sem site próprio/ },
  'ssl-invalido': { en: /"not secure" warning/, 'pt-BR': /conexão não segura/ },
  'link-pedido-quebrado': { en: /page that doesn't exist \(a 404 error\)/, 'pt-BR': /página que não existe \(erro 404\)/ },
  'site-abandonado': { en: /© 2019/, 'pt-BR': /© 2019/ },
  'pagina-construtor': { en: /opens a Canva design instead of a page of your own/, 'pt-BR': /abre um design do Canva, no lugar de uma página própria/ },
  'tela-bloqueada': { en: /pop-up covers the whole first screen/, 'pt-BR': /janela cobre a primeira tela inteira/ },
};

for (const [codigo, base] of Object.entries(SINAIS)) {
  for (const [idioma, canal] of [['en', 'email'], ['pt-BR', 'whatsapp']]) {
    test(`texto de perda concreta (${codigo}, ${idioma}, ${canal}) passa todas as camadas`, () => {
      const prova = { id: `p-${codigo}`, leadId: L, ...base };
      // Abandonado sempre vem com outro sinal (no texto, o rodapé apoia o problema do celular).
      const extra = codigo === 'site-abandonado' ? [{ id: 'p-vp', leadId: L, codigo: 'sem-viewport', tipo: 'medicao', rotulo: 'Sem viewport: 980 px reduzida para 375 px', valor: { larguraLayout: 980, larguraTela: 375 } }] : [];
      const provas = [captura, zap, prova, ...extra];
      const lead = { id: L, empresa: 'Clínica Fixture', empresaConfianca: 'alta', dominio: 'clinica-fixture.test', cidade: idioma === 'en' ? 'Austin' : 'Montes Claros', nicho: idioma === 'en' ? 'med spa' : 'clínica de estética', idioma, canal, emails: ['a@clinica-fixture.test'] };
      const r = escreverComModelo({ lead, provas, config, textos, variante: 'A' });
      const todo = r.frases.map((f) => f.texto).join(' ');
      if (codigo !== 'site-abandonado') assert.match(todo, PERDA[codigo][idioma]);
      assert.ok(r.frases.some((f) => f.provaIds?.includes(prova.id) || (codigo === 'site-abandonado' && f.provaIds?.includes('p-vp'))), 'o fato cita a prova');
      // Sem promessa de resultado, sem preço.
      assert.ok(!/garant|guarantee|\$|R\$|resultado garantido|more patients|mais pacientes/i.test(todo), todo);
      if (canal === 'whatsapp') {
        assert.match(todo, /Peguei seu número no site de vocês \(link do WhatsApp no topo\)/, 'origem do número');
        assert.match(r.frases.find((f) => f.tipo === 'recusa').texto, /responder "não"/, 'linha de recusa na 2ª mensagem');
        assert.ok(r.frases.filter((f) => f.provaIds?.includes(prova.id)).every((f) => f.paragrafo >= 2 || f.paragrafo === 0), 'a dor fica para depois da resposta');
        assert.equal(r.assunto, '');
      }
      // Clínica: linguagem de agendar.
      if (['anuncio-ativo', 'link-pedido-quebrado'].includes(codigo)) assert.match(todo, /agend|book/i);
      const q = avaliarRascunho({ rascunho: r, provas, leadId: L });
      const bloqueios = q.camadas.flatMap((c) => c.problemas.filter((p) => p.severidade === 'bloqueio').map((p) => `${c.id}: ${p.mensagem}`));
      assert.deepEqual(bloqueios, [], todo);
    });
  }
}

test('afirmar anúncio, certificado ou link quebrado sem a prova certa é bloqueado', () => {
  const r = { idioma: 'en', canal: 'email', assunto: 'x', frases: [
    { paragrafo: 0, tipo: 'saudacao', texto: 'Hi there,' },
    { paragrafo: 1, tipo: 'fato', texto: 'I saw in the Meta Ad Library that you\'re running ads, and the ad sends people to a page with no booking button.', provaIds: ['p-cap'] },
    { paragrafo: 1, tipo: 'fato', texto: 'The "Book" button leads to a page that doesn\'t exist (a 404 error).', provaIds: ['p-cap'] },
  ] };
  const q = avaliarRascunho({ rascunho: r, provas: [captura], leadId: L });
  assert.equal(q.ok, false);
  const msgs = q.camadas.flatMap((c) => c.problemas.map((p) => p.mensagem)).join(' | ');
  assert.match(msgs, /anuncio-ativo/);
  assert.match(msgs, /link-pedido-quebrado/);
});

test('anúncio conferido à mão: exige o link da biblioteca, vira prova, recalcula a nota e traz de volta o lead descartado só por "sem dor forte"', () => {
  const ws = criarWsTeste();
  const { lead } = criarRascunhoPronto(ws, 0);
  ws.leads.atualizar(lead.id, { estado: 'descartado', descarte: { motivo: 'sem dor forte: só detalhes (cta-abaixo-da-dobra)' }, nicho: 'clínica de estética' });
  assert.throws(() => salvarAnuncio(ws, lead.id, { plataforma: 'meta', destino: 'whatsapp-direto', fonte: 'https://exemplo.test/anuncio' }), /Biblioteca de Anúncios/);
  const prova = salvarAnuncio(ws, lead.id, { plataforma: 'meta', destino: 'whatsapp-direto', fonte: 'https://www.facebook.com/ads/library/?id=123' });
  assert.equal(prova.codigo, 'anuncio-ativo');
  assert.equal(prova.conferida, true);
  const depois = ws.leads.obter(lead.id);
  assert.equal(depois.estado, 'analisado');
  assert.equal(depois.motivos[0].nivel, 'muito-alto');
  assert.ok(ws.registro.ler().some((l) => l.acao === 'anuncio-conferido'));
  // Trocar o anúncio deixa a prova antiga obsoleta.
  salvarAnuncio(ws, lead.id, { plataforma: 'google', destino: 'pagina-boa', fonte: 'https://adstransparency.google.com/advertiser/AR1' });
  assert.equal(ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'anuncio-ativo' && !p.obsoleta).length, 1);
});

test('medir de novo sem mudança não descarta pela regra nova (rascunho guardado continua opcional)', async () => {
  const ws = criarWsTeste();
  const { lead, rascunhoId } = criarRascunhoPronto(ws, 2);
  ws.leads.atualizar(lead.id, { site: 'https://chicks.test/', nicho: 'house cleaning' });
  const estadoAntes = ws.leads.obter(lead.id).estado;
  const codigos = ws.provas.filtrar((p) => p.leadId === lead.id && p.tipo === 'medicao').map((p) => ({ codigo: p.codigo, severidade: 1, rotulo: p.rotulo, valor: p.valor }));
  // Pela nota 2 o veredito agora seria "sem dor forte", mas os achados são os mesmos de antes.
  const igual = async () => ({ data: new Date().toISOString(), url: 'https://chicks.test/', medicoes: { celular: { emails: lead.emails }, pc: null }, capturas: [], achados: codigos, sinais: {}, veredito: { abordar: false, motivo: 'sem dor forte: só detalhes' } });
  const r = await reanalisarLead(ws, lead.id, { analisar: igual });
  assert.equal(r.mudou, false);
  assert.equal(r.continua, true);
  assert.equal(ws.leads.obter(lead.id).estado, estadoAntes);
  assert.equal(ws.rascunhos.obter(rascunhoId).estado, 'pronto', 'rascunho intocado');
});

test('brief 3: ângulo da perda, regras de clínica e origem do número no WhatsApp', () => {
  const ws = criarWsTeste();
  const { lead } = criarRascunhoPronto(ws, 0);
  ws.leads.atualizar(lead.id, { nicho: 'harmonização facial', canal: 'whatsapp', pais: 'BR', idioma: 'pt-BR' });
  const b = montarBrief(ws, lead.id);
  assert.equal(b.versao, 3);
  const regras = b.regras.join('\n');
  assert.match(regras, /perda concreta/);
  assert.match(regras, /CFM e do CFO/);
  assert.match(regras, /de onde veio o número/);
  assert.match(regras, /bloqueado neste canal/);
});
