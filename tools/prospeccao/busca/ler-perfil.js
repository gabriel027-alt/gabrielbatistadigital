import { normalizarBR, formatarBR } from '../regras/whatsapp.js';

/**
 * Lê o texto de um perfil do Instagram (copiado com Ctrl+A/Ctrl+C ou vindo do OCR de um print)
 * e devolve os campos da conferência à mão. Nada é salvo aqui: o Gabriel confere e salva.
 * A ferramenta nunca abre o Instagram; só lê o que ele colou.
 */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const UFS = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO';
const CONSELHO = new RegExp(`\\b(CRO|CRM|CRP|CRBM|COREN|CREFITO|CRF|CRN|CRBIO)\\s*[-|/I:]?\\s*(${UFS})\\s*[-|/:]?\\s*(\\d{3,6})`);
/** Linhas da interface do Instagram (e do navegador) que não fazem parte da bio. */
const LINHA_INTERFACE = /^(seguir|seguindo|follow|following|enviar mensagem|mensagem|message|editar perfil|ver tradução|see translation|destaques|publicações|posts|reels|marcad[oa]s|tagged|mais|more|sugestões.*|seguido\(a\) por.*|seguido por.*|followed by.*|\d{1,2}:\d{2}|\d{2}\/\d{2}\/\d{4})$/i;
const LINHA_PARADA = /^(publicações|posts|reels|marcad[oa]s|tagged|destaques|seguido\(a\) por|seguido por|followed by)\b/i;
const DOMINIO = /(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com\.br|net\.br|org\.br|com|ly|ee|me|link|bio|site|page|app|net|org|br|io|co|gl|to|lnk\.bio|art|club|online|store|med\.br|odo\.br)(?:\/[^\s|,]*)?/i;

/** "76,7 mil" → 76700; "1.234" → 1234; "1,2 mi" → 1200000; "12.5K" → 12500. */
export function numeroAbreviado(numero, sufixo = '') {
  let n = String(numero).trim();
  const suf = String(sufixo || '').toLowerCase();
  const mult = /^(mil|k)/.test(suf) ? 1e3 : /^(mi|m)/.test(suf) ? 1e6 : 1;
  if (mult === 1) n = n.replace(/[.,](?=\d{3}(\D|$))/g, '');
  else n = n.replace(',', '.');
  const v = Math.round(Number(n) * mult);
  if (!Number.isFinite(v)) return null;
  // OCR lê "mil" como "mi" às vezes: clínica com mais de 20 milhões de seguidores é erro de leitura.
  if (mult === 1e6 && v > 20e6) return Math.round(Number(n) * 1e3);
  return v;
}

/** Junta "320" + "publicações" quando vêm em linhas separadas (texto copiado do navegador). */
function juntarNumeros(linhas) {
  const saida = [];
  for (let i = 0; i < linhas.length; i += 1) {
    if (/^[\d.,]+\s*(mil|mi|k|m)?$/i.test(linhas[i]) && linhas[i + 1] && /^(publica|posts?|seg|follow)/i.test(linhas[i + 1])) {
      saida.push(`${linhas[i]} ${linhas[i + 1]}`);
      i += 1;
    } else saida.push(linhas[i]);
  }
  return saida;
}

/** Corrige leituras comuns do OCR em links ("bit-ly" → "bit.ly"). */
function consertarLink(texto) {
  return texto.replace(/\bbit[-,\s]ly\b/gi, 'bit.ly').replace(/\blinktr[-,\s]ee\b/gi, 'linktr.ee').replace(/\bwa[-,\s]me\b/gi, 'wa.me')
    // "wa.me/3899…" vira "wa-nV3899…" ou "wa-me13899…" no print pequeno: o número logo depois confirma que é o link.
    .replace(/\bwa[^a-z0-9]{0,2}[mn][a-zA-Z]{0,2}[/\\|]?(?=\d{10,13}(?!\d))/gi, 'wa.me/');
}

function acharLink(linhas) {
  for (const linha of linhas) {
    for (const parte of consertarLink(linha).split(/\s+/)) {
      if (/@/.test(parte)) continue; // @perfil ou e-mail
      const m = DOMINIO.exec(parte);
      if (!m) continue;
      const url = m[0].replace(/[.)]+$/, '');
      if (/(^|\.|\/)(instagram|facebook|threads)\.(com|net)/i.test(url)) continue;
      if (!/[a-z]{2,}\.[a-z]/i.test(url)) continue;
      return { url: /^https?:\/\//i.test(url) ? url : `https://${url}`, linha };
    }
  }
  return null;
}

/** Data do último post: "há 3 dias", "2 sem", "3 de dezembro", "December 3, 2026", "03/12/2026". */
export function dataPublicacao(texto, hoje = new Date()) {
  const iso = (d) => d.toISOString().slice(0, 10);
  const menos = (dias) => { const d = new Date(hoje); d.setUTCDate(d.getUTCDate() - dias); return iso(d); };
  let m = /\bhá\s+(\d+)\s*(min|h|hora|d|dia|sem|semana|m[eê]s|meses)/i.exec(texto) || /^(\d+)\s*(min|h|d|sem)$/im.exec(texto) || /\b(\d+)\s*(day|week|hour)s?\s+ago\b/i.exec(texto);
  if (m) {
    const n = Number(m[1]);
    const u = m[2].toLowerCase();
    if (/^(min|h|hora|hour)/.test(u)) return iso(hoje);
    if (/^(d|dia|day)/.test(u)) return menos(n);
    if (/^(sem|week)/.test(u)) return menos(n * 7);
    return menos(n * 30);
  }
  const ano = (a, mes, dia) => {
    if (a) return Number(a);
    // Sem ano: este ano, a não ser que a data caia no futuro.
    const y = hoje.getUTCFullYear();
    return Date.UTC(y, mes, dia) > hoje.getTime() ? y - 1 : y;
  };
  m = /\b(\d{1,2})\s+de\s+([a-zç]{3,})\.?(?:\s+de\s+(\d{4}))?/i.exec(texto);
  if (m) {
    const mes = MESES.indexOf(m[2].slice(0, 3).toLowerCase());
    if (mes >= 0) return iso(new Date(Date.UTC(ano(m[3], mes, Number(m[1])), mes, Number(m[1]))));
  }
  m = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:,\s*(\d{4}))?\b/i.exec(texto);
  if (m) {
    const mes = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    if (Number(m[2]) <= 31) return iso(new Date(Date.UTC(ano(m[3], mes, Number(m[2])), mes, Number(m[2]))));
  }
  // dd/mm/aaaa fica de fora: no print, o relógio do Windows apareceria como "último post hoje".
  return null;
}

