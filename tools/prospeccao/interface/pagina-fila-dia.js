import { html, dataHora } from './html.js';
import { pagina, selo, campoCsrf } from './layout.js';
import { listaDeVerificacao } from '../regras/checklist.js';
import { situacaoLimite } from '../regras/limite.js';
import { formatarHora } from '../regras/agenda.js';
import { linkWaMe, formatarBR } from '../regras/whatsapp.js';
import { montarCorpo } from '../qualidade/texto.js';
import { APOS_RESPOSTA } from '../escrita/escritor-modelo.js';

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

function cartaoAprovar(ws, ctx, r, agora) {
  const lead = ws.leads.obter(r.leadId);
  if (!lead) return '';
  let lista;
  try { lista = listaDeVerificacao(ws, r.id, agora); } catch { lista = { liberado: false, itens: [] }; }
  const faltam = lista.itens.filter((i) => !i.ok);
  const precisaElogio = faltam.some((i) => i.id === 'elogio');
  const msgs = r.sequencia ? mensagens(r).slice(0, APOS_RESPOSTA) : [montarCorpo(r.frases)];
  return html`<article class="cartao" id="apr-${r.id}"><h3><a href="/lead/${lead.id}">${lead.empresa}</a> <span class="suave">nota ${lead.nota ?? '–'} · ${lead.cidade} · ${lead.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'}</span></h3>
    <p class="motivo">${(lead.motivos || []).slice(0, 2).map((m) => m.motivo).join(' · ')}</p>
    ${msgs.map((t, i) => html`<p class="texto"><span class="suave">${r.sequencia ? `Mensagem ${i + 1}: ` : ''}</span>${t}</p>`)}
    ${r.sequencia ? html`<p class="suave">As mensagens com a dor e a solução ficam para depois que a pessoa responder.</p>` : ''}
    ${precisaElogio ? html`<form method="post" action="/lead/${lead.id}/elogio" class="linha-form">${campoCsrf(ctx.sessao)}${campoVoltar}
      <div class="campo largo"><label for="el-${r.id}">Elogio: o que chamou sua atenção${lead.instagram ? ` em @${lead.instagram.usuario}` : ''}</label>
      <input id="el-${r.id}" name="elogio" type="text" maxlength="220" required placeholder="Vi seu trabalho de harmonização, resultado bem natural, gostei muito."></div>
      <div class="campo" style="align-self:end"><button class="botao pequeno" type="submit">Salvar elogio</button></div></form>
      ${lead.instagram ? html`<p class="suave"><a href="https://www.instagram.com/${lead.instagram.usuario}/" target="_blank" rel="noopener noreferrer">Abrir @${lead.instagram.usuario}</a> para olhar (sem seguir nem curtir).</p>` : lead.site ? html`<p class="suave"><a href="${lead.site}" target="_blank" rel="noopener noreferrer">Abrir o site</a> para olhar.</p>` : ''}` : ''}
    ${lista.liberado
      ? html`<form method="post" action="/rascunho/${r.id}/aprovar" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<button class="botao primario" type="submit">${lista.ensaio ? 'Aprovar (ensaio)' : 'Aprovar'}</button></form>`
      : html`<p>${selo('atencao', 'Falta')} ${faltam.map((i) => i.rotulo).join(', ')} · <a href="/lead/${lead.id}">resolver no lead</a></p>`}
  </article>`;
}

