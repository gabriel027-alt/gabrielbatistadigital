/**
 * Instagram, só leitura e SEM abrir o instagram.com.
 *
 * O Instagram é do Meta: o robots.txt do Meta proíbe robôs e os Termos de Coleta Automatizada exigem
 * permissão escrita (conferido em 03/12/2026). Então:
 * - os perfis vêm do resultado do buscador (`site:instagram.com nicho cidade`): título, endereço e o trecho
 *   que o buscador mostra (seguidores, publicações e parte da bio, quando aparecem);
 * - nada de login, DM, seguir ou curtir; a ferramenta nunca visita o perfil;
 * - o resto (link da bio, última publicação, chamada para agendar) o Gabriel confere à mão no perfil e
 *   anota na tela do lead: cada dado vira prova conferida, com o endereço do perfil.
 */
import { buscarDuckDuckGo, buscarTavily } from './fontes.js';

const RESERVADOS = new Set(['p', 'reel', 'reels', 'explore', 'accounts', 'stories', 'tv', 'direct', 'about', 'developer', 'legal', 'web', 'popular', 'tags', 'locations', 'challenge']);

/** Usuário do perfil a partir do endereço (posts, reels e páginas do Instagram ficam de fora). */
export function usuarioInstagram(url) {
  try {
    const u = new URL(url);
    if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return null;
    const partes = u.pathname.split('/').filter(Boolean);
    if (partes.length !== 1) return null;
    const usuario = partes[0].toLowerCase();
    if (RESERVADOS.has(usuario) || !/^[a-z0-9._]{2,30}$/.test(usuario)) return null;
    return usuario;
  } catch { return null; }
}

export const chaveInstagram = (usuario) => `instagram.com/${usuario}`;

/** "1.234 seguidores", "12,5 mil seguidores", "3.4K Followers", "1M seguidores". */
export function lerNumeroAbreviado(texto) {
  const m = /^([\d.,]+)\s*(mil|k|m|mi|milhões)?$/i.exec(texto.trim());
  if (!m) return null;
  let [, n, mult] = m;
  mult = (mult || '').toLowerCase();
  if (mult) n = n.replace(',', '.');
  else n = n.replace(/[.,](?=\d{3}\b)/g, '');
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return Math.round(v * (mult === 'mil' || mult === 'k' ? 1000 : ['m', 'mi', 'milhões'].includes(mult) ? 1e6 : 1));
}

/** Lê seguidores, publicações e bio do trecho do buscador (o que não aparecer fica nulo). */
export function lerTrechoInstagram(trecho = '') {
  const num = '([\\d.,]+\\s*(?:mil|k|m|mi)?)';
  const seg = new RegExp(`${num}\\s*(?:seguidores|followers)`, 'i').exec(trecho);
  const pub = new RegExp(`${num}\\s*(?:publicações|posts)`, 'i').exec(trecho);
  // Bio: o que vem depois das contagens ("... publicações - Veja as fotos ... de Nome (@usuario)" fica de fora).
  // Forma em inglês: "... Posts - Nome (@usuario) on Instagram: "bio"".
  const aspas = /on Instagram:\s*["“]\s*([\s\S]*?)(?:["”]|$)/i.exec(trecho);
  let bio = aspas ? aspas[1] : trecho.replace(/^.*?(publicações|posts)\s*[-–—:·]?\s*/i, '').replace(/(Veja as fotos|See Instagram photos|Ver fotos).*$/i, '');
  bio = bio.replace(/\s+/g, ' ').trim();
  if (!aspas && bio === trecho.trim() && (seg || pub)) bio = '';
  return {
    seguidores: seg ? lerNumeroAbreviado(seg[1]) : null,
    publicacoes: pub ? lerNumeroAbreviado(pub[1]) : null,
    bioTrecho: bio.slice(0, 300) || null,
  };
}

