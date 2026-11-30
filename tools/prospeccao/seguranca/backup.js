import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MAGICO = Buffer.from('PRSP1');
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function listar(pasta, base = pasta) {
  const saida = [];
  for (const nome of fs.readdirSync(pasta)) {
    const completo = path.join(pasta, nome);
    const st = fs.statSync(completo);
    if (st.isDirectory()) saida.push(...listar(completo, base));
    else if (!nome.endsWith('.tmp')) saida.push(path.relative(base, completo).split(path.sep).join('/'));
  }
  return saida;
}

/**
 * Cópia de segurança cifrada (AES-256-GCM, chave derivada da frase por scrypt).
 * Observação: `privado.dpapi` continua preso a esta conta do Windows; numa
 * máquina nova o endereço precisa ser digitado de novo em Configurações.
 */
export function criarBackup(pastaDados, destino, frase) {
  if (!frase || frase.length < 10) throw new Error('A frase da cópia precisa ter pelo menos 10 caracteres.');
  const arquivos = {};
  for (const rel of listar(pastaDados)) arquivos[rel] = fs.readFileSync(path.join(pastaDados, rel)).toString('base64');
  const claro = zlib.gzipSync(Buffer.from(JSON.stringify({ versao: 1, criadoEm: new Date().toISOString(), arquivos })));
  const sal = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const chave = crypto.scryptSync(frase, sal, 32, PARAMS);
  const cifra = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const corpo = Buffer.concat([cifra.update(claro), cifra.final()]);
  const tag = cifra.getAuthTag();
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, Buffer.concat([MAGICO, sal, iv, tag, corpo]));
  return { arquivos: Object.keys(arquivos).length, bytes: corpo.length };
}

export function lerBackup(origem, frase) {
  const buf = fs.readFileSync(origem);
  if (!buf.subarray(0, 5).equals(MAGICO)) throw new Error('Arquivo não é uma cópia desta ferramenta.');
  const sal = buf.subarray(5, 21);
  const iv = buf.subarray(21, 33);
  const tag = buf.subarray(33, 49);
  const corpo = buf.subarray(49);
  const chave = crypto.scryptSync(frase, sal, 32, PARAMS);
  const decifra = crypto.createDecipheriv('aes-256-gcm', chave, iv);
  decifra.setAuthTag(tag);
  let claro;
  try {
    claro = Buffer.concat([decifra.update(corpo), decifra.final()]);
  } catch {
    throw new Error('Frase errada ou cópia corrompida.');
  }
  return JSON.parse(zlib.gunzipSync(claro).toString('utf8'));
}

/** Restaura numa pasta vazia (nunca sobrescreve dados existentes). */
export function restaurarBackup(origem, frase, pastaDestino) {
  const conteudo = lerBackup(origem, frase);
  if (fs.existsSync(pastaDestino) && fs.readdirSync(pastaDestino).length) {
    throw new Error('A pasta de destino não está vazia. Restaure numa pasta nova e troque depois.');
  }
  for (const [rel, b64] of Object.entries(conteudo.arquivos)) {
    const alvo = path.resolve(pastaDestino, rel);
    if (!alvo.startsWith(path.resolve(pastaDestino))) throw new Error(`caminho inválido na cópia: ${rel}`);
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.writeFileSync(alvo, Buffer.from(b64, 'base64'));
  }
  return { arquivos: Object.keys(conteudo.arquivos).length };
}