export function paginaFilaDia(ctx) {
  const { ws } = ctx;
  const config = ws.config();
  const agora = ws.relogio();
  const limWhats = situacaoLimite(ws, agora, 'whatsapp');
  const limEmail = situacaoLimite(ws, agora, 'email');
  const fila = ws.fila.filtrar((f) => f.estado === 'agendado').sort((a, b) => a.agendadoPara.localeCompare(b.agendadoPara));
  const nota = (r) => ws.leads.obter(r.leadId)?.nota ?? 0;
  const prontos = ws.rascunhos.filtrar((r) => r.estado === 'pronto' && ws.leads.obter(r.leadId)).sort((a, b) => nota(b) - nota(a));
  const semRascunho = ws.leads.filtrar((l) => l.estado === 'analisado').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0));
  const conferir = ws.leads.filtrar((l) => l.estado === 'conferir').sort((a, b) => (b.instagram?.seguidores ?? 0) - (a.instagram?.seguidores ?? 0));
  const aguardando = ws.leads.filtrar((l) => l.estado === 'enviado');
  const passos = fila.length + prontos.length + semRascunho.length + conferir.length;

  const corpo = html`
<div class="cabeca"><div><h1>Fila do dia</h1><p class="suave">A rodada busca, analisa e escreve sozinha. Aqui ficam só os passos que precisam de você, em ordem: enviar, aprovar, escrever, conferir. Nada sai sozinho.</p></div></div>
<p class="suave">Hoje: WhatsApp ${limWhats.usados}/${limWhats.limite} · e-mail ${limEmail.usados}/${limEmail.limite} · ${aguardando.length} aguardando resposta (<a href="/funil">Funil</a>)${config.regras.pausado ? ' · ferramenta pausada' : ''}</p>
${passos ? '' : html`<p class="vazio">Nada para você agora. A próxima rodada traz mais.</p>`}

${fila.length ? html`<section class="secao" aria-labelledby="t-fd-env"><h2 id="t-fd-env">1. Enviar (${fila.length})</h2>
  <p class="suave">Toque no link, mande, copie a 2ª mensagem, mande, e marque "Já enviei". Cerca de 1 minuto por lead.</p>
  <div class="lista-leads">${fila.map((f) => cartaoEnviar(ws, ctx, f, agora))}</div></section>` : ''}

${prontos.length ? html`<section class="secao" aria-labelledby="t-fd-apr"><h2 id="t-fd-apr">2. Aprovar (${prontos.length})</h2>
  <p class="suave">Leia as mensagens, escreva o elogio quando pedir e aprove. Aprovar não envia: o lead passa para "Enviar".</p>
  <div class="lista-leads">${prontos.map((r) => cartaoAprovar(ws, ctx, r, agora))}</div></section>` : ''}

${semRascunho.length ? html`<section class="secao" aria-labelledby="t-fd-esc"><h2 id="t-fd-esc">3. Escrever (${semRascunho.length})</h2>
  <p class="suave">Leads bons que ainda não têm mensagem. O modelo escreve na hora, sem gastar tokens.</p>
  <ul class="fila">${semRascunho.map((l) => html`<li><div><a href="/lead/${l.id}"><strong>${l.empresa}</strong></a> <span class="suave">nota ${l.nota ?? '–'} · ${(l.motivos || [])[0]?.motivo || ''}</span></div>
    <div><form method="post" action="/lead/${l.id}/rascunho" class="inline">${campoCsrf(ctx.sessao)}${campoVoltar}<button class="botao pequeno" type="submit">Escrever com o modelo</button></form></div></li>`)}</ul></section>` : ''}

${conferir.length ? html`<section class="secao" aria-labelledby="t-fd-conf"><h2 id="t-fd-conf">4. Conferir perfis do Instagram (${conferir.length})</h2>
  <p class="suave">A ferramenta não abre o Instagram (termos do Meta). Abra o perfil, anote no lead bio e link; quem não tem site vira lead forte.</p>
  <ul class="fila">${conferir.slice(0, 15).map((l) => html`<li><div><strong>@${l.instagram?.usuario}</strong> <span class="suave">${l.instagram?.seguidores != null ? `${l.instagram.seguidores} seguidores · ` : ''}${l.cidade}</span></div>
    <div><a class="botao pequeno" href="https://www.instagram.com/${l.instagram?.usuario}/" target="_blank" rel="noopener noreferrer">Abrir perfil</a> <a class="botao pequeno" href="/lead/${l.id}#instagram">Anotar</a></div></li>`)}</ul>
  ${conferir.length > 15 ? html`<p class="suave">E mais ${conferir.length - 15} no <a href="/funil">Funil</a>.</p>` : ''}</section>` : ''}
<p class="suave">Atualizado em ${dataHora(new Date(agora).toISOString(), config.fuso)}.</p>
`;
  return pagina({ ...ctx, titulo: 'Fila do dia', atual: 'fila-dia', corpo });
}