/** Nome do perfil a partir do título do resultado ("Clínica X (@clinicax) • Instagram photos and videos"). */
export function nomeDoTitulo(titulo = '', usuario = '') {
  const nome = titulo.replace(/\s*[(@].*$/, '').replace(/\s*[•|·-]\s*Instagram.*$/i, '').trim();
  return nome || usuario;
}

export function consultasInstagram({ nicho, cidade }) {
  return [`site:instagram.com ${nicho} ${cidade}`];
}

/** @ citados no trecho (sem o próprio). */
const arrobasDoTrecho = (trecho, usuario) => [...new Set([...String(trecho || '').matchAll(/@([a-z0-9._]{3,30})/gi)].map((m) => m[1].toLowerCase().replace(/\.$/, '')))].filter((h) => h !== usuario);

/**
 * Rede ou franquia: a bio cita duas ou mais contas com o mesmo começo do @ ("@marcacentro @marcanorte"
 * no perfil @marcasul). Cada unidade não decide o próprio marketing.
 */
export function redeNoTrecho(usuario, trecho) {
  const raiz = usuario.replace(/[^a-z0-9]/g, '').slice(0, 6);
  if (raiz.length < 6) return [];
  const irmas = arrobasDoTrecho(trecho, usuario).filter((h) => h.replace(/[^a-z0-9]/g, '').startsWith(raiz));
  return irmas.length >= 2 ? irmas : [];
}

/** Perfis comerciais do resultado do buscador, com a fonte de cada número. */
export function perfisDoResultado(resultados, consultadoEm, fonteNumeros = 'trecho do resultado do DuckDuckGo') {
  const vistos = new Set();
  const saida = [];
  for (const r of resultados) {
    const usuario = usuarioInstagram(r.url);
    if (!usuario || vistos.has(usuario)) continue;
    vistos.add(usuario);
    const t = lerTrechoInstagram(r.trecho || '');
    saida.push({
      titulo: nomeDoTitulo(r.titulo, usuario),
      url: `https://www.instagram.com/${usuario}/`,
      chave: chaveInstagram(usuario),
      fonte: 'instagram (resultado do buscador)',
      instagram: { usuario, ...t, trechoBusca: r.trecho || null, fonteNumeros, consultadoEm, ...(redeNoTrecho(usuario, r.trecho).length ? { rede: redeNoTrecho(usuario, r.trecho) } : {}) },
    });
  }
  return saida;
}

/**
 * Perfil de quem anuncia, pelo nome da página do anúncio (a Biblioteca mostra só "INSTAGRAM.COM", sem o @).
 * Lê só o resultado do buscador; o Gabriel confere o perfil à mão, como sempre.
 */
const normalizar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const PALAVRA_GENERICA = /^(dra?|doutora?|dr|clinica|clinic|estetica|estetico|esteta|harmonizacao|facial|odontologia|odontologica|odonto|dentista|dental|cirurgia|cirurgiao|cirurgica|plastica|plastico|dermatologia|medicina|medica|consultorio|instituto|centro|espaco|studio|estudio|beauty|saude|sorriso|pele|corpo|avancada|integrada|oficial|brasil|e|de|da|do|das|dos|em|the)$/;
/** Raiz da marca no @ (6 primeiras letras/números): unidades de uma rede costumam começar igual (@hufflifecanoas, @hufflifebarrasul). */
export const raizDaMarca = (usuario) => String(usuario || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
/** Palavras que identificam a página (sem as genéricas do nicho e sem as curtas). */
export function palavrasDoNome(nome) {
  return normalizar(nome).split(/[^a-z0-9]+/).filter((p) => p.length >= 3 && !PALAVRA_GENERICA.test(p));
}
/** "J.A" ou "Harmonização Facial": genérico demais para achar o perfil certo pelo nome. */
export const nomeGenerico = (nome) => palavrasDoNome(nome).length === 0;
/** Prenomes comuns no Brasil (simples e compostos), sem sobrenome nenhum. */
const PRENOME_COMUM = new Set(('maria ana clara julia juliana luiza luisa laura beatriz camila carolina fernanda gabriela gabriella isabela isabella larissa leticia mariana patricia paula rafaela renata vanessa amanda bruna carla daniela eduarda fabiana flavia helena jessica karina lais livia lucia luciana marcela natalia priscila sabrina sara sarah tatiana thais vitoria aline adriana alice andressa bianca cristina debora elisa erica giovanna heloisa ingrid jaqueline joana kelly lara lorena manuela marina monica nathalia raquel regina sandra silvia simone sofia sophia tamires valeria viviane yasmin cecilia luana jose joao pedro paulo lucas gabriel rafael felipe bruno carlos daniel eduardo fernando gustavo henrique joaquim leonardo marcelo marcos mateus matheus ricardo rodrigo thiago tiago vinicius andre antonio diego fabio guilherme igor julio leandro luiz luis marcio otavio renato roberto sergio victor vitor').split(' '));
/**
 * "Dra Maria Clara": só prenomes, sem sobrenome. O buscador acha qualquer pessoa com esse nome
 * (em 10/12/2026 veio uma oftalmologista de outro estado). Nesses casos a ferramenta pede o @.
 */
export const soPrenome = (nome) => {
  const palavras = palavrasDoNome(nome);
  return palavras.length > 0 && palavras.every((p) => PRENOME_COMUM.has(p));
};

export async function buscarPerfilPorNome(nome, buscar = fetch, { relogio = Date.now, pais = 'BR', tavily = null } = {}) {
  const limpo = String(nome || '').replace(/["]/g, '').trim();
  if (!limpo || nomeGenerico(limpo)) return null;
  // Com a chave da Tavily, a busca vai pela API (não bloqueia); sem ela, pelo DuckDuckGo.
  const resultados = tavily
    ? await buscarTavily(`${limpo} instagram`, tavily, buscar, { dominios: ['instagram.com'] })
    : await buscarDuckDuckGo(`site:instagram.com "${limpo}"`, buscar, { pais });
  // Só vale o perfil cujo @ ou nome tem as palavras próprias da página: com duas ou mais (nome e sobrenome),
  // precisam bater pelo menos duas, senão "Laís Silveira" pegaria "Gabriela Silveira".
  const palavras = palavrasDoNome(limpo);
  const minimo = Math.min(2, palavras.length);
  const bateNoArroba = (h) => palavras.filter((w) => normalizar(h).replace(/[^a-z0-9]/g, '').includes(w)).length >= minimo;
  const perfil = perfisDoResultado(resultados, new Date(relogio()).toISOString(), tavily ? 'trecho do resultado da Tavily' : 'trecho do resultado do DuckDuckGo')
    .find((p) => {
      const doTitulo = palavrasDoNome(p.titulo);
      const bate = (w) => normalizar(p.instagram.usuario).replace(/[^a-z0-9]/g, '').includes(w) || doTitulo.includes(w);
      // O primeiro nome precisa bater sempre: uma página "Dra <nome> <sobrenome> <sobrenome>" casou com o perfil
      // de outra pessoa só pelos dois sobrenomes (11/12/2026).
      return bate(palavras[0]) && palavras.filter(bate).length >= minimo;
    }) || null;
  if (!perfil) return null;
  // Perfil pessoal que aponta o profissional na bio ("@dra.nome"): quem anuncia é o profissional.
  const profissional = arrobasDoTrecho(perfil.instagram.trechoBusca, perfil.instagram.usuario).find((h) => /^dr/.test(h) && bateNoArroba(h));
  if (!profissional || /^dr/.test(perfil.instagram.usuario)) return perfil;
  return {
    ...perfil,
    url: `https://www.instagram.com/${profissional}/`,
    chave: chaveInstagram(profissional),
    instagram: { usuario: profissional, seguidores: null, publicacoes: null, bioTrecho: null, trechoBusca: perfil.instagram.trechoBusca, fonteNumeros: perfil.instagram.fonteNumeros, consultadoEm: perfil.instagram.consultadoEm, perfilPessoal: perfil.instagram.usuario },
  };
}

/** Busca perfis no buscador. Uma consulta por item, com o mesmo controle de bloqueio da busca normal. */
export async function buscarPerfisInstagram(pedido, buscar = fetch, relogio = Date.now) {
  const saida = [];
  for (const q of consultasInstagram(pedido)) saida.push(...(await buscarDuckDuckGo(q, buscar, { pais: pedido.pais })));
  return perfisDoResultado(saida, new Date(relogio()).toISOString());
}
