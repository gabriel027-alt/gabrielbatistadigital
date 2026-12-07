import { contarPalavras } from './texto.js';

/**
 * Camada 2: regras de `.agents/skills/copywriting` aplicadas a e-mail de primeiro contato,
 * mais as regras do projeto (PROSPECCAO-2026-11-29.md): sem preço, sem promessa de resultado,
 * sem projeto de graça, só o que foi visto.
 */
const EXCLAMACAO = { re: /!/, msg: 'ponto de exclamação (copywriting: remover)' };
const BLOQUEIOS = [
  EXCLAMACAO,
  { re: /\b(?:it'?s not (?:just )?\w+[^.]*,\s*it'?s|not just [^.]+,? but)\b/i, msg: 'contraste "not X, but Y" (copywriting: dizer Y direto)' },
  { re: /\b(?:no solo|no sólo) [^.]+ sino\b|\bnão (?:é )?só [^.]+ mas\b|\bnão apenas [^.]+ mas\b/i, msg: 'contraste "não só X, mas Y" (dizer Y direto)' },
  { re: /in today'?s (?:fast-paced|digital) world|whether you'?re|here'?s the thing|say goodbye to|unlock the power|take (?:it|your \w+) to the next level|game[- ]changer/i, msg: 'abertura ou frase feita de anúncio' },
  { re: /hope this (?:email|message) finds you|I hope you(?:'re| are) (?:doing )?well|espero que (?:esteja|estejas) bem|espero que (?:se encuentre|esté) bien/i, msg: 'saudação de modelo ("hope this finds you well")' },
  { re: /\b(?:more (?:clients|customers|leads|sales)|first page of google|rank(?:ing)? (?:higher|#?1)|double your|guaranteed results?|mais clientes|primeira página do google|más clientes|primera página de google)\b/i, msg: 'promessa de resultado (proibido: não prometer clientes, ranking nem resultado)' },
  { re: /\b(?:faster|speed|slow(?:ly)?|load time|velocidade|lento|carrega devagar|velocidad|tarda en cargar)\b/i, msg: 'fala de velocidade sem medição (não verificado: não citar)' },
  { re: /\b(?:SEO|search engine|Google Ads|motor de busca|buscadores)\b/i, msg: 'fala de SEO/Ads sem verificação (não citar)' },
  { re: /\b(?:for free|free mockup|free redesign|de graça|grátis|gratuito|gratis)\b/i, msg: 'oferece trabalho de graça (proibido)' },
  { re: /\$\s?\d|US\$|R\$|€\s?\d|\b(?:price|pricing|preço|precio)\b/i, msg: 'preço na primeira mensagem (proibido até a oferta ser aprovada)' },
];

const AVISOS_TEXTO = [
  { re: /\b(?:very|really|super|extremely|muito|realmente|muy|realmente)\b/i, msg: 'intensificador vago (copywriting: "confident over qualified")' },
  { re: /\b(?:utilize|facilitate|optimi[sz]e|streamline|innovative|solutions?)\b/i, msg: 'palavra vaga de marketing (trocar pelo fato)' },
];

/**
 * @param {{assunto:string, frases:Array<{texto:string,tipo:string}>}} rascunho
 */
export function revisarCopy(rascunho) {
  const problemas = [];
  const whats = rascunho.canal === 'whatsapp';
  const assunto = rascunho.assunto || '';
  if (!whats) {
    if (!assunto.trim()) problemas.push({ severidade: 'bloqueio', mensagem: 'assunto vazio' });
    if (/[—–]/.test(assunto)) problemas.push({ severidade: 'bloqueio', mensagem: 'travessão no assunto (copywriting: nenhum em linha de assunto)' });
    if (assunto.length > 60) problemas.push({ severidade: 'aviso', mensagem: `assunto com ${assunto.length} caracteres (ideal até 60)` });
    if (/^(?:re|fwd?):/i.test(assunto)) problemas.push({ severidade: 'bloqueio', mensagem: 'assunto finge resposta ("Re:"): enganoso' });
    if (/[!]/.test(assunto)) problemas.push({ severidade: 'bloqueio', mensagem: 'exclamação no assunto' });
  }
  // WhatsApp: sem emoji (primeiro contato sério) e curto.
  if (whats && /\p{Extended_Pictographic}/u.test(rascunho.frases.map((f) => f.texto).join(' '))) problemas.push({ severidade: 'bloqueio', mensagem: 'emoji no primeiro contato pelo WhatsApp' });

  rascunho.frases.forEach((f, frase) => {
    if (f.tipo === 'assinatura') return;
    for (const b of BLOQUEIOS) {
      if (!b.re.test(f.texto)) continue;
      // No WhatsApp, "!" de conversa ("Oi, Bruna! Tudo ótimo.") é natural: vira aviso. No e-mail segue bloqueio.
      const severidade = whats && b === EXCLAMACAO ? 'aviso' : 'bloqueio';
      problemas.push({ severidade, frase, mensagem: severidade === 'aviso' ? 'ponto de exclamação (no WhatsApp vale em conversa; reler se soa forçado)' : b.msg });
    }
    for (const a of AVISOS_TEXTO) if (a.re.test(f.texto)) problemas.push({ severidade: 'aviso', frase, mensagem: a.msg });
    const n = contarPalavras(f.texto);
    if (n > 40) problemas.push({ severidade: 'aviso', frase, mensagem: `frase com ${n} palavras (reler: está fazendo coisa demais?)` });
  });

  const corpoSemAssinatura = rascunho.frases.filter((f) => !['assinatura', 'recusa', 'despedida'].includes(f.tipo)).map((f) => f.texto).join(' ');
  // Sequência do WhatsApp: cada mensagem é curta e termina a vez dela; mede uma por uma.
  if (rascunho.sequencia) {
    const porMensagem = new Map();
    for (const f of rascunho.frases) if (!['assinatura', 'recusa', 'despedida'].includes(f.tipo)) porMensagem.set(f.paragrafo ?? 0, `${porMensagem.get(f.paragrafo ?? 0) || ''} ${f.texto}`);
    for (const [i, texto] of porMensagem) {
      const n = contarPalavras(texto);
      if (n > 45) problemas.push({ severidade: 'aviso', mensagem: `mensagem ${i + 1} com ${n} palavras (no WhatsApp, até 45 cada)` });
    }
    if (!/\?/.test(porMensagem.get(1) || '')) problemas.push({ severidade: 'bloqueio', mensagem: 'a 2ª mensagem precisa de uma pergunta (é ela que puxa a resposta)' });
    if (!/\?\s*$/.test([...porMensagem.values()].at(-1) || '')) problemas.push({ severidade: 'bloqueio', mensagem: 'a última mensagem precisa terminar em pergunta' });
    if (/—/.test(corpoSemAssinatura)) problemas.push({ severidade: 'aviso', mensagem: 'travessão em texto curto (copywriting: evitar)' });
    return problemas;
  }
  const palavras = contarPalavras(corpoSemAssinatura);
  const teto = whats ? 90 : 150;
  if (palavras > teto) problemas.push({ severidade: 'aviso', mensagem: `corpo com ${palavras} palavras (primeiro contato curto: até ${teto})` });
  const perguntas = (corpoSemAssinatura.match(/\?/g) || []).length;
  if (perguntas === 0) problemas.push({ severidade: 'bloqueio', mensagem: 'sem pergunta final (o leitor precisa saber o que responder)' });
  if (perguntas > 1) problemas.push({ severidade: 'aviso', mensagem: `${perguntas} perguntas (uma só pede uma resposta clara)` });
  const travessoes = (corpoSemAssinatura.match(/—/g) || []).length;
  if (travessoes > 0) problemas.push({ severidade: 'aviso', mensagem: 'travessão em texto curto (copywriting: evitar)' });
  return problemas;
}
