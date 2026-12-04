import fs from 'node:fs';
import path from 'node:path';
import { RAIZ_FERRAMENTA } from '../nucleo/caminhos.js';
import { contarPalavras } from './texto.js';

/** Camada 5: regressão contra os exemplos de ouro (e-mails já aprovados pelo usuário). */
export function carregarOuro() {
  return JSON.parse(fs.readFileSync(path.join(RAIZ_FERRAMENTA, 'qualidade', 'ouro', 'ouro.json'), 'utf8')).exemplos;
}

function forma(rascunho) {
  const corpo = rascunho.frases.filter((f) => !['assinatura', 'despedida', 'recusa'].includes(f.tipo));
  return {
    palavras: contarPalavras(corpo.map((f) => f.texto).join(' ')),
    tipos: new Set(rascunho.frases.map((f) => f.tipo)),
    assunto: rascunho.assunto.length,
  };
}

/** Compara a forma do rascunho com os exemplos de ouro do mesmo idioma (ou do inglês, se não houver). */
export function compararComOuro(rascunho, exemplos = carregarOuro()) {
  const doIdioma = exemplos.filter((e) => e.rascunho.idioma === rascunho.idioma);
  const base = doIdioma.length ? doIdioma : exemplos;
  const formas = base.map((e) => forma(e.rascunho));
  const media = formas.reduce((s, f) => s + f.palavras, 0) / formas.length;
  const atual = forma(rascunho);
  const problemas = [];
  // Sequência do WhatsApp: quem fala já se apresenta na 1ª mensagem ("Aqui é o Gabriel"); não tem assinatura.
  const partes = ['saudacao', 'apresentacao', 'oferta', 'pergunta', 'recusa', ...(rascunho.sequencia ? [] : ['assinatura'])];
  for (const tipo of partes) {
    if (!atual.tipos.has(tipo)) problemas.push({ severidade: 'bloqueio', mensagem: `falta a parte "${tipo}" que todo exemplo de ouro tem` });
  }
  if (!atual.tipos.has('fato')) problemas.push({ severidade: 'bloqueio', mensagem: 'sem nenhuma observação verificada (os exemplos de ouro sempre citam o que foi visto)' });
  // WhatsApp: os exemplos de ouro são e-mails; vale a estrutura, não o tamanho.
  if (rascunho.canal === 'whatsapp') return problemas;
  if (atual.palavras > media * 1.6) problemas.push({ severidade: 'aviso', mensagem: `${atual.palavras} palavras; os exemplos de ouro têm em média ${Math.round(media)}` });
  if (atual.palavras < media * 0.5) problemas.push({ severidade: 'aviso', mensagem: `${atual.palavras} palavras; curto demais perto dos exemplos (${Math.round(media)})` });
  return problemas;
}
