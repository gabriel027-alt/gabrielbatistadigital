/**
 * Nota de 0 a 100, sempre com o motivo de cada ponto (transparente na tela Buscar).
 * Problema no site pesa mais (é o que justifica o contato); sinais de negócio ativo vêm depois.
 */
export const PESOS_ACHADO = {
  'sem-viewport': 30,
  'overflow-horizontal': 25,
  'cta-abaixo-da-dobra': 20,
  'sem-cta': 15,
  'cta-outra-pagina': 15,
  'menu-cortado': 10,
  'sem-telefone-clicavel': 10,
  'texto-pequeno': 5,
  'copyright-antigo': 3,
};

/**
 * @param {{achados:Array<{codigo:string}>, sinais:object, emails?:string[], dominio?:string, anunciaGoogle?:'sim'|'nao'|'nao-conferido'}} entrada
 * @returns {{nota:number, motivos:Array<{pontos:number, motivo:string}>}}
 */
export function pontuar({ achados = [], sinais = {}, emails = [], dominio = '', anunciaGoogle = 'nao-conferido' }) {
  const motivos = [];
  const add = (pontos, motivo) => motivos.push({ pontos, motivo });
  const vistos = new Set();
  for (const a of achados) {
    if (vistos.has(a.codigo) || !PESOS_ACHADO[a.codigo]) continue;
    vistos.add(a.codigo);
    add(PESOS_ACHADO[a.codigo], a.rotulo || a.codigo);
  }
  if (sinais.anosNoMercado >= 10) add(10, `${sinais.anosNoMercado} anos no mercado: negócio estabelecido`);
  else if (sinais.anosNoMercado >= 3) add(5, `${sinais.anosNoMercado} anos no mercado`);
  if (sinais.contratando) add(10, `está contratando ("${sinais.contratando}")`);
  // Só conta avaliação que o visitante vê na página (número só no JSON-LD não vale).
  if (sinais.avaliacoes?.visivel && sinais.avaliacoes.total >= 20) add(10, `${sinais.avaliacoes.total} avaliações visíveis na página inicial ("${sinais.avaliacoes.trecho}")`);
  if (sinais.avaliacoes?.visivel && sinais.avaliacoes.nota >= 4.5) add(5, `nota ${sinais.avaliacoes.nota} visível na página: elogio para citar`);
  if (anunciaGoogle === 'sim') add(10, 'anuncia no Google: site fraco desperdiça o clique pago');
  if (emails.some((e) => dominio && e.endsWith(`@${dominio}`))) add(5, 'e-mail no domínio da empresa');
  const nota = Math.max(0, Math.min(100, motivos.reduce((s, m) => s + m.pontos, 0)));
  return { nota, motivos };
}
