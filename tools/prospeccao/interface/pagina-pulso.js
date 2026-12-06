import { html, cru, dataHora } from './html.js';
import { pagina, selo, campoCsrf } from './layout.js';
import { montarPulso, configPulso } from '../pulso/pulso.js';
import { estadoAvisos } from '../pulso/avisos.js';

/**
 * Pulso: metas do dia, o que precisa de você (por prioridade de dor), o rendimento da operação
 * e como você quer ser avisado (Windows, e-mail, Telegram).
 */
const NIVEL = {
  1: { titulo: 'Agora', resumo: 'Dinheiro na mesa: alguém respondeu, um lembrete venceu ou um envio está atrasado.', selo: 'erro' },
  2: { titulo: 'Hoje', resumo: 'Trabalho parado que esfria os leads.', selo: 'atencao' },
  3: { titulo: 'Melhorar', resumo: 'O que os números dizem para mudar na operação.', selo: 'neutro' },
};
const pct = (x) => `${Math.round(x * 100)}%`;
const marcado = (v) => (v ? cru('checked') : '');

function secaoMetas(p) {
  return html`<section class="secao" aria-labelledby="t-metas"><h2 id="t-metas">Metas de hoje ${p.metasValidas ? html`<span class="suave">(${p.metasCumpridas} de ${p.metasValidas})</span>` : ''}</h2>
  <ul class="fila">${p.metas.map((m) => html`<li><div><strong>${m.rotulo}</strong> <span class="suave">${m.nota}</span></div>
    <div>${!m.meta ? selo('neutro', 'sem meta hoje') : m.ok ? selo('ok', m.id === 'aprovar' ? 'feito' : `${m.feito}/${m.meta}`) : selo('atencao', m.id === 'aprovar' ? 'pendente' : `${m.feito}/${m.meta}`)}
    ${m.meta && m.id !== 'aprovar' ? html`<progress max="${m.meta}" value="${Math.min(m.feito, m.meta)}" aria-label="${m.rotulo}">${m.feito}/${m.meta}</progress>` : ''}</div></li>`)}</ul></section>`;
}

function secaoAlertas(p) {
  return [1, 2, 3].map((n) => {
    const lista = p.alertas.filter((a) => a.prioridade === n);
    return html`<section class="secao" aria-labelledby="t-al-${n}"><h2 id="t-al-${n}">${selo(NIVEL[n].selo, NIVEL[n].titulo)} ${lista.length ? `(${lista.length})` : ''}</h2>
    <p class="suave">${NIVEL[n].resumo}</p>
    ${lista.length ? html`<ul class="fila">${lista.map((a) => html`<li><div><a href="${a.link}"><strong>${a.titulo}</strong></a><br><span class="suave">${a.detalhe}</span></div></li>`)}</ul>` : html`<p class="vazio">Nada aqui.</p>`}</section>`;
  });
}

function secaoOperacao(o) {
  const e = o.etapas;
  const r = o.rodadas14;
  return html`<section class="secao" aria-labelledby="t-op"><h2 id="t-op">Operação</h2>
  <dl class="num">
    <dt>Funil</dt><dd>${e.conferir || 0} a conferir · ${e.analisado || 0} analisados · ${e.aprovado || 0} aprovados · ${(e.enviado || 0) + (e.lembrete || 0)} enviados · ${e.respondeu || 0} responderam</dd>
    <dt>Últimos 7 dias</dt><dd>${o.semana.envios} envios · ${o.semana.respostas} respostas${o.semana.envios ? ` (${pct(o.semana.taxaResposta)})` : ''} · ${o.semana.sim} "sim"</dd>
    <dt>Desde o início</dt><dd>${o.total.envios} envios · ${o.total.respostas} respostas · ${o.total.sim} "sim" · ${o.leads} leads (${o.descartados} descartados)</dd>
    <dt>Rodadas (14 dias)</dt><dd>${r.feitas ? `${r.feitas} rodadas · ${r.novos} aproveitados de ${r.novos + r.descartados} analisados${r.qualificacao != null ? ` (${pct(r.qualificacao)})` : ''} · ${r.rascunhos} mensagens escritas` : 'nenhuma'}</dd>
    ${o.motivosDescarte.length ? html`<dt>Por que descartou (14 dias)</dt><dd>${o.motivosDescarte.map(([k, v]) => `${k}: ${v}`).join(' · ')}</dd>` : ''}
  </dl></section>`;
}

