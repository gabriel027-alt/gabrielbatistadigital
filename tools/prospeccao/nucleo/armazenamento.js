import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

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
  fs.renameSync(tmp, arquivo);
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
    const itens = this.todos();
    const agora = agoraISO(this.relogio);
    const item = { ...dados, id: novoId(this.prefixo), criadoEm: agora, atualizadoEm: agora };
    itens.push(item);
    gravarJSON(this.arquivo, itens);
    return item;
  }
  atualizar(id, mudancas) {
    const itens = this.todos();
    const i = itens.findIndex((item) => item.id === id);
    if (i < 0) throw new Error(`não encontrado: ${id}`);
    const novo = typeof mudancas === 'function' ? mudancas(structuredClone(itens[i])) : { ...itens[i], ...mudancas };
    novo.atualizadoEm = agoraISO(this.relogio);
    itens[i] = novo;
    gravarJSON(this.arquivo, itens);
    return novo;
  }
}

/** Arquivo JSONL só de acréscimo. Não existe função de remover ou reescrever. */
export function acrescentarLinha(arquivo, objeto) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.appendFileSync(arquivo, `${JSON.stringify(objeto)}\n`);
}

export function lerLinhas(arquivo) {
  try {
    return fs.readFileSync(arquivo, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch (erro) {
    if (erro.code === 'ENOENT') return [];
    throw erro;
  }
}
