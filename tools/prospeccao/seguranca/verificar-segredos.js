import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ_REPO } from '../nucleo/caminhos.js';

/**
 * Verificação de e-mails, endereços e tokens no código da ferramenta.
 * O repositório é público: dados pessoais ficam só em `.dados/`.
 * Para uma linha legítima (raro), acrescente o comentário `segredos:permitir`.
 */
export const DOMINIOS_PERMITIDOS = [
  /(^|\.)example\.(com|org|net)$/i,
  /\.(test|invalid|example|localhost)$/i,
  /^users\.noreply\.github\.com$/i,
];

const PADROES = [
  { tipo: 'email', re: /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g, dominioGrupo: 1 },
  { tipo: 'token', re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  { tipo: 'token', re: /\bsk-[A-Za-z0-9]{32,}\b/g },
  { tipo: 'token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { tipo: 'token', re: /\bgithub_pat_[A-Za-z0-9_]{30,}/g },
  { tipo: 'token', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { tipo: 'token', re: /\bya29\.[0-9A-Za-z_-]{20,}/g },
  { tipo: 'token', re: /\b1\/\/0[0-9A-Za-z_-]{30,}/g },
  { tipo: 'token', re: /\bxox[abprs]-[0-9A-Za-z-]{10,}/g },
  { tipo: 'token', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { tipo: 'token', re: /"client_secret"\s*:\s*"[^"]{10,}"/g },
  { tipo: 'endereco', re: /\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z][a-zA-Z]+\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Parkway|Pkwy|Place|Pl|Circle|Cir|Highway|Hwy)\b\.?/g },
  { tipo: 'endereco', re: /\bP\.?\s?O\.?\s+Box\s+\d+/gi },
  { tipo: 'endereco', re: /\b(?:Rua|Avenida|Av\.|Alameda|Travessa|Rodovia|Estrada)\s+[A-ZÀ-Ú][^\n,]{2,60},\s*(?:n[ºo°.]\s*)?\d{1,5}\b/g },
  { tipo: 'endereco', re: /\b\d{5}-\d{3}\b/g },
  // Celular brasileiro (o número do chip de prospecção nunca entra no código).
  { tipo: 'telefone', re: /\+?55[\s.-]?\(?[1-9]{2}\)?[\s.-]?9\d{4}[\s.-]?\d{4}\b/g },
  { tipo: 'telefone', re: /\(\d{2}\)\s?9\d{4}-?\d{4}\b/g },
];

const EXTENSOES_TEXTO = /\.(js|mjs|cjs|ts|json|md|html|css|txt|yml|yaml|sh|ps1|jsonl)$/i;

/** @returns {{tipo:string, linha:number, trecho:string}[]} */
export function procurarSegredos(texto) {
  const achados = [];
  texto.split(/\r?\n/).forEach((linha, i) => {
    if (linha.includes('segredos:permitir')) return;
    for (const p of PADROES) {
      for (const m of linha.matchAll(p.re)) {
        if (p.tipo === 'email' && DOMINIOS_PERMITIDOS.some((d) => d.test(m[p.dominioGrupo]))) continue;
        achados.push({ tipo: p.tipo, linha: i + 1, trecho: mascarar(m[0]) });
      }
    }
  });
  return achados;
}

function mascarar(s) {
  return s.length <= 6 ? '***' : `${s.slice(0, 3)}…${s.slice(-2)}`;
}

function git(args) {
  return execFileSync('git', args, { cwd: RAIZ_REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/**
 * @param {{modo:'rastreados'|'preparados', escopo?:string}} opcoes
 * modo "preparados" lê o conteúdo que vai entrar no commit (índice do Git).
 */
export function verificarRepositorio({ modo = 'rastreados', escopo = 'tools/prospeccao' } = {}) {
  const lista = modo === 'preparados'
    ? git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
    : git(['ls-files', '--cached', '--others', '--exclude-standard', '--', escopo]);
  const arquivos = [...new Set(lista.split('\n').filter(Boolean))];
  const problemas = [];
  for (const arq of arquivos) {
    if (!EXTENSOES_TEXTO.test(arq)) continue;
    const dentroDoEscopo = arq.startsWith(`${escopo}/`);
    let conteudo;
    if (modo === 'preparados') conteudo = git(['show', `:${arq}`]);
    else {
      const disco = path.join(RAIZ_REPO, arq);
      if (!fs.existsSync(disco)) continue;
      conteudo = fs.readFileSync(disco, 'utf8');
    }
    for (const a of procurarSegredos(conteudo)) {
      // Fora da ferramenta, só tokens bloqueiam (docs do projeto citam e-mails públicos de empresas).
      if (!dentroDoEscopo && a.tipo !== 'token') continue;
      problemas.push({ arquivo: arq, ...a });
    }
  }
  return problemas;
}
