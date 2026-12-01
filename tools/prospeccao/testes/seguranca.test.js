import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { procurarSegredos, verificarRepositorio } from '../seguranca/verificar-segredos.js';
import { criarBackup, restaurarBackup, lerBackup } from '../seguranca/backup.js';
import { Pin, MAX_TENTATIVAS } from '../seguranca/pin.js';
import { proteger, desproteger, dpapiDisponivel } from '../seguranca/dpapi.js';
import { Registro } from '../nucleo/registro.js';
import { RAIZ_REPO, RAIZ_FERRAMENTA, pastaDados } from '../nucleo/caminhos.js';
import { pastaTemporaria, AGORA } from './ajuda.js';

const git = (...a) => execFileSync('git', a, { cwd: RAIZ_REPO, encoding: 'utf8' });
// Amostras montadas em tempo de execução, para o próprio arquivo de teste não conter os padrões.
const arroba = '@';
const amostraEmail = `dono${arroba}empresa-real.com`;
const amostraToken = ['sk', 'ant', 'api03', 'A'.repeat(30)].join('-');
const amostraEndereco = ['1234', 'Oak', 'Street'].join(' ');

test('pasta de dados está no .gitignore e nada dela está no Git', () => {
  const dados = path.relative(RAIZ_REPO, path.join(RAIZ_FERRAMENTA, '.dados', 'workspaces', 'x', 'leads.json')).split(path.sep).join('/');
  assert.equal(git('check-ignore', dados).trim(), dados, '.dados/ precisa ser ignorada');
  for (const extra of ['privado.dpapi', 'copia.backup']) {
    const alvo = path.relative(RAIZ_REPO, path.join(RAIZ_FERRAMENTA, extra)).split(path.sep).join('/');
    assert.equal(git('check-ignore', alvo).trim(), alvo);
  }
  const rastreados = git('ls-files', '--', 'tools/prospeccao').split('\n').filter(Boolean);
  const proibidos = rastreados.filter((f) => /(^|\/)\.dados\/|\.dpapi$|\.backup$|registro\.jsonl$|supressao\.jsonl$|seguranca\.json$/.test(f));
  assert.deepEqual(proibidos, []);
  // A pasta de dados em uso fica fora do repositório ou, se dentro, ignorada e sem nada rastreado.
  const rel = path.relative(RAIZ_REPO, pastaDados()).split(path.sep).join('/');
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
    assert.equal(git('ls-files', '--', rel).trim(), '', 'arquivo da pasta de dados no Git');
  }
});

test('verificação de segredos acha e-mail, token e endereço; ignora domínios de exemplo', () => {
  const achados = procurarSegredos([`contato: ${amostraEmail}`, `chave = "${amostraToken}"`, `mora na ${amostraEndereco}`, `teste${arroba}exemplo.test`, `x${arroba}example.com`].join('\n'));
  assert.deepEqual(achados.map((a) => a.tipo), ['email', 'token', 'endereco']);
  assert.ok(!achados.some((a) => a.trecho.includes('empresa-real')), 'o trecho mostrado é mascarado');
  assert.deepEqual(procurarSegredos(`${amostraEmail} // segredos:permitir`), []);
});

test('código da ferramenta (rastreado ou novo) não tem e-mail, endereço nem token', () => {
  assert.deepEqual(verificarRepositorio({ modo: 'rastreados' }), []);
});

test('cópia cifrada: restaura igual, frase errada falha, adulteração falha, não sobrescreve', () => {
  const origem = pastaTemporaria('dados');
  fs.mkdirSync(path.join(origem, 'workspaces', 'a'), { recursive: true });
  fs.writeFileSync(path.join(origem, 'workspaces', 'a', 'leads.json'), '[{"id":"lead_1","empresa":"X"}]');
  fs.writeFileSync(path.join(origem, 'raiz.txt'), 'olá');
  const arquivo = path.join(pastaTemporaria('bk'), 'c.backup');
  criarBackup(origem, arquivo, 'frase longa de teste');
  assert.ok(!fs.readFileSync(arquivo).includes(Buffer.from('empresa')), 'conteúdo não aparece em claro');
  const destino = path.join(pastaTemporaria('rest'), 'nova');
  restaurarBackup(arquivo, 'frase longa de teste', destino);
  assert.equal(fs.readFileSync(path.join(destino, 'workspaces', 'a', 'leads.json'), 'utf8'), '[{"id":"lead_1","empresa":"X"}]');
  assert.equal(fs.readFileSync(path.join(destino, 'raiz.txt'), 'utf8'), 'olá');
  assert.throws(() => lerBackup(arquivo, 'frase errada de teste'), /Frase errada/);
  const buf = fs.readFileSync(arquivo);
  buf[buf.length - 5] ^= 0xff;
  fs.writeFileSync(arquivo, buf);
  assert.throws(() => lerBackup(arquivo, 'frase longa de teste'), /Frase errada ou cópia corrompida/);
  assert.throws(() => restaurarBackup(arquivo, 'x', destino));
  assert.throws(() => criarBackup(origem, arquivo, 'curta'), /10 caracteres/);
});

test('PIN: hash, não texto; bloqueia depois de 5 erros', () => {
  let agora = AGORA;
  const pasta = pastaTemporaria('pin');
  const pin = new Pin(pasta, () => agora);
  assert.throws(() => pin.definir('12'), /6 a 12/);
  pin.definir('482913');
  assert.ok(!fs.readFileSync(path.join(pasta, 'seguranca.json'), 'utf8').includes('482913'));
  assert.equal(pin.conferir('482913').ok, true);
  for (let i = 0; i < MAX_TENTATIVAS; i += 1) assert.equal(pin.conferir('000000').ok, false);
  assert.equal(pin.conferir('482913').motivo, 'bloqueado');
  agora += 6 * 60000;
  assert.equal(pin.conferir('482913').ok, true);
});

test('registro só de acréscimo: alterar ou apagar linha é detectado', () => {
  const pasta = pastaTemporaria('reg');
  const r = new Registro(pasta, () => AGORA);
  r.anotar({ acao: 'a' });
  r.anotar({ acao: 'b', regra: 'x' });
  r.anotar({ acao: 'c' });
  assert.deepEqual(r.verificar(), { ok: true, linhas: 3 });
  const arq = path.join(pasta, 'registro.jsonl');
  const linhas = fs.readFileSync(arq, 'utf8').trim().split('\n');
  fs.writeFileSync(arq, `${[linhas[0], linhas[1].replace('"b"', '"B"'), linhas[2]].join('\n')}\n`);
  assert.equal(r.verificar().ok, false);
  fs.writeFileSync(arq, `${[linhas[0], linhas[2]].join('\n')}\n`);
  assert.equal(r.verificar().ok, false);
});

test('DPAPI do Windows protege e devolve o endereço', { skip: !dpapiDisponivel() }, () => {
  const texto = 'Caixa Postal 1, Cidade Exemplo';
  const cifrado = proteger(texto);
  assert.ok(!cifrado.includes('Caixa'));
  assert.equal(desproteger(cifrado), texto);
});
