import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dadosDoLead, montarPaginaClinica, iniciais, areaDoNicho, fraseDaBio, coresDaMarca } from '../previa/modelo-clinica.js';
import { gerarPrevia, salvarFotoPrevia } from '../previa/gerar.js';
import { criarWsTeste } from './ajuda.js';

const NUM = '5531955556666'; // segredos:permitir

function leadFicticio(extra = {}) {
  return { canal: 'whatsapp', contatoNome: 'Dra. Lua Prado', cidade: 'Belo Horizonte', regiao: 'MG', nicho: 'lipo de papada',
    instagram: { usuario: 'dra.lua', bioTexto: 'Harmonização facial | preenchimento labial' }, whatsapp: { numero: NUM }, ...extra };
}

test('prévia: o procedimento do anúncio vem primeiro, depois os da bio, no máximo 4', () => {
  const d = dadosDoLead(leadFicticio());
  assert.deepEqual(d.procedimentos.map((p) => p.titulo).slice(0, 2), ['Lipo de papada', 'Preenchimento com ácido hialurônico']);
  assert.equal(d.procedimentos.length, 4);
  assert.equal(d.rotulo, 'Harmonização facial');
  assert.equal(areaDoNicho('dentista estético'), 'odonto');
  assert.equal(areaDoNicho('cirurgia plástica'), 'cirurgia');
  assert.equal(iniciais('Dra. Lua de Prado'), 'LP');
});

test('prévia: contato curto ("Dra. Lua") usa o nome completo do lead na página', () => {
  assert.equal(dadosDoLead(leadFicticio({ contatoNome: 'Dra. Lua', empresa: 'Dra. Lua Prado' })).nome, 'Dra. Lua Prado');
  assert.equal(dadosDoLead(leadFicticio({ contatoNome: 'Dra. Lua', empresa: 'Clínica Sol' })).nome, 'Dra. Lua');
});

test('prévia: cidade "a confirmar" sai limpa; página sem promessa e com aviso de prévia', () => {
  const d = dadosDoLead(leadFicticio({ cidade: 'Belo Horizonte, a confirmar' }));
  assert.equal(d.cidade, 'Belo Horizonte');
  const html = montarPaginaClinica(d, { previa: true });
  assert.match(html, /Prévia · Gabriel Batista Digital/);
  assert.match(html, new RegExp(`wa\\.me/${NUM}`));
  assert.match(html, /Harmonização facial · Belo Horizonte/);
  assert.match(html, /Avaliação com <b>Dra\. Lua Prado<\/b>/);
  assert.match(html, /<em>em Belo Horizonte<\/em>/);
  assert.doesNotMatch(html, /border-radius:999px 999px/);
  assert.doesNotMatch(html, /melhor|garant|antes e depois/i);
  assert.doesNotMatch(montarPaginaClinica(d), /Prévia ·/);
});

test('prévia: com recepção, não promete falar direto com a doutora', () => {
  const html = montarPaginaClinica(dadosDoLead(leadFicticio({ secretaria: true })));
  assert.doesNotMatch(html, /direto com/);
  assert.match(html, /no horário de atendimento/);
});

test('prévia: frase de destaque vem da bio (com vírgula), da mão do Gabriel, e nunca com superlativo', () => {
  assert.equal(fraseDaBio('Harmonização | Lipo de Papada · Realçando contornos, preservando sua essência · Agende sua consulta'), 'Realçando contornos, preservando sua essência');
  assert.equal(fraseDaBio('Cirurgião dentista · wa.me na bio'), '');
  assert.equal(fraseDaBio('A melhor clínica, referência em BH'), '');
  assert.equal(dadosDoLead(leadFicticio({ previaFrase: 'Cuidado, técnica e naturalidade' })).frase, 'Cuidado, técnica e naturalidade');
  assert.equal(dadosDoLead(leadFicticio({ previaFrase: 'O melhor resultado, garantido' })).frase, '');
  assert.equal(dadosDoLead(leadFicticio({ contatoNome: 'Dr. Sebastião', empresa: 'Dr. Sebastião Pereira', instagram: { nomePerfil: 'DR. SEBASTIÃO PEREIRA • ARARAQUARA, SP' } })).nome, 'Dr. Sebastião Pereira');
});

test('prévia: a foto colada entra na página; sem foto, as iniciais', async () => {
  const ws = criarWsTeste();
  const lead = ws.leads.inserir(leadFicticio({ estado: 'enviado' }));
  const pagina = { setContent: async () => {}, addStyleTag: async () => {}, close: async () => {}, screenshot: async ({ path: p }) => fs.writeFileSync(p, 'png') };
  const navegador = { newPage: async () => pagina };
  let r = await gerarPrevia(ws, lead.id, { navegador });
  assert.match(fs.readFileSync(r.html, 'utf8'), /class="monograma"/);
  assert.equal(ws.leads.obter(lead.id).previa.comFoto, false);
  salvarFotoPrevia(ws, lead.id, 'data:image/jpeg;base64,/9j/AAAA');
  r = await gerarPrevia(ws, lead.id, { navegador });
  assert.match(fs.readFileSync(r.html, 'utf8'), /<img src="data:image\/jpeg;base64,\/9j\/AAAA"/);
  assert.equal(ws.leads.obter(lead.id).previa.comFoto, true);
  assert.throws(() => salvarFotoPrevia(ws, lead.id, 'data:text/html;base64,AAAA'), /Foto inválida/);
});

