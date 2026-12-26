import { html, dataHora } from './html.js';
import { pagina, selo, campoCsrf } from './layout.js';
import { listaDeVerificacao } from '../regras/checklist.js';
import { situacaoLimite } from '../regras/limite.js';
import { formatarHora } from '../regras/agenda.js';
import { linkWaMe, formatarBR } from '../regras/whatsapp.js';
import { montarCorpo } from '../qualidade/texto.js';
import { APOS_RESPOSTA } from '../escrita/escritor-modelo.js';
import { formElogio } from './form-elogio.js';
import { formDescartar } from './form-descartar.js';
import { porPrioridade } from '../nucleo/prioridade.js';
import { toqueDevido, conversaPendente } from '../nucleo/sequencia.js';
import { cartaoToque, cartaoConversa } from './cartao-roteiro.js';
import { painelRetornos, trilhaDe, diaDe, ETAPAS } from '../nucleo/retorno.js';

/**
 * Fila do dia: tudo o que a rodada deixou pronto, numa tela só, na ordem do que rende mais.
 * A ferramenta faz o resto sozinha; aqui ficam só os passos que precisam de você
 * (elogio, aprovar, tocar no link e enviar). Nada sai sozinho.
 */
const VOLTAR = '/fila-do-dia';

function mensagens(rascunho) {
  const n = Math.max(0, ...rascunho.frases.map((f) => f.paragrafo ?? 0));
  return Array.from({ length: n + 1 }, (_, i) => montarCorpo(rascunho.frases.filter((f) => (f.paragrafo ?? 0) === i)).trim()).filter(Boolean);
}

const campoVoltar = html`<input type="hidden" name="voltar" value="${VOLTAR}">`;

function copiavel(id, rotulo, texto, linhas = 3) {
  return html`<div class="campo"><label for="${id}">${rotulo}</label><textarea id="${id}" readonly rows="${linhas}">${texto}</textarea> <button class="botao pequeno" type="button" data-copiar="${id}">Copiar</button></div>`;
}

function cartaoEnviar(ws, ctx, f, agora) {
  const lead = ws.leads.obter(f.leadId);
  const r = ws.rascunhos.obter(f.rascunhoId);
  if (!lead || !r) return '';
  const agoraOk = Date.parse(f.agendadoPara) <= agora;
  const whats = (f.canal || r.canal) === 'whatsapp';
  const msgs = r.sequencia ? mensagens(r) : [montarCorpo(r.frases)];
  return html`<article class="cartao" id="env-${f.id}"><h3><a href="/lead/${lead.id}">${lead.empresa}</a> <span class="suave">nota ${lead.nota ?? '–'}</span></h3>
    <p>${agoraOk ? selo('aprovacao', 'Enviar agora') : selo('neutro', `A partir de ${formatarHora(Date.parse(f.agendadoPara), f.fusoDestino)} (horário de lá)`)}</p>
    ${whats
      ? html`<p class="suave">Do WhatsApp Business do chip, nunca do principal. Para: ${formatarBR(lead.whatsapp?.numero || '')}</p>
        <p><a class="botao primario" href="${linkWaMe(lead.whatsapp?.numero || '', msgs[0])}" target="_blank" rel="noopener noreferrer">1. Abrir no WhatsApp com a mensagem 1</a></p>
        ${msgs.length > 1 && r.sequencia ? copiavel(`fd-${f.id}-2`, '2. Um ou dois minutos depois, copie e mande a mensagem 2', msgs[1]) : ''}`
      : html`<p><a class="botao primario" href="/lead/${lead.id}#enviar">Abrir o texto do e-mail</a></p>`}
    <form method="post" action="/fila/${f.id}/enviado" class="inline" data-confirmar="Confirma que você enviou ${whats ? 'pelo WhatsApp do chip' : 'pelo Gmail'}?">${campoCsrf(ctx.sessao)}${campoVoltar}<button class="botao" type="submit">${whats && r.sequencia ? '3. Já enviei as duas' : 'Já enviei'}</button></form>
  </article>`;
}

