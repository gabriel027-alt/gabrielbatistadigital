import { html, cru } from './html.js';
import { pagina, campoCsrf } from './layout.js';
import { montarPulso } from '../pulso/pulso.js';
import { lerAgentes, lerMemoria, lerIdeias, lerPropostas, lerLinhaDoTempo, ORDEM_AGENTES } from '../cerebro/leitor.js';

/**
 * Cérebro: o plano de hoje, os agentes (quem faz o quê e quando rodou), a memória que todos leem
 * e o aprendizado (propostas do analista para o Gabriel aprovar, ideias a testar).
 */
const MODELO = { haiku: 'leve', sonnet: 'médio', opus: 'forte' };

/** Receitas: quais agentes entram em cada tarefa (o resto fica parado). */
const RECEITAS = [
  { tarefa: 'Abordagens do dia', agentes: ['Caçador ×3', 'Qualificador', 'Redator'] },
  { tarefa: 'Lead quente', agentes: ['Produtor', 'Revisor', 'Redator'] },
  { tarefa: 'Responder conversa', agentes: ['Redator'] },
  { tarefa: 'Sexta-feira', agentes: ['Analista'] },
  { tarefa: 'Segunda e quinta', agentes: ['Radar'] },
];

const doisDig = (n) => String(n).padStart(2, '0');
const hora = (iso, config) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: config.fuso || 'America/Sao_Paulo' }).format(new Date(iso));
const ROTULO_AGENTE = Object.fromEntries(ORDEM_AGENTES.map((a) => [a.id, a.rotulo]));
const ROTULO_ESTADO = { trabalhando: 'começou', entregou: 'entregou', falhou: 'falhou' };

function aoVivo(lista, linha, config) {
  const ativos = lista.flatMap((a) => a.ativos.map((x) => ({ ...x, rotulo: a.rotulo })));
  return html`<section class="cb-aovivo" aria-labelledby="t-vivo" aria-live="polite">
  <header class="cb-cab"><span class="cb-num">00</span><h2 id="t-vivo">Agora</h2>
    <p>${ativos.length ? `A tela se atualiza sozinha enquanto alguém trabalha.` : 'Nenhum agente trabalhando neste momento.'}</p></header>
  ${ativos.length ? html`<ul class="cb-agora">${ativos.map((x) => html`<li><span class="cb-pulso" aria-hidden="true"></span><strong>${x.rotulo}</strong><span>${x.tarefa}${x.nota ? ` · ${x.nota}` : ''}</span><time>desde ${hora(x.em, config)}</time></li>`)}</ul>` : ''}
  ${linha.length ? html`<ol class="cb-linha" aria-label="Linha do tempo de hoje">${linha.slice(0, 30).map((e) => html`<li class="${e.estado}"><time>${hora(e.em, config)}</time><strong>${ROTULO_AGENTE[e.agente] || e.agente}</strong><span>${ROTULO_ESTADO[e.estado] || e.estado} · ${e.tarefa}${e.nota ? ` · ${e.nota}` : ''}</span></li>`)}</ol>` : html`<p class="cb-vazio">A linha do tempo de hoje aparece aqui quando o primeiro agente começar.</p>`}
</section>`;
}

/**
 * Triagem do plano: o Pulso lista tudo o que está pendente; o cérebro escolhe o que vale dinheiro hoje.
 * Resposta recente (até 3 dias) vem primeiro; lembrete só até 10 dias do envio; o "ligar para marcar"
 * da estratégia de 15/12 e o que é velho ficam como antigos, com link para o Pulso.
 */
export const LIMITE_PLANO = 7;
const PESO = { resposta: 1, conversa: 2, enviar: 3, rodada: 4, lembrete: 6, aprovar: 7, conferir: 8, escrever: 9, rotacao: 10, pausa: 5, 'sem-rodada': 11 };
const numeroEm = (texto, re) => { const m = re.exec(texto || ''); return m ? Number(m[1]) : null; };

export function triarPlano(alertas) {
  const vale = [];
  let antigos = 0;
  for (const a of alertas.filter((x) => x.prioridade <= 2)) {
    const tipo = String(a.chave || '').split(':')[0];
    if (tipo === 'resposta') {
      const horas = numeroEm(a.detalhe, /há (\d+)h/);
      if (horas != null && horas > 72) { antigos++; continue; }
    } else if (tipo === 'lembrete') {
      const dias = numeroEm(a.detalhe, /há (\d+) dias/);
      if (dias != null && dias > 10) { antigos++; continue; }
    } else if (tipo === 'toque') { antigos++; continue; }
    if (!(tipo in PESO)) { antigos++; continue; }
    vale.push({ ...a, tipo, peso: PESO[tipo] });
  }
  vale.sort((x, y) => x.peso - y.peso);
  return { itens: vale.slice(0, LIMITE_PLANO), antigos: antigos + Math.max(0, vale.length - LIMITE_PLANO) };
}