test('prévia: grava o HTML, as imagens da primeira tela e a marca no lead', async () => {
  const ws = criarWsTeste();
  const lead = ws.leads.inserir(leadFicticio({ empresa: 'Dra. Lua Prado', estado: 'enviado' }));
  const fotos = [];
  const pagina = { setContent: async () => {}, addStyleTag: async () => {}, close: async () => {},
    screenshot: async ({ path: p }) => { fotos.push(path.basename(p)); fs.writeFileSync(p, 'png'); } };
  const navegador = { newPage: async () => pagina };
  const r = await gerarPrevia(ws, lead.id, { navegador });
  assert.deepEqual(fotos, ['previa-celular.png', 'previa-pc.png']);
  assert.ok(fs.existsSync(r.html));
  assert.equal(ws.leads.obter(lead.id).previa.arquivos.celular, 'previa-celular.png');
  await assert.rejects(gerarPrevia(ws, ws.leads.inserir(leadFicticio({ cidade: '' })).id, { navegador }), /cidade/);
});

test('nota: muitas avaliações no Google e nenhum site é dor alta e qualifica', async () => {
  const { pontuar, qualificar } = await import('../busca/pontuacao.js');
  const achados = [{ codigo: 'sem-site', rotulo: 'Sem site próprio' }];
  const com = pontuar({ achados, sinais: { google: { avaliacoes: 87, nota: 4.9 } } });
  const sem = pontuar({ achados, sinais: { google: { avaliacoes: 12 } } });
  assert.equal(com.nota - sem.nota, 20);
  assert.ok(com.motivos.some((m) => /87 avaliações, nota 4.9/.test(m.motivo) && m.nivel === 'alto'));
  assert.ok(qualificar({ achados, sinais: { google: { avaliacoes: 87 } } }).dores.includes('google-avaliacoes-sem-site'));
  assert.ok(!pontuar({ achados: [], sinais: { google: { avaliacoes: 87 } } }).motivos.some((m) => /Google e nenhum site/.test(m.motivo)));
});

test('nota: anotar as avaliações do Google à mão recalcula o lead', async () => {
  const { anotarGoogle } = await import('../busca/anuncio.js');
  const ws = criarWsTeste();
  const lead = ws.leads.inserir(leadFicticio({ estado: 'analisado' }));
  const r = anotarGoogle(ws, lead.id, { avaliacoes: '1.024', nota: '4,8' });
  assert.deepEqual({ ...ws.leads.obter(lead.id).google, conferidoEm: undefined }, { avaliacoes: 1024, nota: 4.8, conferidoEm: undefined });
  assert.equal(typeof r.nota, 'number');
  anotarGoogle(ws, lead.id, { avaliacoes: '' });
  assert.equal(ws.leads.obter(lead.id).google, null);
});
test('prévia: a leitura do print (previaMarca) troca procedimentos, cores, rótulo e frase', () => {
  const lead = { nicho: 'biomédica esteta', cidade: 'Viana', contatoNome: 'Dra. Fulana Souza', instagram: { usuario: 'drafulana' },
    previaMarca: { rotulo: 'Biomédica esteta', frase: 'Cuidando de pele e autoestima', cores: { fundo: '#f2eeeb', destaque: '#cba041', escuro: '#1d1a17' },
      procedimentos: [{ titulo: 'Enzimas', descricao: 'Com indicação na avaliação.' }, { titulo: 'Vasinhos' }] } };
  const d = dadosDoLead(lead);
  assert.deepEqual(d.procedimentos.map((p) => p.titulo), ['Enzimas', 'Vasinhos']);
  assert.equal(d.rotulo, 'Biomédica esteta');
  assert.equal(d.frase, 'Cuidando de pele e autoestima');
  const html = montarPaginaClinica(d, { previa: true });
  assert.match(html, /--accent:#cba041/);
  assert.match(html, /--bg:#f2eeeb/);
});

test('prévia: cores do perfil só valem em #rrggbb e frase com promessa é ignorada', () => {
  assert.deepEqual(coresDaMarca({ destaque: 'red', escuro: '#12345', fundo: 'url(x)' }), {});
  assert.deepEqual(coresDaMarca(null), {});
  const d = dadosDoLead({ nicho: 'estética', cidade: 'BH', contatoNome: 'Dra. Fulana', previaMarca: { frase: 'O melhor resultado garantido' } });
  assert.notEqual(d.frase, 'O melhor resultado garantido');
});