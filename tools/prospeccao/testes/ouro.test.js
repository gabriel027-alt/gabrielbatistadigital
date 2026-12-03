import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarOuro } from '../qualidade/ouro.js';
import { avaliarRascunho } from '../qualidade/pipeline.js';
import { escreverComModelo } from '../escrita/escritor-modelo.js';
import { registrarEdicao, preferencias } from '../qualidade/aprendizado.js';
import { detectarIdioma } from '../qualidade/estilo.js';
import { lerJSON } from '../nucleo/armazenamento.js';
import path from 'node:path';
import { RAIZ_FERRAMENTA } from '../nucleo/caminhos.js';

const config = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'workspace.json'));
const textos = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'textos.json'));

for (const ex of carregarOuro()) {
  test(`exemplo de ouro passa todas as camadas: ${ex.id}`, () => {
    const r = avaliarRascunho({ rascunho: ex.rascunho, provas: ex.provas, leadId: ex.lead.id });
    const bloqueios = r.camadas.flatMap((c) => c.problemas.filter((p) => p.severidade === 'bloqueio').map((p) => `${c.id}: ${p.mensagem}`));
    assert.deepEqual(bloqueios, []);
  });

  test(`exemplo de ouro sem as provas é bloqueado: ${ex.id}`, () => {
    const semProva = { ...ex.rascunho, frases: ex.rascunho.frases.map((f) => ({ ...f, provaIds: [] })) };
    const r = avaliarRascunho({ rascunho: semProva, provas: ex.provas, leadId: ex.lead.id });
    assert.equal(r.ok, false);
    assert.ok(r.frasesSemProva.length >= 1);
  });
}

test('mutações proibidas são pegas pelas camadas', () => {
  const ex = carregarOuro()[0];
  const casos = [
    ['preço', 'I can do it for $750.'],
    ['promessa', 'This will bring you more clients.'],
    ['vício de IA', 'I would love to elevate your online presence.'],
    ['exclamação', 'I loved your site!'],
    ['velocidade', 'Your site is slow on phones.'],
  ];
  for (const [nome, frase] of casos) {
    const rascunho = { ...ex.rascunho, frases: [...ex.rascunho.frases.slice(0, 4), { paragrafo: 3, tipo: 'oferta', texto: frase }, ...ex.rascunho.frases.slice(4)] };
    const r = avaliarRascunho({ rascunho, provas: ex.provas, leadId: ex.lead.id });
    assert.equal(r.ok, false, `deveria bloquear: ${nome}`);
  }
});

test('idioma errado é bloqueado', () => {
  const ex = carregarOuro()[0];
  const r = avaliarRascunho({ rascunho: { ...ex.rascunho, idioma: 'es' }, provas: ex.provas, leadId: ex.lead.id });
  assert.equal(r.camadas.find((c) => c.id === 'estilo').ok, false);
});

test('detecção de idioma separa pt-BR e pt-PT', () => {
  assert.equal(detectarIdioma('Abri o site no celular e a tela ficou cortada, você pode ver.').idioma, 'pt-BR');
  assert.equal(detectarIdioma('Abri o site no telemóvel e o ecrã ficou cortado, estou a ver o contacto.').idioma, 'pt-PT');
  assert.equal(detectarIdioma('Abrí su sitio en un teléfono y la página es más ancha que la pantalla.').idioma, 'es');
});

for (const idioma of ['en', 'es', 'pt-BR', 'pt-PT']) {
  for (const variante of ['A', 'B']) {
    test(`escritor por lacunas gera texto aprovado pelas camadas: ${idioma} ${variante}`, () => {
      const ex = carregarOuro()[2];
      const lead = { ...ex.lead, idioma, pais: 'US' };
      const provas = ex.provas.concat([{ id: 'p3-dobra', leadId: ex.lead.id, codigo: 'cta-abaixo-da-dobra', tipo: 'medicao', rotulo: 'CTA em 1200 px', valor: { ctaTexto: 'Contact', ctaTopo: 1200, alturaTela: 812 } }]);
      const rascunho = escreverComModelo({ lead, provas, config, textos, variante });
      const r = avaliarRascunho({ rascunho, provas, leadId: lead.id });
      const bloqueios = r.camadas.flatMap((c) => c.problemas.filter((p) => p.severidade === 'bloqueio').map((p) => `${c.id}: ${p.mensagem}${p.frase !== undefined ? ` [${rascunho.frases[p.frase].texto}]` : ''}`));
      assert.deepEqual(bloqueios, []);
      assert.ok(rascunho.frases.some((f) => f.tipo === 'fato' && f.provaIds.length));
    });
  }
}

