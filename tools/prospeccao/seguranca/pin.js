import crypto from 'node:crypto';
import path from 'node:path';
import { lerJSON, gravarJSON } from '../nucleo/armazenamento.js';

const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const MAX_TENTATIVAS = 5;
export const BLOQUEIO_MS = 5 * 60 * 1000;

function derivar(pin, sal) {
  return crypto.scryptSync(String(pin), sal, 32, PARAMS);
}

export function pinValido(pin) {
  return /^\d{6,12}$/.test(String(pin));
}

/** PIN por workspace, guardado como hash scrypt. Nunca em texto. */
export class Pin {
  constructor(pasta, relogio = Date.now) {
    this.arquivo = path.join(pasta, 'seguranca.json');
    this.relogio = relogio;
  }
  estado() {
    return lerJSON(this.arquivo, { hash: null, sal: null, falhas: 0, bloqueadoAte: 0 });
  }
  definido() {
    return Boolean(this.estado().hash);
  }
  definir(pin) {
    if (!pinValido(pin)) throw new Error('O PIN precisa ter de 6 a 12 números.');
    const sal = crypto.randomBytes(16);
    gravarJSON(this.arquivo, { hash: derivar(pin, sal).toString('hex'), sal: sal.toString('hex'), falhas: 0, bloqueadoAte: 0 });
  }
  /** @returns {{ok:boolean, motivo?:string, esperarMs?:number}} */
  conferir(pin) {
    const e = this.estado();
    if (!e.hash) return { ok: false, motivo: 'sem-pin' };
    const agora = this.relogio();
    if (e.bloqueadoAte > agora) return { ok: false, motivo: 'bloqueado', esperarMs: e.bloqueadoAte - agora };
    const ok = crypto.timingSafeEqual(derivar(pin ?? '', Buffer.from(e.sal, 'hex')), Buffer.from(e.hash, 'hex'));
    if (ok) {
      gravarJSON(this.arquivo, { ...e, falhas: 0, bloqueadoAte: 0 });
      return { ok: true };
    }
    const falhas = e.falhas + 1;
    const bloqueadoAte = falhas >= MAX_TENTATIVAS ? agora + BLOQUEIO_MS : 0;
    gravarJSON(this.arquivo, { ...e, falhas: bloqueadoAte ? 0 : falhas, bloqueadoAte });
    return { ok: false, motivo: bloqueadoAte ? 'bloqueado' : 'errado' };
  }
}
