/**
 * Camada 3: passagem do `.agents/skills/humanizer` (vícios de texto de IA).
 * Palavras que são vício onde aparecem bloqueiam; as fracas sozinhas só avisam.
 */
const PALAVRAS_FORTES = {
  en: ['delve', 'tapestry', 'testament', 'showcase', 'showcasing', 'seamless', 'seamlessly', 'leverage', 'elevate', 'unlock', 'pivotal', 'crucial', 'vibrant', 'meticulous', 'meticulously', 'intricate', 'underscore', 'underscores', 'garner', 'bolster', 'bolstered', 'enhance', 'enhancing', 'streamline', 'cutting-edge', 'synergy', 'nestled', 'breathtaking', 'stunning', 'renowned', 'boasts', 'interplay', 'deep dive', 'in the heart of', 'stands as', 'serves as', 'fostering', 'cultivating', 'empower'],
  es: ['sumergirnos', 'adentrarnos', 'crucial', 'fundamental', 'vibrante', 'meticuloso', 'potenciar', 'impulsar', 'sinergia', 'de vanguardia', 'en el corazón de', 'sin fisuras', 'testimonio de', 'cabe destacar', 'en el panorama'],
  pt: ['mergulhar', 'crucial', 'fundamental', 'vibrante', 'meticuloso', 'potencializar', 'alavancar', 'impulsionar', 'sinergia', 'de ponta', 'no coração de', 'sem esforço', 'testemunho de', 'vale ressaltar', 'cabe destacar', 'no cenário'],
};
const PALAVRAS_FRACAS = {
  en: ['additionally', 'actually', 'valuable', 'highlight', 'highlights', 'landscape', 'quietly', 'enduring', 'moreover', 'furthermore', 'robust', 'key'],
  es: ['además', 'asimismo', 'valioso', 'destacar', 'clave'],
  pt: ['além disso', 'ademais', 'valioso', 'destacar', 'chave'],
};
const PADROES = [
  { re: /[“”‘’]/, severidade: 'aviso', msg: 'aspas curvas (usar retas)' },
  { re: /\b(?:Great question|Certainly|Absolutely|I'd be happy to|Feel free to)\b/i, severidade: 'bloqueio', msg: 'resto de chatbot' },
  { re: /\b(?:Claro que sim|Com certeza|Fico feliz em|Sinta-se à vontade|Por supuesto|Con gusto|Siéntase libre)\b/i, severidade: 'bloqueio', msg: 'resto de chatbot' },
  { re: /\bas an AI\b|\bcomo (?:uma )?IA\b|\bcomo (?:una )?IA\b/i, severidade: 'bloqueio', msg: 'menção a IA' },
  { re: /\b(?:not only|it'?s worth noting|it is important to note)\b/i, severidade: 'bloqueio', msg: 'muleta de texto gerado' },
  { re: /\b(?:é importante (?:notar|ressaltar)|vale a pena (?:notar|mencionar)|es importante (?:notar|destacar))\b/i, severidade: 'bloqueio', msg: 'muleta de texto gerado' },
  { re: /:\s*\w+\s*\.$/, severidade: 'aviso', msg: 'revelação com dois-pontos no fim da frase' },
];

const familia = (idioma) => (idioma.startsWith('pt') ? 'pt' : idioma === 'es' ? 'es' : 'en');

function contem(texto, termo) {
  const t = termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}])${t}(?![\\p{L}])`, 'iu').test(texto);
}

export function revisarHumanizador(rascunho) {
  const fam = familia(rascunho.idioma || 'en');
  const problemas = [];
  const linhas = [{ texto: rascunho.assunto || '', frase: undefined }, ...rascunho.frases.map((f, frase) => ({ texto: f.texto, frase, tipo: f.tipo }))];
  for (const { texto, frase, tipo } of linhas) {
    if (tipo === 'assinatura') continue;
    for (const p of PALAVRAS_FORTES[fam]) if (contem(texto, p)) problemas.push({ severidade: 'bloqueio', frase, mensagem: `vício de IA: "${p}"` });
    for (const p of PALAVRAS_FRACAS[fam]) if (contem(texto, p)) problemas.push({ severidade: 'aviso', frase, mensagem: `palavra frequente em texto de IA: "${p}"` });
    for (const p of PADROES) if (p.re.test(texto)) problemas.push({ severidade: p.severidade, frase, mensagem: p.msg });
  }
  // Aberturas repetidas: três frases seguidas começando igual.
  const inicios = rascunho.frases.filter((f) => !['assinatura', 'despedida'].includes(f.tipo)).map((f) => f.texto.split(/\s+/)[0]?.toLowerCase());
  for (let i = 2; i < inicios.length; i += 1) {
    if (inicios[i] && inicios[i] === inicios[i - 1] && inicios[i] === inicios[i - 2]) {
      problemas.push({ severidade: 'aviso', mensagem: `três frases seguidas começam com "${inicios[i]}"` });
    }
  }
  return problemas;
}
