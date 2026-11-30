import test from 'node:test';
import assert from 'node:assert/strict';
import { conferirProvas, pareceFactual } from '../qualidade/prova.js';

const provas = [
  { id: 'p-cel', leadId: 'L', codigo: 'captura-celular', rotulo: 'Captura no celular (375x812)', valor: { viewport: '375x812' } },
  { id: 'p-larg', leadId: 'L', codigo: 'overflow-horizontal', rotulo: 'Página com 768 px numa tela de 375 px', valor: { larguraPagina: 768, larguraTela: 375 } },
  { id: 'p-outro', leadId: 'OUTRO', codigo: 'sem-viewport', rotulo: 'de outro lead', valor: {} },
];

test('frase factual sem prova é bloqueada', () => {
  const r = conferirProvas([{ tipo: 'fato', texto: 'I opened your site on a phone.' }], provas, 'L');
  assert.equal(r.ok, false);
  assert.match(r.frases[0].problemas[0], /sem prova/);
});

test('frase com a prova certa passa', () => {
  const r = conferirProvas([{ tipo: 'fato', texto: 'The page is wider than the screen, so it scrolls sideways.', provaIds: ['p-larg'] }], provas, 'L');
  assert.equal(r.ok, true);
});

test('afirmação exige a prova do tipo certo, não qualquer prova', () => {
  const r = conferirProvas([{ tipo: 'fato', texto: 'The page is wider than the screen.', provaIds: ['p-cel'] }], provas, 'L');
  assert.equal(r.ok, false);
  assert.ok(r.frases[0].problemas.some((p) => p.includes('overflow-horizontal')));
});

test('número que não está na prova é bloqueado (nada de número inventado)', () => {
  const r = conferirProvas([{ tipo: 'fato', texto: 'The page is 1200 px wide on a phone and scrolls sideways.', provaIds: ['p-larg'] }], provas, 'L');
  assert.equal(r.ok, false);
  assert.ok(r.frases[0].problemas.some((p) => p.includes('1200')));
});

test('prova de outro lead não vale', () => {
  const r = conferirProvas([{ tipo: 'fato', texto: 'It loads as the desktop layout shrunk down.', provaIds: ['p-outro'] }], provas, 'L');
  assert.equal(r.ok, false);
  assert.ok(r.frases[0].problemas.some((p) => p.includes('outro lead')));
});

test('na dúvida a frase é tratada como factual, mesmo com tipo de sugestão', () => {
  assert.equal(pareceFactual('I noticed your menu is cut off.'), true);
  const r = conferirProvas([{ tipo: 'sugestao', texto: 'Since 2001 you have served the area, which could be up front.' }], provas, 'L');
  assert.equal(r.ok, false);
});

test('frases sem afirmação (saudação, oferta, recusa) não precisam de prova', () => {
  const r = conferirProvas([
    { tipo: 'saudacao', texto: 'Hi team,' },
    { tipo: 'oferta', texto: 'I build custom, mobile-friendly websites and handle projects entirely by email.' },
    { tipo: 'recusa', texto: 'If this isn\'t relevant, just reply "no" and I won\'t contact you again.' },
  ], provas, 'L');
  assert.equal(r.ok, true);
});

test('vale em espanhol e português também', () => {
  const es = conferirProvas([{ tipo: 'fato', texto: 'La página es más ancha que la pantalla y se desplaza hacia el lado.', provaIds: ['p-cel'] }], provas, 'L');
  assert.equal(es.ok, false);
  const pt = conferirProvas([{ tipo: 'fato', texto: 'A página fica mais larga que a tela e rola para o lado.', provaIds: ['p-larg'] }], provas, 'L');
  assert.equal(pt.ok, true);
});
