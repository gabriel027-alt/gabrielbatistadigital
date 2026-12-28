import { html } from './html.js';
import { pagina, campoCsrf, selo } from './layout.js';
import { listar, obter, LIMITE_TEXTO } from '../agente/caixa.js';

/**
 * Conversas do número da Meta (o chip do agente, que não abre em nenhum app): a lista à esquerda e a conversa
 * escolhida à direita, com o que a pessoa escreveu, o que o agente respondeu e o que você mandou.
 * Responder daqui sai pelo mesmo número, só texto e só dentro das 24 horas da última mensagem da pessoa.
 */
const ROTULO_QUEM = { pessoa: '', robo: 'agente', voce: 'você' };

function fmt(iso, fuso, agora) {
  if (!iso) return '';
  const d = new Date(iso);
  const dia = (x) => new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' }).format(x);
  const horario = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' }).format(d);
  return dia(d) === dia(new Date(agora)) ? horario : `${dia(d)} ${horario}`;
}

function falta(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}

const previa = (c) => {
  const u = c.historico.at(-1);
  if (!u) return '';
  const quem = ROTULO_QUEM[u.quem];
  const t = u.texto.replace(/\s+/g, ' ');
  return `${quem ? `${quem}: ` : ''}${t.length > 70 ? `${t.slice(0, 70)}…` : t}`;
};

function lista(conversas, atual, fuso, agora) {
  if (!conversas.length) return html`<p class="cb-vazio">Ainda ninguém escreveu para o número do agente. Quando escreverem, a conversa aparece aqui.</p>`;
  return html`<ul class="cx-lista" aria-label="Conversas">${conversas.map((c) => {
    const aberta = c.janelaAte > agora;
    const daPessoa = c.historico.at(-1)?.quem === 'pessoa';
    return html`<li><a href="/conversas?c=${encodeURIComponent(c.chave)}" class="${c.chave === atual ? 'atual' : ''}" ${c.chave === atual ? html`aria-current="true"` : ''}>
      <span class="cx-topo"><strong>${c.nome}</strong><time>${fmt(c.ultimaEm, fuso, agora)}</time></span>
      <span class="cx-previa">${previa(c)}</span>
      <span class="cx-tags">${selo(c.situacao.tipo, c.situacao.rotulo)}${daPessoa && aberta ? html`<span class="cx-espera">esperando resposta</span>` : ''}</span>
    </a></li>`;
  })}</ul>`;
}

function conversa(ctx, c, fuso, agora) {
  if (!c) return html`<div class="cx-vazia"><p>Escolha uma conversa na lista.</p></div>`;
  const aberta = c.janelaAte > agora;
  const origem = [c.cidade, c.nicho].filter(Boolean).join(' · ');
  return html`<header class="cx-cab">
    <div>
      <h2>${c.nome}</h2>
      <p class="suave">${c.teste ? 'Conversa de teste' : c.nome === `+${c.numero}` ? 'Sem nome no WhatsApp' : `+${c.numero}`}${origem ? ` · ${origem}` : ''}${c.leadId ? html` · <a href="/lead/${c.leadId}">abrir o lead</a>` : ''}</p>
    </div>
    ${selo(c.situacao.tipo, c.situacao.rotulo)}
  </header>
  <ol class="cx-mensagens" aria-label="Mensagens">${c.historico.map((h) => html`<li class="cx-msg ${h.quem}">
    ${ROTULO_QUEM[h.quem] ? html`<span class="cx-quem">${ROTULO_QUEM[h.quem]}</span>` : ''}
    <p>${h.texto}</p>
    <time>${fmt(h.em, fuso, agora)}</time>
  </li>`)}</ol>
  ${aberta
    ? html`<form method="post" action="/conversas/responder" class="cx-responder">${campoCsrf(ctx.sessao)}
      <input type="hidden" name="c" value="${c.chave}">
      <label for="cx-texto">Responder pelo número do agente</label>
      <textarea id="cx-texto" name="texto" rows="3" maxlength="${LIMITE_TEXTO}" required placeholder="Escreva como no WhatsApp"></textarea>
      <div class="cx-acoes">
        <p class="suave">Dá para responder por mais ${falta(c.janelaAte - agora)}. ${c.fonte === 'agente' && c.etapa !== 'com-gabriel' && c.etapa !== 'encerrada' ? 'Se você responder, o agente para nesta conversa.' : c.fonte === 'demo' ? 'Se você responder, o atendente da demonstração fica quieto por 12 horas.' : ''}</p>
        <button class="botao primario" type="submit">Enviar</button>
      </div>
    </form>`
    : html`<p class="cx-fechada">${c.janelaAte ? 'Passaram 24 horas da última mensagem da pessoa. A Meta só deixa responder quando ela escrever de novo.' : 'A pessoa ainda não escreveu: pela API, só dá para responder quem escreveu antes.'}</p>`}`;
}

export function paginaConversas(ctx, { chave = '', aviso = null, erro = null } = {}) {
  const { ws } = ctx;
  const fuso = ws.config().fuso || 'America/Sao_Paulo';
  const agora = ws.relogio();
  const conversas = listar(ws);
  const atual = chave ? obter(ws, chave) : conversas[0] || null;
  const esperando = conversas.filter((c) => c.historico.at(-1)?.quem === 'pessoa' && c.janelaAte > agora).length;
  const corpo = html`<div class="cx" data-atualizar="20">
  <div class="cabeca"><div>
    <h1>Conversas do número do agente</h1>
    <p class="suave">O chip do agente não abre no app nem no WhatsApp Web: as conversas dele ficam aqui. ${esperando ? `${esperando} ${esperando === 1 ? 'pessoa esperando' : 'pessoas esperando'} resposta.` : 'Ninguém esperando resposta agora.'} A tela se atualiza sozinha enquanto a caixa de resposta estiver vazia.</p>
  </div></div>
  ${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
  ${aviso ? html`<div class="alerta info" role="status">${aviso}</div>` : ''}
  <div class="cx-grade">
    <nav class="cx-coluna" aria-label="Lista de conversas">${lista(conversas, atual?.chave, fuso, agora)}</nav>
    <section class="cx-conversa" aria-label="Conversa aberta">${conversa(ctx, atual, fuso, agora)}</section>
  </div>
</div>`;
  return pagina({ ...ctx, titulo: 'Conversas', atual: 'conversas', corpo, largo: true });
}
