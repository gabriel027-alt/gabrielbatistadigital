/**
 * Ordem de prospecção (pedido do Gabriel, 10/12/2026): quem foi achado num anúncio do Meta vem sempre
 * primeiro, porque já paga para ter paciente. Um lead do Instagram só sobe para esse grupo quando
 * parece se enquadrar totalmente no perfil buscado, o que aqui quer dizer nota de PERFIL_COMPLETO ou mais.
 * Dentro de cada grupo, a nota maior vem antes.
 */
export const PERFIL_COMPLETO = 70;

export const veioDeAnuncio = (lead) => Boolean(lead?.anuncio);

/** 0 = topo (anúncio do Meta, ou perfil que se enquadra totalmente); 1 = o resto. */
export const grupoDePrioridade = (lead) => (veioDeAnuncio(lead) || (lead?.nota ?? 0) >= PERFIL_COMPLETO ? 0 : 1);

/** Comparador para `sort`: grupo, depois nota (maior primeiro). */
export function porPrioridade(a, b) {
  return grupoDePrioridade(a) - grupoDePrioridade(b) || (b?.nota ?? -1) - (a?.nota ?? -1);
}
