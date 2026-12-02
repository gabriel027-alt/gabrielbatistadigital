import crypto from 'node:crypto';
import path from 'node:path';
import { acrescentarLinha, lerLinhas, agoraISO, comTrava } from './armazenamento.js';

/**
 * Registro só de acréscimo com cadeia de hash: cada linha guarda o hash da anterior.
 * Apagar ou editar uma linha quebra a cadeia, e `verificar()` aponta onde.
 */
export class Registro {
  constructor(pasta, relogio = Date.now) {
    this.arquivo = path.join(pasta, 'registro.jsonl');
    this.relogio = relogio;
  }

  static hash(entrada) {
    const { hash, ...resto } = entrada;
    return crypto.createHash('sha256').update(JSON.stringify(resto)).digest('hex');
  }

  ler() {
    return lerLinhas(this.arquivo);
  }

  /** @param {{acao:string, regra?:string, ator?:string, alvo?:string, detalhe?:any}} evento */
  anotar(evento) {
    // Ler a última linha e acrescentar a nova sob a mesma trava: a cadeia não se parte com dois processos.
    return comTrava(path.dirname(this.arquivo), () => this._anotar(evento));
  }

  _anotar(evento) {
    const linhas = this.ler();
    const anterior = linhas.at(-1);
    const entrada = {
      seq: linhas.length + 1,
      data: agoraISO(this.relogio),
      acao: evento.acao,
      regra: evento.regra || null,
      ator: evento.ator || 'sistema',
      alvo: evento.alvo || null,
      detalhe: evento.detalhe ?? null,
      hashAnterior: anterior ? anterior.hash : 'inicio',
    };
    entrada.hash = Registro.hash(entrada);
    acrescentarLinha(this.arquivo, entrada);
    return entrada;
  }

  verificar() {
    const linhas = this.ler();
    let anterior = 'inicio';
    for (const [i, linha] of linhas.entries()) {
      if (linha.seq !== i + 1) return { ok: false, linha: i + 1, motivo: 'sequência quebrada' };
      if (linha.hashAnterior !== anterior) return { ok: false, linha: i + 1, motivo: 'cadeia quebrada' };
      if (Registro.hash(linha) !== linha.hash) return { ok: false, linha: i + 1, motivo: 'linha alterada' };
      anterior = linha.hash;
    }
    return { ok: true, linhas: linhas.length };
  }
}
