/**
 * Franquias ficam de fora: o site é da rede, não do dono local (regra da rodada manual de 29/11).
 * Lista por marca + sinais no texto da página (analise/medir.js → `franquia`).
 */
export const MARCAS_FRANQUIA = [
  // limpeza
  'the maids', 'molly maid', 'two maids', 'merry maids', 'maidpro', 'maid pro', 'the cleaning authority', 'maid brigade',
  'home clean heroes', 'maid right', 'sparkle maid', 'jan-pro', 'jani-king', 'coverall', 'servicemaster', 'office pride', 'anago',
  'stratus building solutions', 'chem-dry', 'stanley steemer', 'servpro', 'mr. handyman', 'molly-maid',
  // jardinagem e pragas
  'the grounds guys', 'weed man', 'lawn doctor', 'trugreen', 'terminix', 'orkin', 'truly nolen', 'aptive', 'mosquito joe', 'mosquito squad', 'rollins',
  // saúde
  'aspen dental', 'western dental', 'heartland dental', 'pacific dental', 'smile brands', 'bright now', 'athletico', 'ati physical therapy', 'select physical therapy', 'upstream rehabilitation',
];

const normalizar = (s) => (s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** @returns {string|null} marca encontrada */
export function marcaFranquia({ titulo = '', dominio = '' }) {
  const t = ` ${normalizar(titulo)} `;
  const d = (dominio || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const marca of MARCAS_FRANQUIA) {
    const m = normalizar(marca);
    if (t.includes(` ${m} `) || (m.replace(/ /g, '').length >= 6 && d.includes(m.replace(/ /g, '')))) return marca;
  }
  return null;
}