const ROTULO_TIPO = { resposta: 'responder', conversa: 'conversa', enviar: 'enviar', rodada: 'conferir', lembrete: 'lembrete', aprovar: 'aprovar', conferir: 'conferir', escrever: 'escrever', rotacao: 'aprovar', pausa: 'pausa', 'sem-rodada': 'rodada' };

function palco(p, plano, propostasAbertas, config) {
  const agora = plano.itens.filter((a) => a.prioridade === 1).length;
  const envio = p.metas.find((m) => m.id === 'envios' || /envio/i.test(m.rotulo));
  const hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: config.fuso || 'America/Sao_Paulo' }).format(new Date(p.data));
  return html`<section class="cb-palco" aria-labelledby="t-cb">
  <span class="cb-g" aria-hidden="true">g</span>
  <p class="cb-data">${hoje}</p>
  <h1 id="t-cb" class="cb-titulo">O plano de hoje<span class="cb-ponto" aria-hidden="true"></span></h1>
  <p class="cb-sub">O que o cérebro leu na ferramenta e na memória, em ordem de dinheiro na mesa.</p>
  <dl class="cb-numeros">
    <div><dt>Agora</dt><dd>${agora}</dd><span>${agora === 1 ? 'item que vale dinheiro hoje' : 'itens que valem dinheiro hoje'}</span></div>
    <div><dt>Abordar hoje</dt><dd>${envio ? `${envio.feito}/${envio.meta || 0}` : '—'}</dd><span>primeiras mensagens</span></div>
    <div><dt>Para decidir</dt><dd>${propostasAbertas}</dd><span>${propostasAbertas === 1 ? 'regra nova proposta' : 'regras novas propostas'}</span></div>
  </dl>
</section>`;
}

function plano({ itens, antigos }) {
  return html`<section class="cb-bloco" aria-labelledby="t-plano">
  <header class="cb-cab"><span class="cb-num">01</span><h2 id="t-plano">Fazer agora</h2>
    <p>No máximo ${LIMITE_PLANO} itens, do que mais vale para o que menos vale.</p></header>
  ${itens.length ? html`<ol class="cb-plano">${itens.map((a, i) => html`<li class="${a.prioridade === 1 ? 'urgente' : ''}">
    <span class="cb-ordem">${doisDig(i + 1)}</span>
    <div><a href="${a.link}"><strong>${a.titulo}</strong></a><p>${a.detalhe}</p></div>
    <span class="cb-tag ${a.prioridade === 1 ? 'quente' : ''}">${ROTULO_TIPO[a.tipo] || 'hoje'}</span>
  </li>`)}</ol>` : html`<p class="cb-vazio">Nada esperando você. Bom momento para pedir as abordagens de amanhã.</p>`}
  ${antigos ? html`<p class="cb-antigos"><a href="/pulso">${antigos} ${antigos === 1 ? 'pendência antiga fica' : 'pendências antigas ficam'} no Pulso</a> · respostas com mais de 3 dias, lembretes com mais de 10 e ligações da estratégia antiga.</p>` : ''}
</section>`;
}

function agentes(lista, config) {
  return html`<section class="cb-bloco" aria-labelledby="t-ag">
  <header class="cb-cab"><span class="cb-num">02</span><h2 id="t-ag">Os agentes</h2>
    <p>Cada um faz uma parte e não conversa com os outros. Só entram os que a tarefa precisa.</p></header>
  <ul class="cb-receitas" aria-label="Quem entra em cada tarefa">${RECEITAS.map((r) => html`<li><strong>${r.tarefa}</strong><span>${r.agentes.join(' → ')}</span></li>`)}</ul>
  <ul class="cb-agentes">${lista.map((a, i) => html`<li class="${a.existe ? '' : 'falta'} ${{ trabalhando: 'ativo', entregou: 'rodou', falhou: 'erro' }[a.estado] || ''}">
    <span class="cb-sigla" aria-hidden="true">${doisDig(i + 1)}</span>
    <h3>${a.rotulo}</h3>
    <p>${a.papel}</p>
    <div class="cb-rodape">
      <span class="cb-modelo" title="Modelo do Claude que esse agente usa">${MODELO[a.modelo] || a.modelo} · ${a.modelo}</span>
      <span class="cb-estado">${!a.existe ? 'arquivo ausente' : a.estado === 'trabalhando' ? (a.ativos.length > 1 ? `trabalhando ×${a.ativos.length}` : 'trabalhando') : a.ultima ? `${a.estado === 'falhou' ? 'falhou' : 'entregou'} ${hora(a.ultima.em, config)}${a.vezes > 1 ? ` · ${a.vezes} entregas` : ''}` : 'ainda não rodou'}</span>
    </div>
    ${a.estado === 'trabalhando' ? html`<ul class="cb-ativos">${a.ativos.map((x) => html`<li><strong>${x.tarefa}</strong>${x.nota ? html` · ${x.nota}` : ''}</li>`)}</ul>` : a.ultima?.nota ? html`<p class="cb-entregou">${a.ultima.nota}</p>` : ''}
  </li>`)}</ul>
</section>`;
}

