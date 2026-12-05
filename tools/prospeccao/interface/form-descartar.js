import { html } from './html.js';
import { campoCsrf } from './layout.js';

/** Motivos rápidos para descartar de cara, sem precisar escrever rascunho antes. */
export const MOTIVOS_DESCARTE = [
  'grande demais (influenciador, rede ou franquia)',
  'já tem site e atendimento bons',
  'não é clínica do nicho',
  'fora da região',
  'repetido',
  'sem contato público',
];

// Antes de aprovar. Aprovado já está na fila: ali se usa "Cancelar".
const PODE = new Set(['analisando', 'analisado', 'conferir', 'rascunho']);

/** Descartar de cara, em qualquer fase antes da aprovação. Some das buscas e da Fila do dia. */
export function formDescartar(lead, ctx, { voltar = null, compacto = false } = {}) {
  if (!PODE.has(lead.estado)) return '';
  const id = `motivo-${lead.id}${compacto ? '-c' : ''}`;
  return html`<form method="post" action="/lead/${lead.id}/descartar" class="inline descartar" data-confirmar="Descartar este lead? Ele não aparece mais nas buscas.">${campoCsrf(ctx.sessao)}${voltar ? html`<input type="hidden" name="voltar" value="${voltar}">` : ''}
    <label for="${id}" class="sr">Motivo do descarte</label>
    <select id="${id}" name="motivo">${MOTIVOS_DESCARTE.map((m) => html`<option value="${m}">${m}</option>`)}</select>
    <button class="botao pequeno perigo" type="submit">Descartar</button></form>`;
}