const TRILHA = { 'sem-resposta': 'Sem resposta', retomada: 'Sem resposta desde dezembro', repassar: 'Ia repassar', google: 'Perguntei do Google', previa: 'Mandei a prévia', preco: 'Mandei o valor' };
const dataCurta = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/** Um retorno devido hoje: o texto pronto, o link do WhatsApp e os botões. */
function cartaoRetorno({ lead, r }, ctx) {
  const id = `ret-${lead.id}`;
  const fala = /^\((Áudio|Ligação)/.test(r.texto);
  const form = (op, rotulo, classe = 'botao', extra = '') => html`<form method="post" action="/lead/${lead.id}/retorno" class="inline"${extra ? ` data-confirmar="${extra}"` : ''}>${campoCsrf(ctx.sessao)}${campoVoltar}<input type="hidden" name="op" value="${op}"><button class="${classe}" type="submit">${rotulo}</button></form>`;
  return html`<article class="cartao" id="${id}"><h3><a href="/lead/${lead.id}">${lead.empresa}</a> <span class="suave">${TRILHA[r.trilha]} · ${r.titulo.toLowerCase()}${r.ultimo ? ' · último retorno' : ''}</span></h3>
    ${copiavel(`${id}-t`, fala ? 'Roteiro' : 'Mensagem', r.texto, 3)}
    <p>${!fala && lead.whatsapp?.numero ? html`<a class="botao primario" href="${linkWaMe(lead.whatsapp.numero, r.texto)}" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp com o texto</a> ` : ''}${form('feito', fala ? 'Feito' : 'Já mandei', fala ? 'botao primario' : 'botao')} ${form('pular', 'Pular este passo', 'botao pequeno')} ${form('encerrar', 'Encerrar a cadência', 'botao pequeno', 'Encerrar a cadência deste lead? Ele não volta mais na Fila.')}</p>
  </article>`;
}

/** Respondeu e a conversa parou, mas a ferramenta não sabe em que pé: um clique diz. */
function linhaSemEtapa(lead, ctx) {
  return html`<li><div><a href="/lead/${lead.id}"><strong>${lead.empresa}</strong></a> <span class="suave">${lead.cidade || ''}</span></div>
    <div>${Object.entries(ETAPAS).map(([etapa, rotulo]) => html`<form method="post" action="/lead/${lead.id}/retorno" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<input type="hidden" name="op" value="aguardando"><input type="hidden" name="etapa" value="${etapa}"><button class="botao pequeno" type="submit" title="${rotulo}">${{ repassar: 'Ia repassar', google: 'Perguntei do Google', previa: 'Mandei a prévia', preco: 'Mandei o valor' }[etapa]}</button></form>`)} <form method="post" action="/lead/${lead.id}/retorno" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<input type="hidden" name="op" value="encerrar"><button class="botao pequeno" type="submit">Não vale retomar</button></form></div></li>`;
}

function cartaoAprovar(ws, ctx, r, agora) {
  const lead = ws.leads.obter(r.leadId);
  if (!lead) return '';
  let lista;
  try { lista = listaDeVerificacao(ws, r.id, agora); } catch { lista = { liberado: false, itens: [] }; }
  const faltam = lista.itens.filter((i) => !i.ok);
  const precisaElogio = faltam.some((i) => i.id === 'elogio');
  const msgs = r.sequencia ? mensagens(r).slice(0, APOS_RESPOSTA) : [montarCorpo(r.frases)];
  return html`<article class="cartao" id="apr-${r.id}"><h3><a href="/lead/${lead.id}">${lead.empresa}</a> <span class="suave">nota ${lead.nota ?? '–'} · ${lead.cidade || 'cidade a conferir'} · ${lead.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'}</span></h3>
    <p class="motivo">${(lead.motivos || []).slice(0, 2).map((m) => m.motivo).join(' · ')}</p>
    ${msgs.map((t, i) => html`<p class="texto"><span class="suave">${r.sequencia ? `Mensagem ${i + 1}: ` : ''}</span>${t}</p>`)}
    ${r.sequencia ? html`<p class="suave">As mensagens com a dor e a solução ficam para depois que a pessoa responder.</p>` : ''}
    ${precisaElogio ? formElogio(ws, lead, ctx, { voltar: VOLTAR }) : ''}
    ${lista.liberado
      ? html`<form method="post" action="/rascunho/${r.id}/aprovar" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<button class="botao primario" type="submit">${lista.ensaio ? 'Aprovar (ensaio)' : 'Aprovar'}</button></form>`
      : html`<p>${selo('atencao', 'Falta')} ${faltam.map((i) => i.rotulo).join(', ')} · <a href="/lead/${lead.id}">resolver no lead</a></p>`}
    <p>${formDescartar(lead, ctx, { voltar: VOLTAR, compacto: true })}</p>
  </article>`;
}

export function paginaFilaDia(ctx) {
  const { ws } = ctx;
  const config = ws.config();
  const agora = ws.relogio();
  const limWhats = situacaoLimite(ws, agora, 'whatsapp');
  const limEmail = situacaoLimite(ws, agora, 'email');
  const fila = ws.fila.filtrar((f) => f.estado === 'agendado').sort((a, b) => a.agendadoPara.localeCompare(b.agendadoPara));
  // Anúncio do Meta primeiro; Instagram só no topo quando se enquadra totalmente (nucleo/prioridade.js).
  const prontos = ws.rascunhos.filtrar((r) => r.estado === 'pronto' && ws.leads.obter(r.leadId)).sort((a, b) => porPrioridade(ws.leads.obter(a.leadId), ws.leads.obter(b.leadId)));
  const semRascunho = ws.leads.filtrar((l) => l.estado === 'analisado').sort(porPrioridade);
  const conferir = ws.leads.filtrar((l) => l.estado === 'conferir').sort(porPrioridade);
  const aguardando = ws.leads.filtrar((l) => l.estado === 'enviado');
  // Conversas marcadas, ligações, áudios e projetos de exemplo devidos hoje, cada um com o texto do lead.
  const conversas = ws.leads.filtrar((l) => conversaPendente(l));
  const ordemToque = { ligacao: 0, audio: 1, previa: 2 };
  const ret = painelRetornos(ws, agora);
  // A sequência antiga (projeto, áudio, ligação) só vale para quem ainda não está na cadência de retorno.
  const toques = ws.leads.filtrar((l) => !trilhaDe(l, diaDe(agora)) && toqueDevido(l, agora)).sort((a, b) => ordemToque[toqueDevido(a, agora).tipo] - ordemToque[toqueDevido(b, agora).tipo] || porPrioridade(a, b));
  const passos = ret.hoje.length + ret.semEtapa.length + conversas.length + toques.length + fila.length + prontos.length + semRascunho.length + conferir.length;

  const corpo = html`
<div class="cabeca"><div><h1>Fila do dia</h1><p class="suave">A rodada busca, analisa e escreve sozinha. Aqui ficam só os passos que precisam de você, em ordem: enviar, aprovar, escrever, conferir. Nada sai sozinho.</p></div></div>
<p class="suave">Hoje: WhatsApp ${limWhats.usados}/${limWhats.limite} · e-mail ${limEmail.usados}/${limEmail.limite} · ${aguardando.length} aguardando resposta (<a href="/funil">Funil</a>)${config.regras.pausado ? ' · ferramenta pausada' : ''}</p>
${passos ? '' : html`<p class="vazio">Nada para você agora. A próxima rodada traz mais.</p>`}

${ret.hoje.length ? html`<section class="secao" aria-labelledby="t-fd-ret"><h2 id="t-fd-ret">Primeiro: retornos de hoje (${ret.hoje.length})</h2>
  <p class="suave">Quem já recebeu mensagem e está esperando o próximo passo. Um retorno por pessoa por dia, contado em dias úteis; nada em feriado, e quem nunca respondeu só volta depois do recesso. Confira o texto, mande e marque.</p>
  <div class="lista-leads">${ret.hoje.map((x) => cartaoRetorno(x, ctx))}</div></section>` : ''}

${ret.semEtapa.length ? html`<section class="secao" aria-labelledby="t-fd-etapa"><h2 id="t-fd-etapa">Responderam e pararam: em que pé está? (${ret.semEtapa.length})</h2>
  <p class="suave">Diga qual foi a sua última mensagem para cada um; a ferramenta marca o retorno certo e escreve o texto.</p>
  <ul class="fila">${ret.semEtapa.map((l) => linhaSemEtapa(l, ctx))}</ul></section>` : ''}

${conversas.length + toques.length ? html`<section class="secao" aria-labelledby="t-fd-toq"><h2 id="t-fd-toq">Primeiro: conversas, ligações e áudios (${conversas.length + toques.length})</h2>
  <p class="suave">Quem já recebeu a mensagem e não respondeu. Cada texto está ajustado ao lead (quem atende e a dor); para mudar, abra o lead em "Áudio e ligação".</p>
  <div class="lista-leads">${conversas.map((l) => cartaoConversa(l, ctx, { voltar: VOLTAR, compacto: true }))}${toques.map((l) => cartaoToque(l, ctx, { voltar: VOLTAR, compacto: true }))}</div></section>` : ''}

${fila.length ? html`<section class="secao" aria-labelledby="t-fd-env"><h2 id="t-fd-env">1. Enviar (${fila.length})</h2>
  <p class="suave">Toque no link, mande, copie a 2ª mensagem, mande, e marque "Já enviei". Cerca de 1 minuto por lead.</p>
  <div class="lista-leads">${fila.map((f) => cartaoEnviar(ws, ctx, f, agora))}</div></section>` : ''}

${prontos.length ? html`<section class="secao" aria-labelledby="t-fd-apr"><h2 id="t-fd-apr">2. Aprovar (${prontos.length})</h2>
  <p class="suave">Leia as mensagens, escreva o elogio quando pedir e aprove. Aprovar não envia: o lead passa para "Enviar".</p>
  <div class="lista-leads">${prontos.map((r) => cartaoAprovar(ws, ctx, r, agora))}</div></section>` : ''}

${semRascunho.length ? html`<section class="secao" aria-labelledby="t-fd-esc"><h2 id="t-fd-esc">3. Escrever (${semRascunho.length})</h2>
  <p class="suave">Leads bons que ainda não têm mensagem. O modelo escreve na hora, sem gastar tokens.</p>
  <ul class="fila">${semRascunho.map((l) => html`<li><div><a href="/lead/${l.id}"><strong>${l.empresa}</strong></a> <span class="suave">nota ${l.nota ?? '–'} · ${(l.motivos || [])[0]?.motivo || ''}</span></div>
    <div><form method="post" action="/lead/${l.id}/rascunho" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<button class="botao pequeno" type="submit">Escrever com o modelo</button></form> ${formDescartar(l, ctx, { voltar: VOLTAR, compacto: true })}</div></li>`)}</ul></section>` : ''}

${conferir.length ? html`<section class="secao" aria-labelledby="t-fd-conf"><h2 id="t-fd-conf">4. Conferir perfis do Instagram (${conferir.length})</h2>
  <p class="suave">A ferramenta não abre o Instagram (termos do Meta). Abra o perfil, anote no lead bio e link; quem não tem site vira lead forte.</p>
  <ul class="fila">${conferir.slice(0, 15).map((l) => html`<li><div><strong>@${l.instagram?.usuario}</strong> <span class="suave">${l.instagram?.seguidores != null ? `${l.instagram.seguidores} seguidores · ` : ''}${l.cidade || 'cidade a conferir'}</span></div>
    <div><a class="botao pequeno" href="https://www.instagram.com/${l.instagram?.usuario}/" target="_blank" rel="noopener noreferrer">Abrir perfil</a> <a class="botao pequeno" href="/lead/${l.id}#instagram">Anotar</a> ${formDescartar(l, ctx, { voltar: VOLTAR, compacto: true })}</div></li>`)}</ul>
  ${conferir.length > 15 ? html`<p class="suave">E mais ${conferir.length - 15} no <a href="/funil">Funil</a>.</p>` : ''}</section>` : ''}
${ret.proximos.length ? html`<p class="suave">Próximos retornos: ${ret.proximos.slice(0, 6).map((x) => `${x.lead.empresa} (${dataCurta(x.r.quando)})`).join(' · ')}${ret.proximos.length > 6 ? ` e mais ${ret.proximos.length - 6}` : ''}.</p>` : ''}
<p class="suave">Atualizado em ${dataHora(new Date(agora).toISOString(), config.fuso)}.</p>
`;
  return pagina({ ...ctx, titulo: 'Fila do dia', atual: 'fila-dia', corpo });
}
