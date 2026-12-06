import { TIPOS_SEM_AFIRMACAO } from './texto.js';

/**
 * Camada 1: prova por frase.
 * - Toda frase factual precisa de pelo menos uma prova existente do mesmo lead.
 * - Cada afirmação reconhecida exige a prova do tipo certo (ex.: "rola para o lado" exige a medição de largura).
 * - Todo número citado precisa aparecer na prova ligada (nada de número inventado).
 * - Na dúvida, a frase é tratada como factual.
 */

/** Afirmações que exigem um achado específico, em en/es/pt. */
export const AFIRMACOES = [
  { codigo: 'overflow-horizontal', re: /wider than the screen|scroll(?:s|ed)? sideways|horizontal scroll|más ancha que la pantalla|desplaza\w* hacia (?:el|un) lado|rola\w* para o lado|mais larga que a tela|mais larga do que o ecrã|desliza\w* para o lado/i },
  { codigo: 'menu-cortado', re: /menu (?:was|is|gets|appears) cut off|menú (?:sale|aparece|queda) cortado|menu (?:sai|aparece|fica|ficava) cortado/i },
  { codigo: 'sem-viewport', re: /desktop (?:layout|version) (?:shrunk|scaled)|shrunk down|versión de escritorio (?:reducida|encogida)|versão de (?:computador|desktop) (?:reduzida|encolhida)/i },
  { codigo: 'cta-outra-pagina', re: /separate (?:contact )?page|another page|otra página|outra página/i },
  { codigo: 'cta-abaixo-da-dobra', re: /after (?:a good amount of|some|a lot of|quite a bit of) scrolling|below the fold|tras (?:bastante )?desplaza|después de (?:bastante )?desplaza|depois de (?:bastante )?(?:rolar|deslizar)|só aparece\w* (?:depois|bem abaixo)/i },
  { codigo: 'sem-telefone-clicavel', re: /can(?:'|’)?t be tapped|(?:phone|number) (?:isn't|is not) (?:clickable|tappable)|no se puede tocar|não dá para tocar|não é clicável/i },
  { codigo: 'texto-pequeno', re: /text (?:shows up|appears) at|texto de los párrafos aparece|texto dos parágrafos aparece/i },
  { codigo: ['copyright-antigo', 'site-abandonado'], re: /©\s?\d{4}|copyright \d{4}/i },
  // Nota 2 (02/12/2026): perda concreta, só com a prova certa.
  { codigo: 'anuncio-ativo', re: /\bad (?:sends|takes|leads)|running ads|ad library|ads transparency|anúncio leva|vocês anunciam|biblioteca de anúncios|transparência de anúncios|anuncio lleva/i },
  { codigo: 'sem-site', re: /website of your own|no website|sem site próprio|não (?:tem|encontrei) (?:um )?site|sin sitio propio/i },
  { codigo: 'ssl-invalido', re: /not secure|certificate|certificado|conexão não segura|no es segur/i },
  { codigo: 'pagina-construtor', re: /\bcanva\b|\bwix\b|\bcarrd\b|google sites|website-builder|construtor de sites/i },
  { codigo: ['tela-bloqueada', 'sobreposicao'], re: /pop-up covers|janela cobre|ventana cubre/i },
  { codigo: 'link-pedido-quebrado', re: /page that doesn(?:'|’)t exist|página que não existe|página que no existe|\b404\b/i },
  { codigo: 'anos-no-mercado', re: /\bsince \d{4}|\bdesde \d{4}|\bover \d+ years|\b\d+\+? years|\bhá \d+ anos|\b\d+ años|\b\d+ anos/i },
  { codigo: 'avaliacoes', re: /\b\d+(?:[.,]\d)? stars?\b|\b\d+ (?:reviews|reseñas|avaliações|opiniones)\b/i },
];

/** Sinais de que a frase afirma algo sobre o lead ou o site dele. */
const FACTUAL = [
  /\bI (?:opened|visited|noticed|saw|checked|looked|found|tried|clicked)\b/i,
  /\b(?:abrí|visité|noté|vi|revisé|encontré)\b/i,
  /\b(?:abri|visitei|notei|reparei|vi|conferi|encontrei)\b/i,
  /\byour (?:website|site|homepage|home page|page|menu|form)\b.*\b(?:is|was|has|had|loads?|loaded|shows?|showed|appears?|opens?|scrolls?)\b/i,
  /\b(?:su|tu) (?:sitio|página|web|menú)\b.*\b(?:es|está|tiene|carga|muestra|aparece)\b/i,
  /\b(?:o seu|seu|o vosso) (?:site|sítio|página|menu)\b.*\b(?:é|está|tem|carrega|mostra|aparece)\b/i,
  /\b\d{2,}\b/,
];

export function pareceFactual(texto) {
  return FACTUAL.some((re) => re.test(texto)) || AFIRMACOES.some((a) => a.re.test(texto));
}

function numerosDe(texto) {
  return (texto.match(/\d[\d.,]*/g) || [])
    .map((n) => n.replace(/[.,](?=\d{3}\b)/g, '').replace(/[.,]$/, ''));
}

/**
 * @param {Array<{texto:string,tipo:string,provaIds?:string[]}>} frases
 * @param {Array<{id:string,leadId:string,codigo?:string,rotulo:string,valor:any}>} provas provas do lead
 * @returns {{ok:boolean, frases:Array<{indice:number, precisaProva:boolean, ok:boolean, problemas:string[], provas:string[]}>}}
 */
export function conferirProvas(frases, provas, leadId) {
  const porId = new Map(provas.filter((p) => p.leadId === leadId).map((p) => [p.id, p]));
  const resultado = frases.map((f, indice) => {
    const problemas = [];
    const ligadas = (f.provaIds || []).map((id) => porId.get(id)).filter(Boolean);
    const invalidas = (f.provaIds || []).filter((id) => !porId.has(id));
    if (invalidas.length) problemas.push(`prova inexistente ou de outro lead: ${invalidas.join(', ')}`);
    const semAfirmacao = TIPOS_SEM_AFIRMACAO.has(f.tipo) && !pareceFactual(f.texto);
    const precisaProva = !semAfirmacao && (f.tipo === 'fato' || f.tipo === 'forca' || pareceFactual(f.texto));
    if (precisaProva) {
      if (!ligadas.length) problemas.push('frase factual sem prova');
      for (const a of AFIRMACOES) {
        const codigos = [a.codigo].flat();
        if (a.re.test(f.texto) && !ligadas.some((p) => codigos.includes(p.codigo))) {
          problemas.push(`afirma "${f.texto.match(a.re)[0]}" sem a prova "${codigos.join('" ou "')}"`);
        }
      }
      const textoProvas = ligadas.map((p) => `${p.rotulo} ${JSON.stringify(p.valor)} ${p.url || ''}`).join(' ').replace(/[.,](?=\d{3}\b)/g, '');
      for (const n of numerosDe(f.texto)) {
        if (!textoProvas.includes(n)) problemas.push(`número ${n} não aparece na prova`);
      }
    }
    return { indice, precisaProva, ok: problemas.length === 0, problemas, provas: ligadas.map((p) => p.id) };
  });
  return { ok: resultado.every((r) => r.ok), frases: resultado };
}
