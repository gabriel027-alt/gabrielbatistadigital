/** Template HTML com escape automático. Só `cru()` passa sem escape. */
class Seguro {
  constructor(texto) {
    this.texto = texto;
  }
  toString() {
    return this.texto;
  }
}

export const cru = (s) => new Seguro(String(s));

export function esc(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function render(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Seguro) return v.texto;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

export function html(partes, ...valores) {
  let saida = partes[0];
  valores.forEach((v, i) => {
    saida += render(v) + partes[i + 1];
  });
  return new Seguro(saida);
}

export function dataHora(iso, fuso = 'America/Sao_Paulo') {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}
