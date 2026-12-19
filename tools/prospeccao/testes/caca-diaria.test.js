import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarCandidato, perfilDePessoa, consultasDoDia, CONSULTAS_POR_DIA, NICHOS_CACA, CIDADES_CACA, VARIANTES_CACA } from '../busca/caca-diaria.js';

const bom = { usuario: 'dra.fulana', titulo: 'Dra. Fulana / Harmonização Facial', trecho: 'Botox e preenchimento. Agende sua avaliação', seguidores: 8000 };

test('caça: profissional de harmonização com agendamento direto passa e pontua', () => {
  const r = avaliarCandidato(bom);
  assert.equal(r.ok, true);
  assert.equal(r.pontos, 32);
});

test('caça: descarta o que as prospecções mostraram ser fraco', () => {
  const casos = [
    [{ ...bom, rede: true }, /rede/],
    [{ ...bom, trecho: 'Botox. Unidades em BH e Contagem' }, /estrutura/],
    [{ ...bom, trecho: 'Curso de harmonização para profissionais' }, /estrutura/],
    [{ ...bom, titulo: 'Dra. Fulana / Nutricionista', trecho: 'Agende comigo' }, /nicho fraco/],
    [{ ...bom, titulo: 'Dr. Fulano / Cirurgião Plástico' }, /nicho fraco/],
    [{ ...bom, trecho: 'Harmonização. CRO-PE 20271' }, /outro estado/],
    [{ ...bom, usuario: 'clinicabela', titulo: 'Clínica Bela / Estética' }, /clínica/],
    [{ ...bom, seguidores: 900 }, /1\.500/],
    [{ ...bom, seguidores: 120000 }, /60 mil/],
    [{ ...bom, trecho: 'Design de sobrancelha e cílios', titulo: 'Dra. Fulana' }, /ticket baixo/],
    [{ ...bom, trecho: 'Harmonização. www.drafulana.com.br' }, /site próprio/],
  ];
  for (const [c, motivo] of casos) {
    const r = avaliarCandidato(c);
    assert.equal(r.ok, false, JSON.stringify(c));
    assert.match(r.motivo, motivo);
  }
});

test('caça: link de bio (wa.me, Linktree) não conta como site próprio', () => {
  assert.equal(avaliarCandidato({ ...bom, trecho: 'Botox. wa.me/message/ABC123 linktr.ee/fulana' }).ok, true);
});

test('caça: perfil de pessoa pelo @ ou pelo título', () => {
  assert.equal(perfilDePessoa('dra_ana', ''), true);
  assert.equal(perfilDePessoa('anapayress', 'Dra. Ana Ayres / Harmonização'), true);
  assert.equal(perfilDePessoa('biomedica.talita', ''), true);
  assert.equal(perfilDePessoa('oralclincontagem', 'Oral Clin Contagem'), false);
  assert.equal(perfilDePessoa('clinicahumanize__', '# Dentista / Harmonização Orofacial / Aparelho'), false);
  assert.equal(perfilDePessoa('talita.silva', '# Talita Silva / Biomédica Esteta'), true);
});

test('caça: a rotação percorre todas as consultas sem repetir dentro do ciclo', () => {
  const total = NICHOS_CACA.length * CIDADES_CACA.length * VARIANTES_CACA.length;
  const vistas = new Set();
  const dias = Math.ceil(total / CONSULTAS_POR_DIA);
  for (let d = 0; d < dias; d++) for (const q of consultasDoDia(d)) vistas.add(q.texto);
  assert.equal(vistas.size, total);
  assert.equal(consultasDoDia(0).length, CONSULTAS_POR_DIA);
});
test('caça: a cidade tem de aparecer no perfil, e perfil de outro estado sai', () => {
  const emBH = { ...bom, titulo: 'Dra. Fulana / Harmonização Facial BH', cidade: 'Belo Horizonte' };
  assert.equal(avaliarCandidato(emBH).ok, true);
  assert.match(avaliarCandidato({ ...bom, cidade: 'Belo Horizonte' }).motivo, /cidade não aparece/);
  assert.match(avaliarCandidato({ ...emBH, trecho: 'Botox. Nova Iguaçu - Barra da Tijuca' }).motivo, /outro estado/);
  assert.match(avaliarCandidato({ ...emBH, trecho: 'Botox. Viana/ES' }).motivo, /outro estado/);
  assert.match(avaliarCandidato({ ...emBH, trecho: 'Botox. Rua Duarte, São Paulo' }).motivo, /outro estado/);
  assert.equal(avaliarCandidato({ ...bom, titulo: 'Dra. Fulana / Harmonização', trecho: 'Botox. Montes Claros', cidade: 'Montes Claros' }).ok, true);
});