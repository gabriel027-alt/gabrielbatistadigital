import { html, cru } from './html.js';
import { pagina, campoCsrf } from './layout.js';
import { diagnosticar, contaDaPerda, textoParaCliente } from '../diagnostico/especialista.js';

const reais = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const ORIGEM = { medido: 'medido pela ferramenta', marcado: 'marcado por você' };

function cartaoPonto(p) {
  return html`<article class="ponto" id="p-${p.id}">
    <h4>${p.titulo} <span class="suave">(${ORIGEM[p.origem]})</span></h4>
    <p><strong>O que vimos:</strong> ${p.vimos}</p>
    <p><strong>O que a clínica perde:</strong> ${p.perda}</p>
    <p><strong>Como resolver:</strong> ${p.solucao}</p>
    <p class="suave">Serviço: ${p.servicos.join(' · ')}</p>
    <p><strong>Na conversa:</strong> "${p.frase}"</p>
    <p><strong>Pergunta para confirmar:</strong> "${p.pergunta}"</p>
  </article>`;
}

/** Diagnóstico do especialista de um lead: pontos de perda, como resolver, roteiro e a conta do cliente. */
export function paginaDiagnostico(ctx, leadId, consulta = new URLSearchParams()) {
  const { ws } = ctx;
  const lead = ws.leads.obter(leadId);
  if (!lead) return null;
  const d = diagnosticar(ws, lead);
  const conta = contaDaPerda({ perdidos: consulta.get('perdidos'), ticket: consulta.get('ticket'), investimento: consulta.get('investimento') });
  const paraCliente = textoParaCliente(d, lead);
  const marcados = new Set(lead.diagnostico?.marcados || []);
  const manuais = d.etapas.flatMap((e) => e.itens.filter((i) => i.deteccao === 'manual'));

  const corpo = html`
  <p><a href="/lead/${lead.id}">← Voltar ao lead</a></p>
  <h1>Diagnóstico: ${lead.empresa}</h1>
  <div class="cartao proximo-passo" role="status"><p><strong>${d.resumo}</strong></p>
    <p class="suave">Sem IA e sem custo: o que a ferramenta mediu (site, perfil colado, anúncio) mais o que você marcou. A perda de cada ponto é o mecanismo, não um número; o número vem da própria clínica, na conversa.</p>
    <p class="suave">Na conversa: só depois que a pessoa responder. Nunca prometa resultado; nada de antes e depois fora da regra do CFM/CFO.</p></div>

  ${d.achados.length ? html`<section class="cartao secao" aria-labelledby="t-roteiro"><h2 id="t-roteiro">Roteiro da conversa</h2>
    <p class="suave">Os dois pontos mais caros e as perguntas que trazem o número da própria clínica. Uma mensagem por vez, no seu jeito.</p>
    <ol>${d.roteiro.map((r) => html`<li>${r}</li>`)}</ol>
    <div class="campo"><label for="para-cliente">Resumo para mandar ao cliente, se ele pedir (revise antes)</label>
      <textarea id="para-cliente" rows="9">${paraCliente}</textarea> <button class="botao pequeno" type="button" data-copiar="para-cliente">Copiar</button></div>
  </section>` : ''}

  <section class="cartao secao" aria-labelledby="t-conta"><h2 id="t-conta">Quanto isso custa para a clínica (a conta dela)</h2>
    <p class="suave">Pergunte e preencha com os números que a pessoa disser: quantos pacientes ela acha que perde por mês nesses pontos e o valor médio de um tratamento. A ferramenta não inventa esse número.</p>
    <form method="get" action="/lead/${lead.id}/diagnostico" class="linha-form">
      <div class="campo"><label for="c-perdidos">Pacientes perdidos por mês</label><input id="c-perdidos" name="perdidos" inputmode="decimal" value="${consulta.get('perdidos') || ''}"></div>
      <div class="campo"><label for="c-ticket">Valor médio de um tratamento (R$)</label><input id="c-ticket" name="ticket" inputmode="decimal" value="${consulta.get('ticket') || ''}"></div>
      <div class="campo"><label for="c-inv">Valor do projeto (R$, opcional)</label><input id="c-inv" name="investimento" inputmode="decimal" value="${consulta.get('investimento') || ''}"></div>
      <div class="campo" style="align-self:end"><button class="botao pequeno primario" type="submit">Calcular</button></div>
    </form>
    ${conta ? html`<p><strong>${reais(conta.mes)} por mês, ${reais(conta.ano)} por ano</strong>, pela conta da própria clínica.${conta.pagaCom ? html` O projeto se paga com <strong>${conta.pagaCom} paciente(s)</strong> a mais.` : ''}</p>
      <p class="suave">Use assim: "Pelo que você me contou, são uns ${reais(conta.mes)} por mês que ficam no caminho." É a conta dela, não uma promessa sua.</p>` : ''}
  </section>

  ${d.etapas.map((e) => html`<section class="cartao secao" aria-labelledby="t-${e.id}"><h2 id="t-${e.id}">${e.titulo}</h2>
    <p class="suave">${e.resumo}</p>
    ${e.itens.filter((i) => i.achado).map(cartaoPonto)}
    ${e.itens.some((i) => !i.achado && i.deteccao === 'auto') ? html`<p class="suave">Sem problema medido: ${e.itens.filter((i) => !i.achado && i.deteccao === 'auto').map((i) => i.titulo.toLowerCase()).join('; ')}.</p>` : ''}
    ${e.itens.some((i) => i.deteccao === 'pergunta') ? html`<details><summary>Perguntas desta etapa (só a clínica sabe)</summary>${e.itens.filter((i) => i.deteccao === 'pergunta').map((i) => html`<div class="ponto"><h4>${i.titulo}</h4><p><strong>Pergunta:</strong> "${i.pergunta}"</p><p><strong>Se for verdade, ela perde:</strong> ${i.perda}</p><p><strong>Como resolver:</strong> ${i.solucao} <span class="suave">(${i.servicos.join(' · ')})</span></p></div>`)}</details>` : ''}
  </section>`)}

  <section class="cartao secao" aria-labelledby="t-marcar"><h2 id="t-marcar">Marque o que você viu</h2>
    <p class="suave">O que a ferramenta não mede sozinha. Olhe o perfil (ou o print) e marque; o ponto entra no diagnóstico como "marcado por você".</p>
    <form method="post" action="/lead/${lead.id}/diagnostico">${campoCsrf(ctx.sessao)}
      ${manuais.map((i) => html`<label class="escolha"><input type="checkbox" name="marcados" value="${i.id}" ${marcados.has(i.id) ? cru('checked') : ''}> ${i.titulo}${i.comoConferir ? html` <span class="suave">(${i.comoConferir})</span>` : ''}</label>`)}
      <p><button class="botao pequeno primario" type="submit">Salvar o que vi</button></p>
    </form>
  </section>`;
  return pagina({ ...ctx, titulo: `Diagnóstico · ${lead.empresa}`, atual: 'buscar', corpo });
}
