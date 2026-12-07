/**
 * Camada 4: guia de estilo por idioma (resumo legível em escrita/GUIA-DE-ESTILO.md).
 * Também detecta o idioma do texto, para o item "idioma ✓" da lista de verificação.
 */
export const IDIOMAS = ['en', 'es', 'pt-BR', 'pt-PT'];

const PALAVRAS_COMUNS = {
  en: ['the', 'and', 'you', 'your', 'to', 'of', 'is', 'it', 'on', 'with', 'would', 'i', "i'm", 'what', 'this', 'a', 'for', 'like'],
  es: ['el', 'la', 'los', 'las', 'y', 'de', 'que', 'su', 'en', 'con', 'es', 'por', 'una', 'para', 'le', 'lo', 'del', 'soy'],
  pt: ['o', 'a', 'os', 'as', 'e', 'de', 'que', 'do', 'da', 'em', 'com', 'é', 'um', 'uma', 'para', 'não', 'seu', 'sua', 'no', 'na', 'sou'],
};
const MARCAS_PT_PT = /\b(telemóvel|ecrã|contacto|contactar|a fazer|a trabalhar|a ver|a mostrar|sítio|equipa|registo|utilizador|facto|óptimo|percebo|gostaria de lhe|vos)\b/i;
const MARCAS_PT_BR = /\b(celular|tela|contato|contatar|fazendo|trabalhando|mostrando|time\b|equipe|registro|usuário|fato\b|ótimo|você)\b/i;

/** @returns {{idioma:string, confianca:number}} */
export function detectarIdioma(texto) {
  const palavras = (texto.toLowerCase().match(/[\p{L}']+/gu) || []);
  const pontos = { en: 0, es: 0, pt: 0 };
  for (const p of palavras) for (const fam of Object.keys(pontos)) if (PALAVRAS_COMUNS[fam].includes(p)) pontos[fam] += 1;
  if (/[ñ¿¡]/.test(texto)) pontos.es += 3;
  if (/[ãõç]/.test(texto)) pontos.pt += 3;
  const ordem = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
  const total = ordem.reduce((s, [, v]) => s + v, 0) || 1;
  let idioma = ordem[0][0];
  if (idioma === 'pt') {
    const pt = (texto.match(new RegExp(MARCAS_PT_PT, 'gi')) || []).length;
    const br = (texto.match(new RegExp(MARCAS_PT_BR, 'gi')) || []).length;
    idioma = pt > br ? 'pt-PT' : 'pt-BR';
  }
  return { idioma, confianca: ordem[0][1] / total };
}

export const GUIAS = {
  en: {
    recusa: /reply\s+"?no"?\b.*(?:won't|will not|never)\s+(?:contact|email|write)/i,
    proibidos: [],
    saudacao: /^(?:Hi|Hello|Dear)\b/,
  },
  es: {
    recusa: /responda\s+"?no"?\b.*no (?:le )?(?:volveré|vuelvo) a (?:escribir|contactar)/i,
    // Primeiro contato com empresa: tratar de "usted".
    proibidos: [{ re: /\b(?:tú|tu sitio|tu página|tu web|te gustaría|quieres|tienes)\b/i, msg: 'tratamento informal ("tú"); usar "usted"' }],
    saudacao: /^(?:Hola|Estimad[oa]s?|Buenos días)\b/,
  },
  'pt-BR': {
    // "Se não quiser, responda não e não escrevo mais." ou "Se não for o momento, é só me dizer que eu não escrevo mais."
    recusa: /(?:respond\w*\s+"?não"?|(?:é só|basta) me (?:dizer|avisar|falar)|me (?:diga|avise|fale))\b.*não (?:entro mais em contato|volto a (?:escrever|te escrever|entrar em contato)|(?:te )?escrevo mais|(?:te )?mando mais mensagens?)/i,
    proibidos: [
      { re: /\b(?:telemóvel|ecrã|contacto|sítio|equipa|registo|utilizador)\b/i, msg: 'palavra de Portugal em texto do Brasil' },
      { re: /\bestá a \w+r\b|\bestou a \w+r\b/i, msg: 'construção "estar a + infinitivo" (Portugal) em texto do Brasil' },
    ],
    saudacao: /^(?:Olá|Oi|Bom dia|Boa tarde|Prezad[oa]s?)\b/,
  },
  'pt-PT': {
    recusa: /respond\w*\s+"?não"?.*não (?:volto|voltarei) a (?:contactar|escrever)/i,
    proibidos: [
      { re: /\b(?:celular|tela|contato|contatar|equipe|registro|usuário|ônibus)\b/i, msg: 'palavra do Brasil em texto de Portugal' },
      { re: /\b(?:estou|está|estamos|estão) \w+ndo\b/i, msg: 'gerúndio "estar + -ndo" (Brasil); usar "estar a + infinitivo"' },
      { re: /\bvocê\b/i, msg: '"você" soa direto demais em Portugal; preferir construção sem pronome ou "a sua empresa"' },
    ],
    saudacao: /^(?:Olá|Bom dia|Boa tarde|Car[oa]s?|Ex\.?m[oa]s?)\b/,
  },
};

export function revisarEstilo(rascunho) {
  const idioma = rascunho.idioma;
  const guia = GUIAS[idioma];
  if (!guia) return [{ severidade: 'bloqueio', mensagem: `idioma sem guia de estilo: ${idioma}` }];
  const problemas = [];
  const corpo = rascunho.frases.filter((f) => f.tipo !== 'assinatura').map((f) => f.texto).join(' ');
  const det = detectarIdioma(`${rascunho.assunto} ${corpo}`);
  if (det.idioma !== idioma) problemas.push({ severidade: 'bloqueio', mensagem: `texto parece ${det.idioma}, mas o lead é ${idioma}` });
  const saud = rascunho.frases.find((f) => f.tipo === 'saudacao');
  if (!saud || !guia.saudacao.test(saud.texto)) problemas.push({ severidade: 'aviso', mensagem: 'saudação fora do padrão do idioma' });
  const recusa = rascunho.frases.find((f) => f.tipo === 'recusa');
  if (!recusa || !guia.recusa.test(recusa.texto)) problemas.push({ severidade: 'bloqueio', mensagem: 'linha de recusa ausente ou fora do padrão do idioma' });
  rascunho.frases.forEach((f, frase) => {
    if (f.tipo === 'assinatura') return;
    for (const p of guia.proibidos) if (p.re.test(f.texto)) problemas.push({ severidade: 'bloqueio', frase, mensagem: p.msg });
  });
  return problemas;
}
