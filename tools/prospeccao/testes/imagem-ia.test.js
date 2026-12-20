import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pedidoPermitido, imagensNovas } from '../previa/imagem-ia.js';
import { dadosDoLead, montarPaginaClinica } from '../previa/modelo-clinica.js';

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