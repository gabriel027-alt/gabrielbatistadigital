import { test } from 'node:test';
import assert from 'node:assert/strict';
import { executarBusca, conferirInstagram } from '../busca/buscar.js';
import { criarRascunhoModelo, anotarElogio, marcarSecretaria } from '../escrita/rascunhos.js';
import { revisarCopy } from '../qualidade/copy.js';
import { revisarEstilo } from '../qualidade/estilo.js';
import { criarWsTeste } from './ajuda.js';

const NUM = '5531944443333'; // segredos:permitir
const ddg = (url, titulo, trecho) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho}</a></div>`;
const mensagem = (r, p) => r.frases.filter((f) => f.paragrafo === p).map((f) => f.texto).join(' ');

async function leadSemSite() {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, { nicho: 'cirurgia plástica', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] },
    { buscar: async () => ({ ok: true, text: async () => ddg('https://www.instagram.com/dra.lua/', 'Dra. Lua Prado (@dra.lua)', '20 mil seguidores') }), pausa: 0 });
  const id = busca.leadIds[0];
  await conferirInstagram(ws, id, { linkBio: `https://wa.me/${NUM}`, bioTexto: 'Cirurgiã plástica em BH. Agendamentos pelo WhatsApp', seguidores: '20000' }, { analisar: async () => { throw new Error('não deveria medir'); } });
  ws.leads.atualizar(id, { empresa: 'Dra. Lua Prado', empresaConferida: true });
  anotarElogio(ws, id, '', { opcoes: ['explica'] });
  return { ws, id };
}

test('sem secretária: a 2ª mensagem é a curiosidade; a dor fica para depois da resposta', async () => {
  const { ws, id } = await leadSemSite();
  const r = criarRascunhoModelo(ws, id);
  assert.doesNotMatch(mensagem(r, 1), /Escrevo para avisar/);
  // Sem site e com Instagram: a pergunta do Google (textos v14, 11/12/2026).
  assert.match(mensagem(r, 1), /^Uma curiosidade: hoje quem pesquisa cirurgia plástica em Belo Horizonte no Google consegue chegar até você, ou os pacientes novos vêm só pelo Instagram\?/);
  // As mensagens da recepção ficam prontas, caso a equipe responda; sem bloqueio de copy ou estilo.
  assert.match(r.recepcao.map((f) => f.texto).join(' '), /^Na verdade não sou paciente.*Escrevo para avisar uma coisa que notei: .*passar isso para a Dra\. Lua/);
  const comoUma = { ...r, frases: [...r.frases.filter((f) => f.paragrafo === 0), ...r.recepcao.map((f) => ({ ...f, paragrafo: 1 }))] };
  const bloqueios = [...revisarCopy(comoUma), ...revisarEstilo(comoUma)].filter((p) => p.severidade === 'bloqueio');
  assert.deepEqual(bloqueios, []);
});

test('com secretária: a 2ª mensagem traz a dor como aviso útil e pede para repassar à médica', async () => {
  const { ws, id } = await leadSemSite();
  criarRascunhoModelo(ws, id);
  const r = marcarSecretaria(ws, id, true);
  assert.ok(r, 'o rascunho pronto do modelo é reescrito');
  assert.equal(ws.leads.obter(id).secretaria, true);
  const m2 = mensagem(r, 1);
  assert.match(m2, /^Na verdade não sou paciente, trabalho com páginas e divulgação para clínicas\. Escrevo para avisar uma coisa que notei: /);
  assert.match(m2, /Você consegue passar isso para a Dra\. Lua ou para quem cuida do Instagram\?/);
  assert.match(m2, /é só me dizer que eu não escrevo mais\.$/);
  const dor = r.frases.find((f) => f.paragrafo === 1 && f.tipo === 'fato');
  assert.ok(dor.provaIds.length, 'a dor leva a prova');
  assert.ok(r.frases.some((f) => f.paragrafo === 2 && f.tipo === 'oferta'), 'a oferta só depois da resposta');
  const bloqueios = [...revisarCopy(r), ...revisarEstilo(r)].filter((p) => p.severidade === 'bloqueio');
  assert.deepEqual(bloqueios, []);
  // Desmarcar volta à curiosidade.
  const r2 = marcarSecretaria(ws, id, false);
  assert.doesNotMatch(mensagem(r2, 1), /Escrevo para avisar/);
});
