import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Trava de escrita entre processos (a tela e a rodada agendada podem gravar ao mesmo tempo).
 * Arquivo `.trava` criado com exclusividade; reentrante dentro do mesmo processo; trava velha (>30 s) é desfeita.
 */
const travasDoProcesso = new Map();
const pausa = new Int32Array(new SharedArrayBuffer(4));

export function comTrava(pasta, fn, { esperaMs = 15000 } = {}) {
  const chave = path.resolve(pasta);
  if (travasDoProcesso.get(chave)) {
    travasDoProcesso.set(chave, travasDoProcesso.get(chave) + 1);
    try { return fn(); } finally { travasDoProcesso.set(chave, travasDoProcesso.get(chave) - 1); }
  }
  fs.mkdirSync(chave, { recursive: true });
  const arquivo = path.join(chave, '.trava');
  const inicio = Date.now();
  for (;;) {
    try {
      fs.writeFileSync(arquivo, `${process.pid} ${new Date().toISOString()}`, { flag: 'wx' });
      break;
    } catch (erro) {
      // No Windows, criar a trava enquanto outro processo a apaga dá EPERM/EBUSY/EACCES: é só esperar a vez.
      if (!['EEXIST', 'EPERM', 'EBUSY', 'EACCES'].includes(erro.code)) throw erro;
      try {
        if (Date.now() - fs.statSync(arquivo).mtimeMs > 30000) { fs.unlinkSync(arquivo); continue; }
      } catch { continue; }
      if (Date.now() - inicio > esperaMs) throw new Error(`Dados ocupados por outro processo há mais de ${esperaMs / 1000} s (${arquivo}).`);
      Atomics.wait(pausa, 0, 0, 20);
    }
  }
  travasDoProcesso.set(chave, 1);
  try {
    return fn();
  } finally {
    travasDoProcesso.delete(chave);
    try { fs.unlinkSync(arquivo); } catch { /* já removida */ }
  }
}

export function novoId(prefixo) {
  return `${prefixo}_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
}

export function agoraISO(relogio = Date.now) {
  return new Date(relogio()).toISOString();
}

export function lerJSON(arquivo, padrao) {
  try {
    return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  } catch (erro) {
    if (erro.code === 'ENOENT') return structuredClone(padrao);
    throw erro;
  }
}

/** Escrita atômica: grava num temporário e renomeia. */
export function gravarJSON(arquivo, dados) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const tmp = `${arquivo}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2));
  // No Windows, renomear sobre um arquivo que outro processo está lendo dá EPERM por instantes: tenta de novo.
  for (let tentativa = 0; ; tentativa += 1) {
    try { fs.renameSync(tmp, arquivo); return; } catch (erro) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(erro.code) || tentativa >= 50) throw erro;
      Atomics.wait(pausa, 0, 0, 20);
    }
  }
}

/**
 * Coleção simples em um arquivo JSON (lista de objetos com id).
 * Adequada ao volume da ferramenta (dezenas de leads por dia).
 */
export class Colecao {
  constructor(pasta, nome, prefixo, relogio = Date.now) {
    this.arquivo = path.join(pasta, `${nome}.json`);
    this.prefixo = prefixo;
    this.relogio = relogio;
  }
  todos() {
    return lerJSON(this.arquivo, []);
  }
  obter(id) {
    return this.todos().find((item) => item.id === id) || null;
  }
  filtrar(fn) {
    return this.todos().filter(fn);
  }
  inserir(dados) {
    return comTrava(path.dirname(this.arquivo), () => {
      const itens = this.todos();
      const agora = agoraISO(this.relogio);
      const item = { ...dados, id: novoId(this.prefixo), criadoEm: agora, atualizadoEm: agora };
      itens.push(item);
      gravarJSON(this.arquivo, itens);
      return item;
    });
  }
  atualizar(id, mudancas) {
    return comTrava(path.dirname(this.arquivo), () => {
      const itens = this.todos();
      const i = itens.findIndex((item) => item.id === id);
      if (i < 0) throw new Error(`não encontrado: ${id}`);
      const novo = typeof mudancas === 'function' ? mudancas(structuredClone(itens[i])) : { ...itens[i], ...mudancas };
      novo.atualizadoEm = agoraISO(this.relogio);
      itens[i] = novo;
      gravarJSON(this.arquivo, itens);
      return novo;
    });
  }
}

/** Arquivo JSONL só de acréscimo. Não existe função de remover ou reescrever. */
export function acrescentarLinha(arquivo, objeto) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  comTrava(path.dirname(arquivo), () => fs.appendFileSync(arquivo, `${JSON.stringify(objeto)}\n`));
}

export function lerLinhas(arquivo) {
  try {
    return fs.readFileSync(arquivo, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch (erro) {
    if (erro.code === 'ENOENT') return [];
    throw erro;
  }
}
