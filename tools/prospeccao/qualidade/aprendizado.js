/**
 * Camada 6: aprender com as edições do usuário.
 * Cada edição de frase vira um par (antes, depois). Trechos trocados da mesma forma
 * duas vezes ou mais viram "preferências" aplicadas pelo escritor de modelo e
 * enviadas no brief do Claude Code. Também mede edições por rascunho (qualidade dos modelos).
 */

function palavras(s) {
  return s.split(/\s+/).filter(Boolean);
}

/** Menor trecho diferente entre duas frases (prefixo e sufixo comuns removidos). */
export function trechoTrocado(antes, depois) {
  const a = palavras(antes);
  const b = palavras(depois);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j += 1;
  const de = a.slice(i, a.length - j).join(' ');
  const para = b.slice(i, b.length - j).join(' ');
  if (!de && !para) return null;
  return { de, para };
}

/** Registra as diferenças entre a versão anterior e a nova; devolve o aprendizado atualizado. */
export function registrarEdicao(aprendizado, { rascunhoId, idioma, antes, depois }) {
  const novo = structuredClone(aprendizado);
  let edicoes = 0;
  const n = Math.max(antes.length, depois.length);
  for (let k = 0; k < n; k += 1) {
    const a = antes[k]?.texto ?? '';
    const d = depois[k]?.texto ?? '';
    if (a === d) continue;
    edicoes += 1;
    const t = trechoTrocado(a, d);
    // Só aprende trocas curtas (até 6 palavras): reescrita inteira não vira regra.
    if (!t || !t.de || palavras(t.de).length > 6 || palavras(t.para).length > 8) continue;
    const existente = novo.substituicoes.find((s) => s.idioma === idioma && s.de === t.de && s.para === t.para);
    if (existente) existente.vezes += 1;
    else novo.substituicoes.push({ idioma, de: t.de, para: t.para, vezes: 1 });
  }
  novo.edicoesPorRascunho[rascunhoId] = (novo.edicoesPorRascunho[rascunhoId] || 0) + edicoes;
  return { aprendizado: novo, edicoes };
}

export function preferencias(aprendizado, idioma, minimo = 2) {
  return aprendizado.substituicoes.filter((s) => s.idioma === idioma && s.vezes >= minimo);
}

export function aplicarPreferencias(texto, prefs) {
  let t = texto;
  for (const p of prefs) t = t.split(p.de).join(p.para);
  return t;
}

/** Revisão: aponta trechos que o usuário já trocou antes, mas que voltaram no texto. */
export function revisarAprendizado(rascunho, aprendizado) {
  const problemas = [];
  for (const p of preferencias(aprendizado, rascunho.idioma)) {
    rascunho.frases.forEach((f, frase) => {
      if (p.de && f.texto.includes(p.de)) {
        problemas.push({ severidade: 'aviso', frase, mensagem: `você costuma trocar "${p.de}" por "${p.para}" (${p.vezes}x)` });
      }
    });
  }
  return problemas;
}
