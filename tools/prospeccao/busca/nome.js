/**
 * Nome da empresa: o título da página quase nunca é o nome ("House Cleaning Service Charlotte NC").
 * Ordem de confiança: lista de diretório (Expertise) e schema.org > og:site_name > texto alternativo
 * do logo > trecho do título. Se ninguém convence, a saudação fica neutra e a lista de verificação pede conferência.
 */
const GENERICAS = new Set(('house home homes residential commercial office move moving out in deep green eco organic professional '
  + 'cleaning clean cleaners cleaner services service maid maids janitorial housekeeping company co llc inc corp '
  + 'best top affordable reliable trusted local near me on demand and the of for your a & | - · nc sc va ga fl tx '
  + 'welcome home page official site website quote free book online').split(' '));
const NICHO = /\b(house|home|residential|commercial|office|deep|move[- ]out)\s+clean(?:ing|ers)?\b|\bclean(?:ing|ers) (?:services?|company)\b|\bmaid services?\b|\bjanitorial\b/i;
const ESTADOS = /\b(A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;

export function limparNome(s) {
  return String(s || '')
    .replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/[®™©]/g, '')
    .replace(/[\p{Extended_Pictographic}\u{1F3C5}\u{1F947}-\u{1F949}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parece título de página (palavras genéricas, cidade, estado), não nome de empresa? */
export function pareceTitulo(nome, { cidade = '', regiao = '' } = {}) {
  const n = limparNome(nome);
  if (!n || n.length < 3) return true;
  if (n.length > 45 || /[|–—]|\s-\s/.test(n)) return true;
  if (/^(home|welcome|homepage|página inicial|inicio)\b/i.test(n)) return true;
  // Nome do construtor da página (og:site_name "Canva"), nunca o da clínica.
  if (/^(canva|wix(\.com)?|linktree|carrd|google sites|notion|beacons|taplink|webnode|godaddy|weebly|wordpress(\.com)?|blogger|site123|jimdo|squarespace)$/i.test(n)) return true;
  const palavras = n.toLowerCase().replace(/[,.:;!?()]/g, ' ').split(/\s+/).filter(Boolean);
  const cid = cidade.toLowerCase().split(/\s+/).filter(Boolean);
  const distintas = palavras.filter((p) => !GENERICAS.has(p) && !cid.includes(p) && p !== regiao.toLowerCase());
  if (!distintas.length) return true;
  const temLugar = (cidade && new RegExp(`\\b${cidade.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(n)) || ESTADOS.test(n);
  return Boolean(temLugar && NICHO.test(n));
}

/**
 * @param {{ogSiteName?:string, schemaNome?:string, logoAlt?:string, titulo?:string, nomeDiretorio?:string, dominio?:string, cidade?:string, regiao?:string}} f
 * @returns {{nome:string, fonte:string, confianca:'alta'|'media'|'baixa'}}
 */
export function escolherNome(f) {
  // Lead de busca ampla não tem cidade (null): o padrão '' do parâmetro só vale para undefined.
  const ctx = { cidade: f.cidade || '', regiao: f.regiao || '' };
  const candidatos = [
    ['lista do diretório', f.nomeDiretorio, 'alta'],
    ['schema.org', f.schemaNome, 'alta'],
    ['og:site_name', f.ogSiteName, 'alta'],
    ['texto do logo', f.logoAlt && !/^(?:(?:brand|site|company|main|header|footer|our|the)\s+)*logo(?:\s+image)?$/i.test(f.logoAlt.trim()) ? f.logoAlt.replace(/\s*logo\s*$/i, '') : null, 'media'],
  ];
  for (const [fonte, valor, confianca] of candidatos) {
    const v = limparNome(valor);
    if (v && !pareceTitulo(v, ctx)) return { nome: v, fonte, confianca };
    // og:site_name e logo às vezes repetem o título inteiro: tenta os trechos.
    if (v && /[|–—]|\s-\s/.test(v)) {
      const trecho = v.split(/\s*[|–—]\s*|\s+-\s+/).map(limparNome).reverse().find((t) => !pareceTitulo(t, ctx));
      if (trecho) return { nome: trecho, fonte: `${fonte} (trecho)`, confianca: 'media' };
    }
  }
  // Nome do perfil no Instagram: ao contrário do título de site, o nome vem no começo
  // ("Patrícia B. - Harmonização, Botox Facial"); a especialidade vem depois.
  if (f.nomePerfil) {
    const v = limparNome(f.nomePerfil);
    const doPerfil = pareceTitulo(v, ctx) ? v.split(/\s*[|–—·]\s*|\s+-\s+/).map(limparNome).find((t) => !pareceTitulo(t, ctx)) : v;
    if (doPerfil) return { nome: doPerfil, fonte: 'nome do perfil no Instagram', confianca: 'media' };
  }
  const trechos = limparNome(f.titulo).split(/\s*[|–—:·]\s*|\s+-\s+/).map(limparNome).filter(Boolean);
  // O nome costuma vir depois do "|"; o começo costuma ser a palavra-chave.
  const doTitulo = [...trechos].reverse().find((t) => !pareceTitulo(t, ctx));
  if (doTitulo) return { nome: doTitulo, fonte: 'título da página', confianca: 'media' };
  return { nome: limparNome(trechos[0]) || f.dominio, fonte: trechos[0] ? 'título da página (parece título)' : 'domínio', confianca: 'baixa' };
}
