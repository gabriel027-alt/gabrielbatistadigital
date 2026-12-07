import { html, cru } from './html.js';
import { campoCsrf } from './layout.js';
import { opcoesElogio } from '../escrita/rascunhos.js';

/**
 * Elogio da 1ª mensagem, sem IA: você marca o que viu (a ferramenta monta a frase) ou escreve a sua,
 * e cola o print do perfil ou do site como prova. Usado na tela do lead e na Fila do dia.
 */
export function formElogio(ws, lead, ctx, { voltar = null } = {}) {
  const e = opcoesElogio(ws.textos(), lead);
  const atual = ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'elogio' && !p.obsoleta).at(-1);
  const marcadas = new Set(atual?.valor?.opcoes || []);
  const id = lead.id;
  const onde = lead.instagram ? `@${lead.instagram.usuario}` : 'o site';
  const abrir = lead.instagram ? `https://www.instagram.com/${lead.instagram.usuario}/` : lead.site;
  return html`<form method="post" action="/lead/${id}/elogio" class="elogio">${campoCsrf(ctx.sessao)}${voltar ? html`<input type="hidden" name="voltar" value="${voltar}">` : ''}
    <fieldset><legend>Elogio da 1ª mensagem: o que chamou sua atenção em ${onde}</legend>
    ${abrir ? html`<p class="ajuda"><a href="${abrir}" target="_blank" rel="noopener noreferrer">Abrir ${onde}</a> no seu navegador (sem seguir nem curtir), tire um print e cole abaixo.</p>` : ''}
    ${e ? html`<div class="opcoes-elogio">${Object.entries(e.opcoes).map(([k, o]) => html`<label class="escolha"><input type="checkbox" name="opcoes" value="${k}" ${marcadas.has(k) ? cru('checked') : ''}> ${o.rotulo}</label>`)}</div>
      <p class="ajuda">Marque até 3. A ferramenta monta a frase ("Gostei muito do seu perfil: o consultório lindo e…"), sem IA.</p>` : ''}
    <div class="campo"><label for="elogio-${id}">Ou escreva a sua frase (opcional; vale no lugar das opções)</label>
      <input id="elogio-${id}" name="elogio" type="text" maxlength="220" value="${atual && !(atual.valor?.opcoes || []).length ? atual.valor.texto : ''}" placeholder="Vi seu trabalho de harmonização, resultado bem natural, gostei muito."></div>
    <div class="campo"><span class="suave">Print do perfil ou do site: a ferramenta lê e sugere as opções</span>
      <p class="ajuda">Ao colar, o OCR do Windows lê o texto do print e marca as opções que o texto sustenta (resultado natural, explica, fala de perto, procedimentos, constância). "Consultório bonito" depende da foto: só você marca. Confira antes de salvar; o print fica guardado no lead como prova.</p>
      <p class="ajuda" data-status-elogio aria-live="polite"></p>
      <div class="colar-print" tabindex="0" data-colar-print data-sugerir-elogio="${id}" role="group" aria-label="Área para colar o print">
        <p>Clique aqui e cole o print (Ctrl+V), ou <label class="botao pequeno">escolha o arquivo<input type="file" accept="image/*" data-arquivo-print class="sr"></label></p>
        <img data-previa-print alt="Prévia do print colado" hidden>
      </div>
      <input type="hidden" name="print" data-campo-print></div>
    ${atual ? html`<p class="suave">Atual: "${atual.valor.texto}"${atual.captura ? ' (com print)' : ''}</p>` : ''}
    <button class="botao pequeno primario" type="submit">Salvar elogio</button>
    <p class="ajuda">Salvar já escreve (ou reescreve) as mensagens com este elogio, sem IA.</p>
    </fieldset>
  </form>`;
}