test('escritor: nome que parece título vira saudação neutra; botão em caixa alta não é citado literal', () => {
  const ex = carregarOuro()[2];
  const lead = { ...ex.lead, empresa: 'House Cleaning Service Raleigh NC', empresaConfianca: 'baixa' };
  const provas = [
    ...ex.provas.filter((p) => p.codigo === 'captura-celular'),
    { id: 'p-dobra', leadId: lead.id, codigo: 'cta-abaixo-da-dobra', tipo: 'medicao', rotulo: 'CTA em 2229 px', valor: { ctaTexto: 'BOOK NOW', ctaTopo: 2229, alturaTela: 812, tipo: 'botão' } },
    { id: 'p-tel', leadId: lead.id, codigo: 'sem-telefone-clicavel', tipo: 'medicao', rotulo: 'Telefone em texto', valor: {} },
  ];
  const r = escreverComModelo({ lead, provas, config, textos, variante: 'A' });
  assert.equal(r.frases[0].texto, 'Hi there,');
  const todo = r.frases.map((f) => f.texto).join(' ');
  assert.ok(!todo.includes('BOOK NOW'));
  assert.ok(todo.includes('The "Book Now" button only shows up'));
  assert.ok(!/Putting it right/.test(todo), 'pronome "it" ambíguo');
  const longo = escreverComModelo({ lead, provas: provas.map((p) => (p.id === 'p-dobra' ? { ...p, valor: { ...p.valor, ctaTexto: 'TEXT US AT (980) 277-3627 TO BOOK NOW' } } : p)), config, textos, variante: 'A' });
  assert.ok(longo.frases.some((f) => f.texto.startsWith('The button to request a quote only shows up')));
  const q = avaliarRascunho({ rascunho: longo, provas, leadId: lead.id });
  assert.equal(q.ok, true, JSON.stringify(q.camadas.flatMap((c) => c.problemas)));
});

test('escritor: sugestão casa com formulário; detalhe leve não entra quando há achado forte', () => {
  const ex = carregarOuro()[2];
  const lead = { ...ex.lead };
  const provas = [
    ...ex.provas.filter((p) => p.codigo === 'captura-celular'),
    { id: 'p-form', leadId: lead.id, codigo: 'cta-abaixo-da-dobra', tipo: 'medicao', rotulo: 'Formulário em 3541 px', valor: { ctaTexto: null, ctaTopo: 3541, alturaTela: 812, tipo: 'formulário' } },
  ];
  for (const idioma of ['en', 'es', 'pt-BR', 'pt-PT']) {
    const r = escreverComModelo({ lead: { ...lead, idioma }, provas, config, textos, variante: 'A' });
    const todo = r.frases.map((f) => f.texto).join(' ');
    assert.ok(!/that button|ese botón|esse botão/.test(todo), `${idioma}: sugestão fala de botão para um formulário`);
    assert.equal(avaliarRascunho({ rascunho: r, provas, leadId: lead.id }).ok, true, idioma);
  }
  // Com um achado forte, o detalhe (botão mais abaixo, pedido em outra página) não entra.
  const comForte = [...provas,
    { id: 'p-outra', leadId: lead.id, codigo: 'cta-outra-pagina', tipo: 'medicao', rotulo: 'Pedido em outra página', valor: {} },
    { id: 'p-forte', leadId: lead.id, codigo: 'overflow-horizontal', tipo: 'medicao', rotulo: 'Página com 768 px numa tela de 375 px', valor: { larguraPagina: 768, larguraTela: 375 } }];
  for (const idioma of ['en', 'pt-BR']) {
    const r = escreverComModelo({ lead: { ...lead, idioma }, provas: comForte, config, textos, variante: 'A' });
    assert.ok(r.frases.some((f) => f.provaIds?.includes('p-forte')), `${idioma}: faltou o forte`);
    assert.ok(!r.frases.some((f) => f.provaIds?.includes('p-outra') || f.provaIds?.includes('p-form')), `${idioma}: detalhe leve entrou`);
    assert.equal(avaliarRascunho({ rascunho: r, provas: comForte, leadId: lead.id }).ok, true, idioma);
  }
});

test('escritor recusa lead sem achado com prova', () => {
  const ex = carregarOuro()[0];
  assert.throws(() => escreverComModelo({ lead: ex.lead, provas: ex.provas.filter((p) => p.codigo === 'captura-celular'), config, textos }), /sem achado/);
});

test('aprendizado: troca repetida vira preferência e é aplicada', () => {
  let ap = { substituicoes: [], edicoesPorRascunho: {} };
  for (const id of ['r1', 'r2']) {
    ({ aprendizado: ap } = registrarEdicao(ap, {
      rascunhoId: id, idioma: 'en',
      antes: [{ texto: 'Would you like a short written outline of what I\'d change?' }],
      depois: [{ texto: 'Would you like a quick written outline of what I\'d change?' }],
    }));
  }
  const prefs = preferencias(ap, 'en');
  assert.equal(prefs.length, 1);
  assert.deepEqual([prefs[0].de, prefs[0].para], ['short', 'quick']);
  const ex = carregarOuro()[2];
  const r = escreverComModelo({ lead: ex.lead, provas: ex.provas, config, textos, variante: 'A', aprendizado: ap });
  assert.ok(r.frases.find((f) => f.tipo === 'pergunta').texto.includes('quick'));
  assert.equal(ap.edicoesPorRascunho.r1, 1);
});