function secaoComoAvisar(ctx, config, privado, ultimos) {
  const { metas, avisos } = configPulso(config);
  const c = avisos.canais;
  const est = estadoAvisos(ctx.ws);
  return html`<section class="secao" id="como-avisar" aria-labelledby="t-av"><h2 id="t-av">Como avisar</h2>
  <p class="suave">Manhã: o plano do dia por prioridade. Fim do dia: metas, rendimento e o que melhorar. Na hora: só o que é urgente (alguém respondeu, lembrete vencido, envio atrasado, rodada que falhou). Nada sai no horário de silêncio das Configurações.</p>
  <form method="post" action="/pulso/config">${campoCsrf(ctx.sessao)}
    <fieldset><legend>Canais</legend>
      <label><input type="checkbox" name="canais" value="windows" ${marcado(c.windows)}> Notificação do Windows (grátis, só neste PC)</label><br>
      <label><input type="checkbox" name="canais" value="email" ${marcado(c.email)}> E-mail (Gmail)</label><br>
      <label><input type="checkbox" name="canais" value="telegram" ${marcado(c.telegram)}> Telegram no celular</label>
    </fieldset>
    <fieldset><legend>Quando</legend>
      <div class="campo"><label for="pm">Resumo da manhã</label><input id="pm" name="manha" type="time" value="${avisos.manha}" required></div>
      <div class="campo"><label for="pf">Resumo do fim do dia</label><input id="pf" name="fimDoDia" type="time" value="${avisos.fimDoDia}" required></div>
      <label><input type="checkbox" name="diasUteis" value="1" ${marcado(avisos.diasUteis)}> Resumos só em dias úteis</label><br>
      <label><input type="checkbox" name="urgencias" value="1" ${marcado(avisos.urgencias)}> Avisar na hora o que for urgente</label>
    </fieldset>
    <fieldset><legend>Metas do dia</legend>
      <div class="campo"><label for="me">Envios pelo chip</label><input id="me" name="enviosWhatsapp" type="number" min="0" max="20" value="${metas.enviosWhatsapp}"> <span class="ajuda">Nunca passa do limite do WhatsApp nas Configurações (aquecimento do chip).</span></div>
      <div class="campo"><label for="mc">Perfis do Instagram conferidos</label><input id="mc" name="perfisConferidos" type="number" min="0" max="50" value="${metas.perfisConferidos}"></div>
      <label><input type="checkbox" name="aprovacaoZerada" value="1" ${marcado(metas.aprovacaoZerada)}> Fila de aprovação zerada</label>
    </fieldset>
    <fieldset><legend>E-mail (Gmail)</legend>
      <p class="ajuda">O Google não aceita a senha normal aqui. Crie uma "senha de app" em myaccount.google.com/apppasswords (precisa da verificação em duas etapas ligada) e cole abaixo. Ela fica cifrada neste computador; para trocar, cole outra.</p>
      <div class="campo"><label for="ae">Gmail que envia</label><input id="ae" name="avisoEmail" type="email" autocomplete="off" value="${privado.avisoEmail || ''}"></div>
      <div class="campo"><label for="as">Senha de app</label><input id="as" name="avisoSenhaApp" type="password" autocomplete="new-password" placeholder="${privado.avisoSenhaApp ? 'guardada (deixe vazio para manter)' : '16 letras'}"></div>
      <div class="campo"><label for="ap">Mandar para</label><input id="ap" name="avisoEmailPara" type="email" autocomplete="off" value="${privado.avisoEmailPara || ''}" placeholder="vazio = o mesmo Gmail"></div>
    </fieldset>
    <fieldset><legend>Telegram</legend>
      <p class="ajuda">No Telegram, abra o @BotFather, mande /newbot, escolha um nome e copie o token que ele devolve. Cole aqui, salve, abra o seu bot, toque em Começar e use "Conectar Telegram".</p>
      <div class="campo"><label for="tt">Token do bot</label><input id="tt" name="telegramToken" type="password" autocomplete="off" placeholder="${privado.telegramToken ? 'guardado (deixe vazio para manter)' : '123456:ABC…'}"></div>
      <p>${privado.telegramChatId ? selo('ok', 'Conversa conectada') : selo('atencao', 'Conversa ainda não conectada')}</p>
    </fieldset>
    <button class="botao primario" type="submit">Salvar</button>
  </form>
  <div class="acoes">
    <form method="post" action="/pulso/telegram" class="inline">${campoCsrf(ctx.sessao)}<button class="botao" type="submit">Conectar Telegram</button></form>
    <form method="post" action="/pulso/enviar" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="tipo" value="teste"><button class="botao" type="submit">Enviar um teste agora</button></form>
    <form method="post" action="/pulso/enviar" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="tipo" value="manha"><button class="botao" type="submit">Mandar o resumo agora</button></form>
  </div>
  <p class="suave">Último resumo da manhã: ${est.manha || '—'} · do fim do dia: ${est.fimDoDia || '—'}.</p>
  ${ultimos.length ? html`<h3>Últimos avisos</h3><ul class="fila">${ultimos.map((u) => html`<li><div><strong>${u.detalhe?.titulo}</strong> <span class="suave">${dataHora(u.data, config.fuso)} · ${u.detalhe?.tipo}</span></div>
    <div>${(u.detalhe?.ok || []).map((k) => selo('ok', k))} ${(u.detalhe?.erros || []).map((e) => html`${selo('erro', e.canal)} <span class="suave">${e.erro}</span>`)}</div></li>`)}</ul>` : ''}
  </section>`;
}

export function paginaPulso(ctx, { aviso = null, erro = null } = {}) {
  const { ws } = ctx;
  const config = ws.config();
  const p = montarPulso(ws);
  const ultimos = ws.registro.ler().filter((r) => r.acao === 'aviso-enviado').slice(-5).reverse();
  const corpo = html`
<div class="cabeca"><div><h1>Pulso</h1><p class="suave">A operação inteira num lugar só: metas do dia, o que precisa de você por ordem de dor, o rendimento e o que melhorar. Atualizado em ${dataHora(p.data, config.fuso)}.</p></div></div>
${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
${aviso ? html`<div class="alerta info" role="status">${aviso}</div>` : ''}
${secaoMetas(p)}
${secaoAlertas(p)}
${secaoOperacao(p.operacao)}
${secaoComoAvisar(ctx, config, ws.privado(), ultimos)}`;
  return pagina({ ...ctx, titulo: 'Pulso', atual: 'pulso', corpo });
}