/**
 * @param {string} texto texto colado ou lido do print
 * @param {{usuario?:string, origem?:'texto'|'print', hoje?:Date, comData?:boolean}} op
 * @returns {{campos:Record<string,string>, avisos:string[], registro:string|null, usuarioConfere:boolean|null}}
 */
export function lerPerfil(texto, { usuario = '', origem = 'texto', hoje = new Date(), comData = true } = {}) {
  const linhas = juntarNumeros(String(texto || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean));
  const campos = {};
  const avisos = [];
  if (!linhas.length) return { campos, avisos: ['Nada para ler: cole o texto do perfil ou um print.'], registro: null, usuarioConfere: null };
  const tudo = linhas.join('\n');

  const usuarioConfere = usuario ? tudo.toLowerCase().includes(usuario.toLowerCase()) : null;
  if (usuarioConfere === false) avisos.push(`Não achei @${usuario} no que foi colado: confira se é o perfil certo.`);

  const NUM = '(\\d[\\d.,]*)\\s*(mil|mi|milh\\S*|k|m)?\\.?';
  const pub = new RegExp(`${NUM}\\s+(publica\\S*|posts?)\\b`, 'i').exec(tudo);
  const seg = new RegExp(`${NUM}\\s+(?!seguindo)(seg\\S*|followers)`, 'i').exec(tudo);
  if (seg) {
    const v = numeroAbreviado(seg[1], seg[2]);
    if (v != null) campos.seguidores = String(v);
  }
  if (pub) campos.publicacoes = String(numeroAbreviado(pub[1], pub[2]));

  // Bio e link: só o que vem depois da linha dos números, até a grade de posts.
  // Sem a linha dos números (ex.: print de um post), nada de bio nem link: a legenda do post não é a bio.
  const iNumeros = linhas.findLastIndex((l) => /(seguindo|a seguir|following|seg\S*|followers|publica\S*)/i.test(l) && /\d/.test(l));
  const depois = iNumeros >= 0 ? linhas.slice(iNumeros + 1) : [];
  const iFim = depois.findIndex((l) => LINHA_PARADA.test(l));
  const regiao = iFim >= 0 ? depois.slice(0, iFim) : depois;
  const link = acharLink(regiao);
  if (link) campos.linkBio = link.url;
  const bio = [];
  for (const l of regiao) {
    if (LINHA_PARADA.test(l)) break;
    if (LINHA_INTERFACE.test(l) || /^(a seguir|seguindo|following)\s*\d+$|^\d+\s*(seguindo|following)$/i.test(l)) continue;
    if (usuario && l.toLowerCase() === usuario.toLowerCase()) continue;
    bio.push(l);
    if (link && l === link.linha) break;
    if (bio.length >= 12) break;
  }
  if (bio.length) campos.bioTexto = bio.join('\n');

  const textoBio = campos.bioTexto || '';
  if (/agend|marc(ar|que)|consulta|avalia[çc]|whats|link abaixo|👇|⬇|book/i.test(textoBio)) campos.bioTemAgendar = 'sim';

  const fone = /(?:\+?55\s*)?\(?\b(\d{2})\)?\s*(9\s*\d{4})[-.\s]?(\d{4})\b/.exec(textoBio);
  if (fone) {
    const n = normalizarBR(`${fone[1]}${fone[2]}${fone[3]}`.replace(/\s/g, ''));
    if (n.ok) campos.whatsappNumero = formatarBR(n.numero);
  }

  if (comData) {
    const data = dataPublicacao(tudo, hoje);
    if (data) campos.ultimaPublicacao = data;
  }

  const conselho = CONSELHO.exec(tudo.replace(/\bCRO\s*I\s*(?=[A-Z]{2}\b)/g, 'CRO '));
  const registro = conselho ? `${conselho[1]}-${conselho[2]} ${conselho[3]}` : null;

  if (origem === 'print') avisos.push('Lido do print pelo OCR do Windows: confira número, link e bio letra por letra antes de salvar. Para ler exato, copie o texto do perfil (Ctrl+A, Ctrl+C) e cole.');
  const perfil = iNumeros >= 0;
  if (!perfil && !campos.ultimaPublicacao) avisos.push('Não achei a linha de publicações e seguidores nem uma data: cole o topo do perfil ou o primeiro post.');
  if (perfil && !campos.seguidores) avisos.push('Não achei o número de seguidores.');
  if (perfil && !campos.linkBio) avisos.push('Não achei link na bio (se não tem, deixe vazio).');
  if (perfil && !campos.ultimaPublicacao) avisos.push('A data do último post não aparece no topo do perfil: abra o primeiro post que não esteja fixado e anote a data.');
  return { campos, avisos, registro, usuarioConfere };
}
