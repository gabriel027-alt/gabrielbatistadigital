/**
 * Selo de nível de toda mensagem: "automatico" < "aprovacao" < "so-voce".
 * Regra do projeto: na dúvida sobe de nível, nunca desce.
 */
export const NIVEIS = ['automatico', 'aprovacao', 'so-voce'];
export const ROTULO_NIVEL = { automatico: 'Automático', aprovacao: 'Aprovação', 'so-voce': 'Só você' };

const SO_VOCE = [
  // preço e dinheiro
  /\$\s?\d|US\$|R\$|€\s?\d|\d\s?€|\b(price|pricing|cost|costs|quote of|fee|fees|rate|budget|invoice|payment|pay|paid|deposit|refund|discount|cheaper)\b/i,
  /\b(preço|preços|valor|custa|custo|orçamento de|fatura|pagamento|pagar|sinal|reembolso|desconto|parcel\w*)\b/i,
  /\b(precio|precios|cuesta|costo|coste|presupuesto de|factura|pago|pagar|reembolso|descuento)\b/i,
  // contrato, garantia, compromisso
  /\b(contract|agreement|guarantee\w*|warranty|promise|commit|commitment|deadline|sign)\b/i,
  /\b(contrato|acordo|garant\w*|prometo|promessa|compromisso|prazo|assinar|assinatura do contrato)\b/i,
  /\b(contrato|acuerdo|garantí\w*|garantiz\w*|prometo|promesa|compromiso|plazo|firmar)\b/i,
  // grátis vira compromisso também
  /\b(free of charge|for free|grátis|gratuito|gratis)\b/i,
];

export function exigeSoVoce(texto) {
  return SO_VOCE.filter((re) => re.test(texto)).map((re) => texto.match(re)[0]);
}

export function maiorNivel(a, b) {
  return NIVEIS[Math.max(NIVEIS.indexOf(a), NIVEIS.indexOf(b))];
}

/**
 * @param {{texto:string, primeiroContato?:boolean, categoria?:string|null, categoriasAuto?:string[], confianca?:number}} msg
 * @returns {{nivel:string, motivos:string[]}}
 */
export function classificarNivel({ texto, primeiroContato = false, categoria = null, categoriasAuto = [], confianca = 1 }) {
  const motivos = [];
  let nivel = 'automatico';
  const gatilhos = exigeSoVoce(texto || '');
  if (gatilhos.length) {
    nivel = 'so-voce';
    motivos.push(`fala de preço, contrato, pagamento, garantia ou compromisso ("${gatilhos[0]}")`);
  }
  if (primeiroContato) {
    nivel = maiorNivel(nivel, 'aprovacao');
    motivos.push('primeiro contato nunca sai sozinho');
  }
  if (!categoria || !categoriasAuto.includes(categoria)) {
    nivel = maiorNivel(nivel, 'aprovacao');
    if (!primeiroContato) motivos.push('categoria sem automático liberado');
  }
  if (confianca < 0.8) {
    nivel = maiorNivel(nivel, 'aprovacao');
    motivos.push('classificação incerta: subiu de nível');
  }
  return { nivel, motivos };
}
