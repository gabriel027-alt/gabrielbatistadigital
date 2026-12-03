/**
 * Google Maps: NÃO implementado de propósito.
 *
 * O único caminho permitido é a API Places oficial do Google, que exige chave e faturamento (conta de
 * cobrança). Raspar o Google Maps viola os termos. Por regra do projeto, nenhuma API paga ou oficial
 * entra sem aprovação do Gabriel. Quando ele aprovar (chave, limite de gasto e quantidade por rodada),
 * esta fonte passa a buscar empresas por nicho e cidade e devolve: nome, site (ou "sem site"),
 * telefone, nota e número de avaliações, com o place_id como prova.
 */
export const MAPS_PENDENTE = 'Google Maps: precisa de aprovação (API Places oficial do Google, com chave e faturamento). Nada foi consultado.';

export async function buscarMaps() {
  throw new Error(MAPS_PENDENTE);
}
