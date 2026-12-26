import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { lerZipEmFluxo, campos, filtrarEstabelecimento, escolherDoDia, varrerMes } from '../busca/cnpj-novos.js';

/** Monta um .zip de uma entrada só, como os da Receita (cabeçalho local + deflate). */
function zip(nome, texto) {
  const dados = zlib.deflateRawSync(Buffer.from(texto, 'latin1'));
  const cab = Buffer.alloc(30);
  cab.writeUInt32LE(0x04034b50, 0); cab.writeUInt16LE(20, 4); cab.writeUInt16LE(8, 6); cab.writeUInt16LE(8, 8);
  cab.writeUInt16LE(Buffer.byteLength(nome), 26); cab.writeUInt16LE(0, 28);
  const lixoDoFim = Buffer.from('PK\x01\x02 diretório central');
  return Buffer.concat([cab, Buffer.from(nome), dados, lixoDoFim]);
}
/** Entrega em pedaços pequenos, como a rede. */
const fluxo = (buf, t = 7) => Readable.from(Array.from({ length: Math.ceil(buf.length / t) }, (_, i) => buf.subarray(i * t, i * t + t)));

const cel = '9' + '1'.repeat(8);
const linha = (o = {}) => {
  const f = Array(30).fill('');
  Object.assign(f, { 0: '12345678', 1: '0001', 2: '90', 3: '1', 4: 'STUDIO VIVA', 5: '02', 10: '20261115', 11: '9313100', 13: 'RUA', 14: 'DAS FLORES', 15: '10', 17: 'CENTRO', 18: '39400000', 19: 'MG', 20: '4865', 21: '38', 22: cel, 27: 'CONTATO@VIVA.TEST' }, o);
  return f.map((x) => `"${x}"`).join(';');
};

test('lê o zip em fluxo, linha por linha, com acento latin1 e lixo no fim', async () => {
  const lidas = [];
  const n = await lerZipEmFluxo(fluxo(zip('x.csv', '"1";"SÃO JOÃO"\r\n"2";"OUTRA"\n')), (l) => lidas.push(campos(l)));
  assert.equal(n, 2);
  assert.deepEqual(lidas[0], ['1', 'SÃO JOÃO']);
});

test('filtra: ativo, matriz, MG, CNAE do nicho, aberto há pouco; celular só se for celular', () => {
  const municipios = new Map([['4865', 'MONTES CLAROS']]);
  const ok = filtrarEstabelecimento(campos(linha()), { desde: '20261001', municipios });
  assert.equal(ok.cidade, 'MONTES CLAROS');
  assert.equal(ok.celular, '38' + cel);
  assert.equal(ok.email, 'contato@viva.test');
  assert.equal(ok.abertura, '15/11/2026');
  assert.equal(filtrarEstabelecimento(campos(linha({ 3: '2' })), { desde: '20261001' }), null, 'filial é rede');
  assert.equal(filtrarEstabelecimento(campos(linha({ 5: '08' })), { desde: '20261001' }), null, 'baixada');
  assert.equal(filtrarEstabelecimento(campos(linha({ 19: 'SP' })), { desde: '20261001' }), null);
  assert.equal(filtrarEstabelecimento(campos(linha({ 11: '4711302' })), { desde: '20261001' }), null);
  assert.equal(filtrarEstabelecimento(campos(linha({ 10: '20200101' })), { desde: '20261001' }), null, 'antiga');
  const oito = filtrarEstabelecimento(campos(linha({ 22: '8' + '7'.repeat(7) })), { desde: '20261001' });
  assert.equal(oito.celular, '38' + '98' + '7'.repeat(7), 'celular gravado com 8 dígitos ganha o 9');
  const fixo = filtrarEstabelecimento(campos(linha({ 22: '32211234' })), { desde: '20261001' });
  assert.equal(fixo.celular, null);
  assert.equal(fixo.temFixo, true);
});

test('escolhe do dia: cidade pedida, celular e nome primeiro, sem repetir', () => {
  const a = [
    { cnpj: '1', cidade: 'MONTES CLAROS', celular: null, nome: 'A', aberturaIso: '2026-11-20' },
    { cnpj: '2', cidade: 'MONTES CLAROS', celular: 'x', nome: 'B', aberturaIso: '2026-10-01' },
    { cnpj: '3', cidade: 'DIVINOPOLIS', celular: 'x', nome: 'C', aberturaIso: '2026-11-30' },
    { cnpj: '4', cidade: 'MONTES CLAROS', celular: 'x', nome: null, aberturaIso: '2026-11-30' },
  ];
  assert.deepEqual(escolherDoDia(a, { cidades: ['Montes Claros'], max: 3 }).map((e) => e.cnpj), ['2', '4', '1']);
  assert.deepEqual(escolherDoDia(a, { cidades: ['Divinópolis'], ja: new Set(['3']) }), []);
});

test('varre o mês: municípios + 10 arquivos, conta os achados', async () => {
  const arquivos = { '2026-12/Municipios.zip': zip('m.csv', '"4865";"MONTES CLAROS"\n') };
  for (let i = 0; i < 10; i += 1) arquivos[`2026-12/Estabelecimentos${i}.zip`] = zip('e.csv', i === 3 ? `${linha()}\n${linha({ 0: '99999999', 11: '1111111' })}\n` : `${linha({ 5: '08' })}\n`);
  const progresso = [];
  const r = await varrerMes({ mes: '2026-12', dias: 90, abrir: (n) => fluxo(arquivos[n], 4096), aoProgresso: (n, l, a) => progresso.push([n, l, a]) });
  assert.equal(r.desde, '20260902');
  assert.equal(r.achados.length, 1);
  assert.equal(r.achados[0].cidade, 'MONTES CLAROS');
  assert.equal(progresso.length, 10);
});

test('arquivo que cai tenta de novo; retomada pula os arquivos já lidos', async () => {
  const arquivos = { '2026-12/Municipios.zip': zip('m.csv', '"4865";"MONTES CLAROS"\n') };
  for (let i = 0; i < 10; i += 1) arquivos[`2026-12/Estabelecimentos${i}.zip`] = zip('e.csv', `${linha({ 0: String(10000000 + i) })}\n`);
  let quedas = 0;
  const abrir = (n) => {
    if (n.endsWith('Estabelecimentos6.zip') && quedas === 0) { quedas += 1; return Readable.from((async function* () { yield arquivos[n].subarray(0, 40); throw new Error('Premature close'); })()); }
    return fluxo(arquivos[n], 4096);
  };
  const salvos = [];
  const r = await varrerMes({ mes: '2026-12', abrir, esperaMs: 1, aoTerminarArquivo: (p) => salvos.push(p.feitos.length) });
  assert.equal(r.achados.length, 10, 'sem duplicar o arquivo que caiu');
  assert.equal(salvos.at(-1), 10);
  const abertos = [];
  const r2 = await varrerMes({ mes: '2026-12', abrir: (n) => { abertos.push(n); return fluxo(arquivos[n], 4096); }, parcial: { mes: '2026-12', desde: '20260902', feitos: [0, 1, 2, 3, 4, 5], achados: r.achados.slice(0, 6) } });
  assert.equal(r2.achados.length, 10);
  assert.equal(abertos.filter((n) => n.includes('Estabelecimentos')).length, 4);
});