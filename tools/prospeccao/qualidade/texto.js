/** Montagem do texto final a partir das frases do rascunho. */

export const TIPOS_FRASE = ['saudacao', 'apresentacao', 'fato', 'forca', 'sugestao', 'oferta', 'pergunta', 'despedida', 'assinatura', 'recusa'];
/** Tipos que nunca carregam afirmação sobre o lead. */
export const TIPOS_SEM_AFIRMACAO = new Set(['saudacao', 'apresentacao', 'oferta', 'pergunta', 'despedida', 'assinatura', 'recusa']);

export const MARCADORES = {
  email: '{{remetente_email}}',
  endereco: '{{endereco_postal}}',
};

/** Junta frases por parágrafo. Assinatura fica uma linha por frase. */
export function montarCorpo(frases, substituir = {}) {
  const paragrafos = [];
  for (const f of frases) {
    const p = f.paragrafo ?? 0;
    paragrafos[p] ??= { tipo: f.tipo, partes: [] };
    paragrafos[p].partes.push(f.texto);
  }
  let corpo = paragrafos
    .filter(Boolean)
    .map((p) => p.partes.join(p.tipo === 'assinatura' || p.tipo === 'despedida' ? '\n' : ' '))
    .join('\n\n');
  for (const [marcador, valor] of Object.entries(substituir)) corpo = corpo.split(marcador).join(valor);
  return corpo;
}

export function contarPalavras(texto) {
  return (texto.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
}

/** Corta um parágrafo em frases (para importar texto livre). */
export function cortarFrases(paragrafo) {
  return paragrafo
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.?!])\s+(?=["“¿¡]?[A-ZÀ-Ú0-9])/u)
    .filter(Boolean);
}
