import { html } from './html.js';
import { campoCsrf } from './layout.js';
import { ETAPAS, MOMENTOS, normalizar, respostasProprias, falaPara } from '../nucleo/conversa.js';

/**
 * Copiloto da conversa, na página do lead: escreva o que a pessoa disse e aparecem as falas que servem (busca no
 * navegador, sem IA); "Pedir à IA" escreve 3 opções na voz do Gabriel pelo Claude Code dele; e ele salva as próprias
 * respostas para a próxima vez. Sem JavaScript, a biblioteca inteira continua aberta por etapa.
 */
function momento(m, lead, ctx) {
  const chave = normalizar(`${m.quando} ${(m.palavras || []).join(' ')}`);
  return html`<div class="momento" data-etapa="${m.etapa}" data-chave="${chave}" data-palavras="${(m.palavras || []).map(normalizar).join('|')}">
    <p><strong>${m.quando}</strong>${m.propria ? html` <span class="sua">(sua)</span>` : ''}</p>
    <p class="fala">${falaPara(m, lead)}</p>
    ${m.depois ? html`<p class="ajuda">${m.depois}</p>` : ''}
    ${m.propria ? html`<form method="post" action="/conversa/resposta/apagar" class="linha-form" data-confirmar="Apagar esta resposta sua?">${campoCsrf(ctx.sessao)}<input type="hidden" name="id" value="${m.id}"><input type="hidden" name="lead" value="${lead.id}"><button class="botao pequeno secundario" type="submit">Apagar</button></form>` : ''}
  </div>`;
}

export function cartaoCopiloto(lead, ctx) {
  if (lead.canal !== 'whatsapp') return '';
  const proprias = respostasProprias(ctx.ws);
  const todos = [...proprias, ...MOMENTOS];
  const opcoesEtapa = Object.entries(ETAPAS).map(([k, v]) => html`<option value="${k}">${v}</option>`);
  return html`<section class="cartao secao" id="copiloto" aria-labelledby="t-copiloto" data-copiloto="${lead.id}"><h2 id="t-copiloto">Copiloto da conversa</h2>
    <p class="suave">Durante a ligação ou no WhatsApp: escreva o que a pessoa disse e as respostas que servem aparecem na hora. Para algo novo, "Pedir à IA" escreve 3 opções no seu jeito de falar.</p>
    <form class="copiloto-form">${campoCsrf(ctx.sessao)}
      <div class="campo"><label for="cop-etapa">Com quem você está falando</label><select id="cop-etapa" name="etapa" data-copiloto-etapa>${opcoesEtapa}</select></div>
      <div class="campo largo"><label for="cop-disse">O que a pessoa disse</label><textarea id="cop-disse" name="disse" rows="2" data-copiloto-disse placeholder="ela não atende esse tipo de ligação"></textarea></div>
      <details><summary>O que já aconteceu nesta conversa (opcional, ajuda a IA)</summary><div class="campo largo"><textarea name="contexto" rows="2" data-copiloto-contexto placeholder="a recepção já tinha dito que ia repassar; agora passou para o marido da doutora"></textarea></div></details>
      <p><button class="botao" type="button" data-copiloto-ia>Pedir à IA (3 opções)</button> <span class="suave" data-copiloto-status role="status"></span></p>
    </form>
    <div data-copiloto-saida hidden><h3>Da IA</h3><pre class="fala-ia" data-copiloto-texto></pre><p class="ajuda">Gostou de uma? Salve abaixo, em "Salvar uma resposta minha", para ela aparecer na busca.</p></div>
    <div data-copiloto-resultados hidden><h3>Respostas que servem</h3><div data-copiloto-lista></div></div>
    <details><summary>Todas as respostas, por etapa (${todos.length})</summary>
      ${Object.entries(ETAPAS).map(([k, v]) => {
        const doTipo = todos.filter((m) => m.etapa === k);
        return doTipo.length ? html`<details><summary>${v} (${doTipo.length})</summary>${doTipo.map((m) => momento(m, lead, ctx))}</details>` : '';
      })}
    </details>
    <details><summary>Salvar uma resposta minha</summary>
      <form method="post" action="/conversa/resposta">${campoCsrf(ctx.sessao)}<input type="hidden" name="lead" value="${lead.id}">
        <div class="campo"><label for="cop-n-etapa">Etapa</label><select id="cop-n-etapa" name="etapa">${opcoesEtapa}</select></div>
        <div class="campo largo"><label for="cop-n-quando">Quando disserem…</label><input id="cop-n-quando" name="quando" type="text" required placeholder="a doutora só decide com o marido"></div>
        <div class="campo largo"><label for="cop-n-fala">Eu respondo…</label><textarea id="cop-n-fala" name="fala" rows="3" required placeholder="Perfeito, então vamos marcar 10 minutos com os dois juntos?"></textarea>
          <p class="ajuda">Pode usar {nome}, {dor}, {secretaria}, {cidade} e {nicho}: a ferramenta troca pelos dados de cada lead.</p></div>
        <div class="campo largo"><label for="cop-n-palavras">Palavras que a pessoa costuma usar (separadas por vírgula, opcional)</label><input id="cop-n-palavras" name="palavras" type="text" placeholder="marido, sócio, decidir junto"></div>
        <button class="botao" type="submit">Salvar resposta</button></form>
      <p class="ajuda">As suas respostas valem para todos os leads e ficam só neste computador.</p>
    </details>
  </section>`;
}