function memoria(arquivos) {
  return html`<section class="cb-bloco" aria-labelledby="t-mem">
  <header class="cb-cab"><span class="cb-num">03</span><h2 id="t-mem">A memória</h2>
    <p>O que todos os agentes leem antes de trabalhar. Muda só com o seu ok.</p></header>
  <ul class="cb-memoria">${arquivos.map((m) => html`<li>
    <h3>${m.titulo}</h3>
    <p>${m.secoes.slice(0, 4).join(' · ')}</p>
    <span class="cb-meta">${m.regras} itens${m.atualizado ? ` · atualizado em ${m.atualizado}` : ''} · <code>${m.arquivo}</code></span>
  </li>`)}</ul>
</section>`;
}

function aprendizado(ctx, propostas, ideias) {
  const abertas = propostas.filter((p) => !p.decisao);
  const decididas = propostas.filter((p) => p.decisao).slice(-3).reverse();
  return html`<section class="cb-bloco" aria-labelledby="t-apr">
  <header class="cb-cab"><span class="cb-num">04</span><h2 id="t-apr">O que aprendeu</h2>
    <p>Toda sexta o analista compara os números e propõe até 3 mudanças. Você aprova ou recusa.</p></header>
  ${abertas.length ? html`<ul class="cb-propostas">${abertas.map((p) => html`<li>
    <h3>${p.mudanca}</h3>
    <p><strong>Prova:</strong> ${p.prova}</p>
    ${p.risco ? html`<p class="suave"><strong>Risco:</strong> ${p.risco}</p>` : ''}
    <span class="cb-meta">${p.arquivo || ''}</span>
    <div class="acoes">
      <form method="post" action="/cerebro/proposta" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="id" value="${p.id}"><input type="hidden" name="decisao" value="aprovada"><button class="botao primario" type="submit">Aprovar</button></form>
      <form method="post" action="/cerebro/proposta" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="id" value="${p.id}"><input type="hidden" name="decisao" value="recusada"><button class="botao" type="submit">Recusar</button></form>
    </div>
  </li>`)}</ul>` : html`<p class="cb-vazio">Nenhuma regra nova esperando você. A primeira análise sai na sexta.</p>`}
  ${decididas.length ? html`<p class="suave">Últimas decisões: ${decididas.map((p) => `${p.decisao === 'aprovada' ? '✓' : '✕'} ${p.mudanca}`).join(' · ')}</p>` : ''}
  <h3 class="cb-subtitulo">Ideias a testar</h3>
  <div class="cb-tabela" role="region" aria-label="Ideias a testar" tabindex="0"><table>
    <thead><tr><th scope="col">Ideia</th><th scope="col">O que vale</th><th scope="col">Custo e risco</th><th scope="col">Quando entra</th></tr></thead>
    <tbody>${ideias.map((i) => html`<tr><th scope="row">${i.ideia}</th><td>${i.vale}</td><td>${i.custo}</td><td>${i.quando}</td></tr>`)}</tbody>
  </table></div>
</section>`;
}

export function paginaCerebro(ctx, { aviso = null, erro = null } = {}) {
  const { ws } = ctx;
  const config = ws.config();
  const p = montarPulso(ws);
  const propostas = lerPropostas(ws);
  const triado = triarPlano(p.alertas);
  const lista = lerAgentes(ws);
  const linha = lerLinhaDoTempo(ws, config.fuso);
  const alguemAtivo = lista.some((a) => a.estado === 'trabalhando');
  const corpo = html`
<div class="cerebro">
${alguemAtivo ? cru('<meta http-equiv="refresh" content="8">') : ''}
${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
${aviso ? html`<div class="alerta info" role="status">${aviso}</div>` : ''}
${palco(p, triado, propostas.filter((x) => !x.decisao).length, config)}
${aoVivo(lista, linha, config)}
${plano(triado)}
${agentes(lista, config)}
${memoria(lerMemoria())}
${aprendizado(ctx, propostas, lerIdeias())}
</div>`;
  return pagina({ ...ctx, titulo: 'Cérebro', atual: 'cerebro', corpo, largo: true });
}
