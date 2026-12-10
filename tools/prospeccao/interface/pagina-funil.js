import { html, cru } from './html.js';
import { pagina, selo, campoCsrf } from './layout.js';
import { ETAPAS, montarFunil } from '../funil/funil.js';

const CANAL = { email: { icone: '✉', rotulo: 'e-mail' }, whatsapp: { icone: '◎', rotulo: 'WhatsApp' } };
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

/** Origem do lead em poucas palavras; anúncio e Instagram unidos aparecem junto. */
export function fonteCurta(lead) {
  const f = lead.fonte || '';
  const base = /^anúncio/.test(f) ? 'anúncio colado' : /^instagram/.test(f) ? 'Instagram (buscador)' : /^diretório/.test(f) ? f : f === 'expertise' ? 'Expertise.com' : f === 'colado' ? 'link colado' : /duckduckgo/.test(f) ? 'busca' : f || '—';
  const extras = [lead.anuncio && !/^anúncio/.test(f) ? 'anúncio' : null, lead.instagram && !/^instagram/.test(f) ? 'Instagram' : null].filter(Boolean);
  return extras.length ? `${base} + ${extras.join(' + ')}` : base;
}

function cartao(c, ctx) {
  const { lead, dias, proxima } = c;
  const canal = CANAL[c.canal] || { icone: '·', rotulo: c.canal };
  const link = `/lead/${lead.id}${proxima.ancora ? `#${proxima.ancora}` : ''}`;
  return html`<li class="cartao-funil${proxima.precisaDeMim ? ' precisa' : ''}">
    <a class="titulo" href="${link}">${lead.empresa}</a>
    <p class="suave">${lead.cidade || 'cidade a conferir'}${lead.regiao ? `, ${lead.regiao}` : ''} · <span aria-hidden="true">${canal.icone}</span> ${canal.rotulo}</p>
    <p class="suave">Fonte: ${fonteCurta(lead)}</p>
    <p class="linha"><span class="num" title="Nota de 0 a 100">Nota ${lead.nota ?? '—'}</span> · <span class="num">${dias} dia${dias === 1 ? '' : 's'}</span> nesta etapa</p>
    ${proxima.precisaDeMim ? html`<p>${selo('aprovacao', 'Precisa de você')}</p>` : ''}
    <p class="proxima"><strong>Próxima:</strong> ${proxima.texto}</p>
    ${proxima.acao?.tipo === 'aprovar' ? html`<form method="post" action="/rascunho/${proxima.acao.rascunhoId}/aprovar" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="voltar" value="/funil"><button class="botao pequeno primario" type="submit">Aprovar</button></form>` : ''}
  </li>`;
}

function seletor(nome, rotulo, opcoes, atual) {
  return html`<div class="campo"><label for="f-${nome}">${rotulo}</label><select id="f-${nome}" name="${nome}">
    <option value="">Todos</option>${opcoes.map((o) => html`<option value="${o}" ${o === atual ? cru('selected') : ''}>${nome === 'canal' ? (CANAL[o]?.rotulo || o) : o}</option>`)}</select></div>`;
}

export function paginaFunil(ctx, filtros = {}) {
  const { ws } = ctx;
  const { colunas, opcoes, conversao } = montarFunil(ws, filtros);
  const ativas = ETAPAS.filter((e) => !e.emBreve);
  const corpo = html`
<div class="cabeca"><div><h1>Funil</h1><p class="suave">Cada lead na etapa em que está. Os cartões só mudam de etapa pelas ações da tela do lead, com a lista de verificação; aqui não há arrastar.</p></div></div>
<form method="get" action="/funil" class="cartao filtros" aria-label="Filtros">
  <div class="linha-form">
    ${seletor('canal', 'Canal', opcoes.canal, filtros.canal)}
    ${seletor('nicho', 'Nicho', opcoes.nicho, filtros.nicho)}
    ${seletor('cidade', 'Cidade', opcoes.cidade, filtros.cidade)}
    ${seletor('idioma', 'Idioma', opcoes.idioma, filtros.idioma)}
  </div>
  <label class="escolha"><input type="checkbox" name="precisa" value="1" ${filtros.precisa ? cru('checked') : ''}> Só o que precisa de mim</label>
  <button class="botao pequeno" type="submit">Filtrar</button> <a class="botao pequeno" href="/funil">Limpar</a>
</form>
<section class="cartao contagens" aria-labelledby="t-cont"><h2 id="t-cont" class="sr">Contagens</h2>
  <ul class="contagem-etapas">${ativas.map((e) => html`<li><span class="num grande-p">${colunas[e.id].length}</span> ${e.rotulo}</li>`)}</ul>
  <p class="conversao">Enviados <span class="num">${conversao.enviados}</span> → responderam <span class="num">${conversao.responderam}</span> (${pct(conversao.responderam, conversao.enviados)}) → "yes" <span class="num">${conversao.sim}</span> (${pct(conversao.sim, conversao.enviados)})</p>
</section>
<div class="quadro-envolto" data-quadro>
<div class="quadro-controles" data-quadro-controles hidden>
  <button class="botao pequeno" type="button" data-quadro-ir="-1" aria-label="Ver mais colunas à esquerda" aria-controls="quadro">← <span>Ver mais colunas</span></button>
  <p class="suave" aria-live="polite" data-quadro-status></p>
  <button class="botao pequeno" type="button" data-quadro-ir="1" aria-label="Ver mais colunas à direita" aria-controls="quadro"><span>Ver mais colunas</span> →</button>
</div>
<div class="quadro" id="quadro" tabindex="0" role="region" aria-label="Colunas do funil">
  ${ETAPAS.map((e) => (e.emBreve
    ? html`<details class="coluna em-breve"><summary><span class="nome-coluna">${e.rotulo}</span> <span class="selo neutro" data-icone="·">em breve</span></summary><p class="suave">Aparece quando o fechamento (proposta, contrato e pagamento) existir.</p></details>`
    : html`<details class="coluna" open><summary><span class="nome-coluna">${e.rotulo}</span> <span class="num contador">${colunas[e.id].length}</span></summary>
      ${colunas[e.id].length ? html`<ul class="cartoes">${colunas[e.id].map((c) => cartao(c, ctx))}</ul>` : html`<p class="suave vazio-coluna">Nada aqui.</p>`}
    </details>`))}
</div>
</div>`;
  return pagina({ ...ctx, titulo: 'Funil', atual: 'funil', corpo, largo: true });
}
