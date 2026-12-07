import { lerPerfil } from '../busca/ler-perfil.js';

/**
 * Sugere opções do elogio a partir do texto de um print (OCR do Windows) ou do texto colado do perfil.
 * Só sugere: as opções chegam marcadas na tela, com o motivo, e o Gabriel confere antes de salvar.
 * Sem IA: só procura no texto o que a opção afirma. "Consultório bonito" depende da foto, então nunca é sugerido.
 */

/** Palavra inteira também com acento ("você" seguido de espaço; o \b do JavaScript falha depois do "ê"). */
const palavra = (fonte) => new RegExp(`(?<!\\p{L})(?:${fonte})(?!\\p{L})`, 'u');

const PROCEDIMENTOS = [
  'botox|toxina', 'preenchimentos?', 'l[áa]bios?|labial', 'bioestimuladore?s?', 'skin ?boosters?', 'fios', 'rinomodela[çc][ãa]o',
  'bichectomia', 'papada', 'peelings?', 'limpeza de pele', 'olheiras?', 'mento', 'mand[íi]bula', 'clareamento',
  'lentes', 'facetas?', 'implantes?', 'ortodontia|aparelho', 'invisalign|alinhadores?', 'depoimentos?',
  'antes e depois', 'resultados', 'microagulhamento', 'laser', 'depila[çc][ãa]o', 'massagem|drenagem', 'harmoniza[çc][ãa]o',
].map(palavra);

const REGRAS = [
  { chave: 'natural', procura: palavra('resultados? natura(?:l|is)|naturalidade|natural|sem exagero|leveza|discret[oa]') },
  { chave: 'explica', procura: palavra('explico|entenda|como funciona|tire suas d[úu]vidas|d[úu]vidas|mitos|verdades|passo a passo|voc[êe] sabia|saiba (?:mais|como)') },
  { chave: 'proximo', procura: palavra('pra voc[êe]|para voc[êe]|te espero|cuidar de voc[êe]|me chama|chama no|minhas pacientes|meus pacientes|seu sorriso|sua pele|sua beleza|sua melhor vers[ãa]o') },
];

const DIA = 24 * 60 * 60 * 1000;

/** @returns {{chave:string, motivo:string}[]} até 3, na ordem em que a frase fica melhor */
export function sugerirElogio(texto, { hoje = new Date(), opcoes = null } = {}) {
  const bruto = String(texto || '');
  const minusculo = bruto.toLowerCase();
  const sugestoes = [];
  for (const r of REGRAS) {
    const m = r.procura.exec(minusculo);
    if (m) sugestoes.push({ chave: r.chave, motivo: `achei "${trecho(bruto, m.index, m[0].length)}"` });
  }
  const procedimentos = new Set();
  for (const p of PROCEDIMENTOS) {
    const m = p.exec(minusculo);
    if (m) procedimentos.add(m[0]);
  }
  if (procedimentos.size >= 3) {
    sugestoes.push({ chave: 'organizado', motivo: `procedimentos à vista: ${[...procedimentos].slice(0, 4).join(', ')}` });
  }
  const { campos } = lerPerfil(bruto, { hoje });
  const ultima = campos.ultimaPublicacao ? Date.parse(campos.ultimaPublicacao) : NaN;
  const publicacoes = Number(campos.publicacoes) || 0;
  if (Number.isFinite(ultima) && hoje.getTime() - ultima <= 7 * DIA && publicacoes >= 100) {
    sugestoes.push({ chave: 'constancia', motivo: `${publicacoes} publicações, a última em ${campos.ultimaPublicacao}` });
  }
  const validas = opcoes ? sugestoes.filter((s) => opcoes[s.chave]) : sugestoes;
  return validas.slice(0, 3);
}

function trecho(texto, inicio, tamanho) {
  return texto.slice(inicio, inicio + tamanho).trim();
}
