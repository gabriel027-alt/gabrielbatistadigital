import { dataLocal } from './agenda.js';

/** Teto absoluto, acima de qualquer configuração: conta Gmail nova não aguenta volume. */
export const LIMITE_MAXIMO = 10;

export function limiteEfetivo(config) {
  const pedido = Number(config?.regras?.limiteDiario ?? 3);
  if (!Number.isFinite(pedido) || pedido < 0) return 0;
  return Math.min(Math.floor(pedido), LIMITE_MAXIMO);
}

/** Aprovações de primeiro contato no dia (fuso do workspace). Canceladas e ensaios não contam. */
export function usadosHoje(fila, fuso, agoraMs) {
  const hoje = dataLocal(agoraMs, fuso);
  return fila.filter((f) => !f.ensaio && f.estado !== 'cancelado' && dataLocal(Date.parse(f.aprovadoEm), fuso) === hoje).length;
}

export function situacaoLimite(ws, agoraMs = ws.relogio()) {
  const config = ws.config();
  const limite = limiteEfetivo(config);
  const usados = usadosHoje(ws.fila.todos(), config.fuso, agoraMs);
  return { limite, usados, restante: Math.max(0, limite - usados), dentro: usados < limite };
}
