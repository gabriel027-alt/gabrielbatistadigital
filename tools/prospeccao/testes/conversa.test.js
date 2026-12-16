import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOMENTOS, ETAPAS, sugerir, falaPara, normalizar, salvarResposta, respostasProprias, apagarResposta } from '../nucleo/conversa.js';
import { montarPedido, pedirIA, SISTEMA } from '../escrita/copiloto-ia.js';
import { preencher, textoDoToque } from '../nucleo/sequencia.js';
import { criarWsTeste } from './ajuda.js';

const lead = { id: 'lead_t1', canal: 'whatsapp', contatoNome: 'Dra. Lua', cidade: 'Montes Claros', nicho: 'harmonização facial', roteiro: { secretariaNome: 'Larissa', dor: 'O perfil no Google não tem site.' } };

test('copiloto: cada momento tem etapa válida, fala e palavras; ids únicos', () => {
  const ids = new Set();
  for (const m of MOMENTOS) {
    assert.ok(ETAPAS[m.etapa], m.id);
    assert.ok(m.fala && m.quando && m.palavras?.length, m.id);
    assert.ok(!ids.has(m.id), m.id);
    ids.add(m.id);
    // Nunca promessa de resultado.
    assert.doesNotMatch(m.fala, /garanto (mais|que vai)|vai (dobrar|triplicar)/i, m.id);
  }
  // As etapas pedidas pelo Gabriel existem: só recepção, transferido para gestor/dono e marketing.
  for (const e of ['recepcao', 'transferido', 'marketing', 'doutora', 'fechamento', 'qualquer']) assert.ok(MOMENTOS.some((m) => m.etapa === e), e);
});

test('copiloto: acha a fala pelo que a pessoa disse, com ou sem acento', () => {
  assert.equal(sugerir('Ela não atende esse tipo de ligação, não fala com vendedor')[0].id, 'rec-nao-atende');
  assert.equal(sugerir('manda pelo whats que eu repasso')[0].id, 'rec-whats');
  assert.equal(sugerir('A doutora está em atendimento agora')[0].id, 'rec-ocupada');
  assert.equal(sugerir('quanto custa?', { etapa: 'fechamento' })[0].id, 'fec-preco');
  assert.equal(sugerir('quanto custa?', { etapa: 'recepcao' })[0].id, 'rec-preco');
  assert.equal(sugerir('vou te passar para o gestor, um momento')[0].id, 'rec-transferir');
  assert.equal(sugerir('isso tem mensalidade?')[0].id, 'fec-mensalidade');
  assert.deepEqual(sugerir(''), []);
  assert.equal(normalizar('Não está!'), 'nao esta');
});

test('copiloto: a fala sai preenchida para o lead, e no masculino para "Dr."', () => {
  const f = falaPara(MOMENTOS.find((m) => m.id === 'rec-abertura'), lead);
  assert.match(f, /recepção da Dra\. Lua/);
  assert.match(f, /Notei que o perfil no Google não tem site\./);
  assert.doesNotMatch(falaPara(MOMENTOS.find((m) => m.id === 'rec-site'), lead), /\{cidade\}|\{nicho\}/);
  const dr = { ...lead, contatoNome: 'Dr. Paulo' };
  assert.match(falaPara(MOMENTOS.find((m) => m.id === 'rec-abertura'), dr), /recepção do Dr\. Paulo.*para ele/);
  assert.match(falaPara(MOMENTOS.find((m) => m.id === 'rec-assunto'), dr), /como o Dr\. Paulo aparece/);
  assert.match(textoDoToque({ ...dr, secretaria: true }, 'ligacao'), /recepção do Dr\. Paulo/);
  assert.equal(preencher('com a {nome}', { contatoNome: 'Dra. Ana' }), 'com a Dra. Ana');
});

test('copiloto: respostas próprias são salvas no workspace, aparecem primeiro na busca e podem ser apagadas', () => {
  const ws = criarWsTeste();
  assert.throws(() => salvarResposta(ws, { quando: '', fala: 'x' }));
  const r = salvarResposta(ws, { etapa: 'transferido', quando: 'A doutora só decide com o marido', fala: 'Então vamos marcar com os dois, {nome}?', palavras: 'marido, decide junto' });
  assert.equal(respostasProprias(ws).length, 1);
  const achou = sugerir('ela só decide com o marido', { proprias: respostasProprias(ws) });
  assert.equal(achou[0].id, r.id);
  assert.match(falaPara(achou[0], lead), /com os dois, Dra\. Lua\?/);
  apagarResposta(ws, r.id);
  assert.equal(respostasProprias(ws).length, 0);
});

test('copiloto IA: o pedido leva só o mínimo do lead, as regras e a voz; nada de telefone', async () => {
  const comNumero = { ...lead, whatsapp: { numero: ['55', '38', '99999', '0000'].join('') } };
  const pedido = montarPedido({ lead: comNumero, etapa: 'recepcao', disse: 'ela não fala com vendedor' });
  assert.match(pedido, /Dra\. Lua, em Montes Claros/);
  assert.match(pedido, /Larissa/);
  assert.match(pedido, /ela não fala com vendedor/);
  assert.doesNotMatch(pedido, /99999/);
  assert.match(SISTEMA, /Nunca prometer resultado/);
  assert.match(SISTEMA, /R\$ 1\.497/);

  const ws = criarWsTeste();
  let recebido;
  const texto = await pedirIA({ ws, lead: comNumero, etapa: 'recepcao', disse: 'não temos interesse', proprias: [], executar: async (a) => { recebido = a; return '1. A\n2. B\n3. C\n'; } });
  assert.equal(texto, '1. A\n2. B\n3. C');
  assert.match(recebido.pedido, /não temos interesse/);
  await assert.rejects(pedirIA({ ws, lead, disse: '  ', executar: async () => 'x' }), /Escreva o que a pessoa disse/);
});
