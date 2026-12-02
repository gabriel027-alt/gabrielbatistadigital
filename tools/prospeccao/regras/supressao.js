import path from 'node:path';
import { acrescentarLinha, lerLinhas, agoraISO, comTrava } from '../nucleo/armazenamento.js';

/**
 * Lista de supressão permanente. Só acréscimo: não existe função de remover.
 * Quem disse "no" (ou pediu para sair) nunca mais recebe nada, nem de outro endereço do mesmo domínio
 * quando o motivo for de domínio.
 */
export class Supressao {
  constructor(pasta, relogio = Date.now) {
    this.arquivo = path.join(pasta, 'supressao.jsonl');
    this.relogio = relogio;
  }

  static normalizar(valor) {
    return String(valor || '').trim().toLowerCase();
  }

  lista() {
    return lerLinhas(this.arquivo);
  }

  /** @param {string} valor e-mail ("dono@empresa.test") ou domínio ("@empresa.test") */
  adicionar(valor, motivo, ator = 'usuario') {
    const v = Supressao.normalizar(valor);
    if (!v) throw new Error('valor vazio');
    return comTrava(path.dirname(this.arquivo), () => {
      if (this.lista().some((s) => s.valor === v)) return null;
      const entrada = { valor: v, motivo, ator, data: agoraISO(this.relogio) };
      acrescentarLinha(this.arquivo, entrada);
      return entrada;
    });
  }

  /** @returns {{suprimido:boolean, por?:object}} */
  conferir(email) {
    const e = Supressao.normalizar(email);
    const dominio = e.includes('@') ? `@${e.split('@')[1]}` : null;
    const por = this.lista().find((s) => s.valor === e || (dominio && s.valor === dominio));
    return por ? { suprimido: true, por } : { suprimido: false };
  }

  /** Telefone (WhatsApp) guardado como "tel:55DDNNNNNNNNN". */
  static valorTelefone(numero) {
    return `tel:${String(numero || '').replace(/\D/g, '')}`;
  }

  /** Lead suprimido se qualquer e-mail ou o WhatsApp dele estiver na lista, ou se o domínio do site estiver. */
  conferirLead(lead) {
    for (const email of lead.emails || []) {
      const r = this.conferir(email);
      if (r.suprimido) return r;
    }
    if (lead.whatsapp?.numero) {
      const r = this.conferir(Supressao.valorTelefone(lead.whatsapp.numero));
      if (r.suprimido) return r;
    }
    if (lead.dominio) {
      const r = this.conferir(`x@${lead.dominio}`);
      if (r.suprimido && r.por.valor.startsWith('@')) return r;
    }
    return { suprimido: false };
  }
}
