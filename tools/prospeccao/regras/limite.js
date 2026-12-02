import { dataLocal } from './agenda.js';
import { LIMITE_WHATSAPP_PADRAO, LIMITE_WHATSAPP_MAXIMO } from './whatsapp.js';

/** Teto absoluto do e-mail, acima de qualquer configuração: conta Gmail nova não aguenta volume. */
export const LIMITE_MAXIMO = 10;

/** Limite do dia por canal. E-mail e WhatsApp têm tetos separados. */
export function limiteEfetivo(config, canal = 'email') {
  const whats = canal === 'whatsapp';
  const pedido = Number(whats ? (config?.regras?.limiteDiarioWhatsapp ?? LIMITE_WHATSAPP_PADRAO) : (config?.regras?.limiteDiario ?? 3));
  if (!Number.isFinite(pedido) || pedido < 0) return 0;
  return Math.min(Math.floor(pedido), whats ? LIMITE_WHATSAPP_MAXIMO : LIMITE_MAXIMO);
}

/** Aprovações de primeiro contato no dia (fuso do workspace), só do canal. Canceladas e ensaios não contam. */
export function usadosHoje(fila, fuso, agoraMs, canal = 'email') {
  const hoje = dataLocal(agoraMs, fuso);
  return fila.filter((f) => !f.ensaio && f.estado !== 'cancelado' && (f.canal || 'email') === canal && dataLocal(Date.parse(f.aprovadoEm), fuso) === hoje).length;
}

export function situacaoLimite(ws, agoraMs = ws.relogio(), canal = 'email') {
  const config = ws.config();
  const limite = limiteEfetivo(config, canal);
  const usados = usadosHoje(ws.fila.todos(), config.fuso, agoraMs, canal);
  return { limite, usados, restante: Math.max(0, limite - usados), dentro: usados < limite, canal };
}
