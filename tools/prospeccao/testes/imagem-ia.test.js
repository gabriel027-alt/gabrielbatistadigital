import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pedidoPermitido, imagensNovas } from '../previa/imagem-ia.js';
import { dadosDoLead, montarPaginaClinica } from '../previa/modelo-clinica.js';
import { dimensoesImagem } from '../previa/gerar.js';

test('imagem IA: só ambiente, nunca o rosto de uma pessoa real', () => {
  assert.equal(pedidoPermitido('Sala de estética creme e dourado, luz da manhã.'), true);
  assert.equal(pedidoPermitido('Retrato da Dra. Fulana sorrindo'), false);
  assert.equal(pedidoPermitido('uma mulher parecida com a doutora'), false);
  assert.equal(pedidoPermitido(''), false);
});

test('imagem IA: pega só a imagem criada depois do pedido', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-img-'));
  const sub = path.join(dir, 'sessao'); fs.mkdirSync(sub);
  const velha = path.join(sub, 'a.png'); fs.writeFileSync(velha, 'x');
  const antes = Date.now() - 60_000; fs.utimesSync(velha, antes / 1000, antes / 1000);
  const desde = Date.now() - 1000;
  const nova = path.join(sub, 'b.png'); fs.writeFileSync(nova, 'y');
  fs.writeFileSync(path.join(sub, 'nota.txt'), 'z');
  assert.deepEqual(imagensNovas(desde, dir), [nova]);
  assert.deepEqual(imagensNovas(desde, path.join(dir, 'nao-existe')), []);
});

test('prévia: a imagem de ambiente vai no topo e a foto real em "Quem atende"', () => {
  const d = { ...dadosDoLead({ nicho: 'estética', cidade: 'BH', contatoNome: 'Dra. Fulana Souza' }), foto: 'data:image/png;base64,FOTO', ambiente: 'data:image/png;base64,AMB' };
  const html = montarPaginaClinica(d, { previa: true });
  assert.match(html, /<figure class="foto"><img src="data:image\/png;base64,AMB"/);
  assert.match(html, /<div class="ft"><img src="data:image\/png;base64,FOTO"/);
});
test('prévia: foto nítida da pessoa vai no topo e o ambiente vai para o fundo da faixa escura', () => {
  const d = { ...dadosDoLead({ nicho: 'dentista', cidade: 'Contagem', contatoNome: 'Dra. Fulana Souza' }), foto: 'data:image/png;base64,FOTO', ambiente: 'data:image/png;base64,AMB', fotoNitida: true };
  const html = montarPaginaClinica(d, { previa: true });
  assert.match(html, /<figure class="foto pessoa"><img src="data:image\/png;base64,FOTO"/);
  assert.match(html, /class="banda" id="contato" style="background-image:[^"]*AMB/);
  assert.match(html, /<p class="quem"><span>Avaliação com/); // sem miniatura repetida
});

test('prévia: lê largura e altura de PNG e JPEG pelo cabeçalho', () => {
  const png = Buffer.alloc(24); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(600, 16); png.writeUInt32BE(750, 20);
  assert.deepEqual(dimensoesImagem(png), { largura: 600, altura: 750 });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0xc6, 0x02, 0x38, 0x03, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(dimensoesImagem(jpg), { altura: 710, largura: 568 });
  assert.equal(dimensoesImagem(Buffer.from('nada')), null);
});