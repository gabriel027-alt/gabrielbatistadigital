import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porPrioridade, grupoDePrioridade, PERFIL_COMPLETO } from '../nucleo/prioridade.js';
import { pontuar, PERFIL_GRANDE } from '../busca/pontuacao.js';

test('prioridade: anúncio do Meta primeiro; Instagram só sobe quando se enquadra totalmente', () => {
  const anuncio = { id: 'a', nota: 60, anuncio: { plataforma: 'meta' } };
  const anuncioMelhor = { id: 'b', nota: 63, anuncio: { plataforma: 'meta' } };
  const insta = { id: 'c', nota: 68 };
  const instaCompleto = { id: 'd', nota: PERFIL_COMPLETO + 2 };
  const instaFraco = { id: 'e', nota: 18 };
  assert.equal(grupoDePrioridade(insta), 1);
  assert.equal(grupoDePrioridade(instaCompleto), 0);
  const ordem = [instaFraco, insta, anuncio, instaCompleto, anuncioMelhor].sort(porPrioridade).map((l) => l.id);
  assert.deepEqual(ordem, ['d', 'b', 'a', 'c', 'e']);
});

test('nota: perfil grande (100 mil ou mais) cai 20 pontos, sem o bônus de seguidores', () => {
  const base = (seguidores) => pontuar({ achados: [], sinais: { semSite: true, instagram: { seguidores, fonteNumeros: 'teste' } }, nicho: 'harmonização facial' });
  const medio = base(14700);
  const grande = base(PERFIL_GRANDE + 33000);
  assert.ok(grande.motivos.some((m) => /perfil grande: 133\.000 seguidores/.test(m.motivo)));
  assert.ok(!grande.motivos.some((m) => /seguidores no Instagram/.test(m.motivo)));
  assert.ok(grande.nota < medio.nota);
});
