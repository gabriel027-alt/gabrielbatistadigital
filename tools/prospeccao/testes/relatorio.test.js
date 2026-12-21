import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { montarRelatorio } from '../diagnostico/relatorio.js';
import { lerPerfil, encurtar, procedimentoDaLead } from '../diagnostico/provas.js';
import { dimensoesImagem } from '../previa/gerar.js';

const diag = {
  achados: [
    { id: 'sem-site', etapa: 'encontrar', titulo: 'Não tem página própria', perda: 'A recepção explica tudo do zero.', solucao: 'Landing page com os tratamentos.', vimos: 'Quem procura a clínica cai no WhatsApp.', origem: 'medido' },
    { id: 'whatsapp-sem-mensagem', etapa: 'caminho', titulo: 'Conversa em branco', perda: 'Ninguém escreve.', solucao: 'Cada botão com a mensagem pronta do tratamento ("Oi, quero saber da harmonização").', vimos: 'Você marcou que viu isso.', origem: 'marcado' },
  ],
  perguntas: [{ pergunta: 'Quem pede orçamento e some, alguém chama de novo?' }],
};
const base = { nome: 'Dra. Fulana', usuario: 'drafulana', cidade: 'Contagem', data: '20/12/2026', diag, procedimento: 'clareamento dental' };

test('diagnóstico: título com a busca dela, os pontos e só a prova medida como "O que eu vi"', () => {
  const html = montarRelatorio(base);
  assert.match(html, /Quem pesquisa <span>“clareamento dental em Contagem”<\/span> hoje não chega até você/);
  assert.match(html, /Encontrei 2 pontos/);
  assert.match(html, /<b>O que eu vi<\/b>Quem procura você cai no WhatsApp\./);
  assert.doesNotMatch(html, /Você marcou que viu isso/);
  assert.doesNotMatch(html, /A conta, com os seus números|class="conta"/); // sem números dela, sem conta
  assert.doesNotMatch(html, /1 · A busca/); // sem print nem busca na web, a seção não entra
});

test('diagnóstico: para quem atende sozinha, fala com ela; o exemplo vira o procedimento dela; sem jargão', () => {
  const html = montarRelatorio(base);
  assert.match(html, /Você explica tudo do zero/);
  assert.match(html, /Oi, quero saber sobre clareamento dental/);
  assert.match(html, /Uma página própria com os tratamentos/);
  assert.doesNotMatch(html, /recepção|Landing page|harmonização/);
  assert.match(montarRelatorio({ ...base, temRecepcao: true }), /A recepção explica tudo do zero/);
});

test('diagnóstico: busca, perfil marcado, conta e prévia só quando existem', () => {
  const html = montarRelatorio({
    ...base,
    conta: { perdidos: '4', ticket: 600, mes: 2400, ano: 28800 },
    previa: 'data:image/png;base64,AAA',
    web: { consulta: 'clareamento dental em Contagem', data: '20/12/2026', lista: [{ titulo: 'OdontoFull', dominio: 'odontofull.com.br' }] },
    perfil: { src: 'data:image/png;base64,AAA', dim: { largura: 1000, altura: 800 }, recorte: { x: 100, y: 100, w: 500, h: 400 }, marcas: [{ ids: ['sem-site', 'whatsapp-sem-mensagem'], x: 200, y: 300, w: 100, h: 10 }] },
  });
  assert.match(html, /1 · A busca/);
  assert.match(html, /Você não está nessa lista/);
  assert.match(html, /2 · Quando ela chega no seu perfil/);
  assert.match(html, /<b>1 · 2<\/b><\/span>/); // dois pontos na mesma linha do print dividem a marca
  assert.match(html, /left:20%;top:50%;width:20%;height:2.5%/);
  assert.match(html, /R\$ 2\.400 por mês/);
  assert.match(html, /4 · Como ficaria a sua página/);
  assert.match(html, /não promete resultado/);
});

test('provas: o perfil é marcado só no cabeçalho, nunca na barra do navegador', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-'));
  const ws = { pasta };
  fs.mkdirSync(path.join(pasta, 'previas', 'L1'), { recursive: true });
  const png = Buffer.alloc(32); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1920, 16); png.writeUInt32BE(1080, 20);
  fs.writeFileSync(path.join(pasta, 'previas', 'L1', 'prova-perfil.png'), png);
  const linhas = [
    { x: 1040, y: 114, w: 80, h: 12, texto: 'WhatsApp' }, // favorito do navegador
    { x: 849, y: 183, w: 148, h: 12, texto: 'dranathaliacmenezes' },
    { x: 849, y: 221, w: 193, h: 11, texto: '233 publicações 1612 seguidores' },
    { x: 849, y: 268, w: 80, h: 9, texto: 'Agende sua consaÀta' },
    { x: 849, y: 295, w: 98, h: 10, texto: '@ wa-nV5531B65U322' }, // o OCR erra o wa.me
  ];
  const achados = [{ id: 'sem-site' }, { id: 'link-direto-whatsapp' }, { id: 'perfil-parado' }];
  const p = await lerPerfil(ws, 'L1', achados, { ler: async () => linhas });
  assert.deepEqual(p.marcas.map((m) => [m.y, m.ids]), [[295, ['sem-site', 'link-direto-whatsapp']]]);
  assert.ok(p.recorte.y > 114 && p.recorte.y < 183, 'o recorte começa abaixo da barra do navegador');
  assert.ok(p.recorte.x < 849 && p.recorte.x + p.recorte.w > 1042);
});

test('provas: títulos cortados no fim da palavra, procedimento da bio e tamanho do WebP', () => {
  assert.equal(encurtar('Alexia Silveira Odontologia (Contagem/MG): Telefone, Endereço e Convênios aceitos'), 'Alexia Silveira Odontologia (Contagem/MG): Telefone, Endereço e…');
  assert.equal(encurtar('Curto'), 'Curto');
  assert.equal(procedimentoDaLead({ nicho: 'dentista', instagram: { bio: 'Clareamento dental sem dor' } }), 'clareamento dental');
  assert.equal(procedimentoDaLead({ nicho: 'harmonização facial' }), 'harmonização facial');
  const webp = Buffer.alloc(30); webp.write('RIFF', 0, 'ascii'); webp.write('WEBP', 8, 'ascii'); webp.write('VP8X', 12, 'ascii'); webp.writeUIntLE(1919, 24, 3); webp.writeUIntLE(1079, 27, 3);
  assert.deepEqual(dimensoesImagem(webp), { largura: 1920, altura: 1080 });
});
