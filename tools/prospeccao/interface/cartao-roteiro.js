import { html, dataHora } from './html.js';
import { campoCsrf } from './layout.js';
import { formatarBR } from '../regras/whatsapp.js';
import { toqueDevido, textoDoToque, preencher, dorDe, ROTEIRO_LIGACAO, RESULTADOS_LIGACAO, TOQUES, conversaPendente, numeroParaLigar } from '../nucleo/sequencia.js';

/**
 * Áudio e ligação, ajustados a cada lead: o toque devido hoje com o texto pronto, o roteiro completo da ligação,
 * o registro do que aconteceu e o que é próprio do lead (quem atende, a dor em uma frase, textos escritos à mão).
 * Usado na página do lead e na Fila do dia.
 */

const telDe = (lead) => { const n = numeroParaLigar(lead); return n ? `tel:+${n.numero}` : ''; };
/** "Ligar para (31) …" com a origem do número. */
const rotuloLigar = (lead) => { const n = numeroParaLigar(lead); return n ? `Ligar para ${formatarBR(n.numero)}${n.google ? ' (Google)' : ''}` : ''; };

function campoVoltar(voltar) {
  return voltar ? html`<input type="hidden" name="voltar" value="${voltar}">` : '';
}

/** Formulário do que aconteceu na ligação. */
export function formLigacao(lead, ctx, { voltar = '', prefixo = 'lig' } = {}) {
  const id = `${prefixo}-${lead.id}`;
  return html`<form method="post" action="/lead/${lead.id}/ligacao">${campoCsrf(ctx.sessao)}${campoVoltar(voltar)}
    <fieldset><legend>Como foi a ligação</legend>${Object.entries(RESULTADOS_LIGACAO).map(([k, r]) => html`<label class="escolha"><input type="radio" name="resultado" value="${k}" required> ${r}</label>`)}</fieldset>
    <div class="campo"><label for="${id}-quando">Quando ficou marcado (se marcou)</label><input id="${id}-quando" name="quando" type="text" placeholder="quinta 17h, por vídeo"></div>
    <div class="campo"><label for="${id}-nota">Observação (opcional)</label><input id="${id}-nota" name="nota" type="text" placeholder="falei com a Larissa; a Dra. volta na quarta"></div>
    <button class="botao" type="submit">Registrar a ligação</button>
    <p class="ajuda">"Ninguém atendeu" deixa a ligação para amanhã (2 tentativas). "Não tem interesse" entra na lista de recusa.</p></form>`;
}

/** O roteiro completo da ligação, com cada caminho preenchido para este lead. */
export function roteiroCompleto(lead) {
  return html`<details><summary>Roteiro completo da ligação (cada caminho)</summary>
    <p class="suave">Objetivo único: sair com um horário marcado com a doutora. Nada de preço, prazo ou promessa de resultado por telefone. Fale devagar e sorrindo; diga o nome de quem atende.</p>
    <dl>${ROTEIRO_LIGACAO.map((r) => html`<dt><strong>${r.quando}</strong></dt><dd>${preencher(r.fala, lead)}</dd>`)}</dl></details>`;
}

/** O toque devido hoje (dia 2: projeto e áudio; dia 4 ou recepção parada: ligação), com o texto pronto. */
export function cartaoToque(lead, ctx, { voltar = '', compacto = false } = {}) {
  const t = toqueDevido(lead, ctx.ws.relogio());
  if (!t) return '';
  const texto = t.texto;
  const id = `toque-${lead.id}`;
  const ajuda = {
    previa: 'Mande este texto com o link: o WhatsApp mostra a capa do projeto. Abra o link antes, para conferir que está no ar.',
    audio: 'Grave com a sua voz, no WhatsApp do chip, lendo com calma e sorrindo (uns 30 segundos). Não leia como robô: pode mudar as palavras.',
    ligacao: `${t.recepcao ? 'A recepção disse que ia repassar e a doutora não voltou. Ligue para marcar 10 minutos com ela.' : 'Não venda por telefone: o objetivo é marcar 10 minutos com a doutora.'}${lead.roteiro?.telefone ? '' : ' Antes, procure a clínica no Google e anote o telefone do perfil em \"Áudio e ligação\": o número do WhatsApp costuma ser de plataforma e não toca.'}`,
  }[t.tipo];
  const tel = telDe(lead);
  return html`<div class="cartao" id="${compacto ? id : 'toque'}"><h3>${compacto ? html`<a href="/lead/${lead.id}">${lead.empresa}</a> · ` : ''}${t.recepcao ? 'Recepção parada' : `Dia ${t.dias}`}: ${t.titulo}${t.tentativas ? ` (tentativa ${t.tentativas + 1})` : ''}</h3>
    <p class="suave">${ajuda}</p>
    ${t.tipo !== 'previa' ? html`<p>${lead.roteiro?.secretariaNome ? html`Quem atende: <strong>${lead.roteiro.secretariaNome}</strong> · ` : ''}A dor: ${dorDe(lead)}</p>` : ''}
    ${t.tipo === 'ligacao' && tel ? html`<p><a class="botao primario" href="${tel}">${rotuloLigar(lead)}</a> <a class="botao secundario" href="/lead/${lead.id}#copiloto">Abrir o copiloto da conversa</a></p>` : ''}
    <div class="campo"><label for="${id}-txt">${{ previa: 'Texto', audio: 'O que falar no áudio', ligacao: 'Como abrir a ligação' }[t.tipo]}</label><textarea id="${id}-txt" readonly rows="5">${texto}</textarea> <button class="botao pequeno" type="button" data-copiar="${id}-txt">Copiar</button></div>
    ${t.tipo === 'ligacao' ? html`${roteiroCompleto(lead)}${formLigacao(lead, ctx, { voltar, prefixo: compacto ? 'fd' : 'lig' })}
      <form method="post" action="/lead/${lead.id}/toque" class="linha-form">${campoCsrf(ctx.sessao)}${campoVoltar(voltar)}<input type="hidden" name="tipo" value="ligacao"><button class="botao pequeno secundario" type="submit" name="pulado" value="1">Pular a ligação</button></form>`
      : html`<form method="post" action="/lead/${lead.id}/toque" class="linha-form">${campoCsrf(ctx.sessao)}${campoVoltar(voltar)}<input type="hidden" name="tipo" value="${t.tipo}">
      <button class="botao pequeno" type="submit">${t.tipo === 'audio' ? 'Já gravei e mandei' : 'Já mandei'}</button>
      <button class="botao pequeno secundario" type="submit" name="pulado" value="1">Pular</button></form>`}
    ${compacto ? '' : html`<p class="ajuda">Se a doutora respondeu, registre a resposta abaixo: a sequência para sozinha.</p>`}</div>`;
}

/** Conversa marcada com a doutora: aparece no topo do lead e da Fila do dia até ser feita. */
export function cartaoConversa(lead, ctx, { voltar = '', compacto = false } = {}) {
  if (!conversaPendente(lead)) return '';
  const c = lead.conversaMarcada;
  return html`<div class="cartao"><h3>${compacto ? html`<a href="/lead/${lead.id}">${lead.empresa}</a> · ` : ''}Conversa marcada: ${c.quando}</h3>
    ${c.nota ? html`<p class="suave">${c.nota}</p>` : ''}
    <p class="suave">Siga a "Conversa de 15 minutos" do kit: pergunte antes de falar, mostre a perda com os números dela (<a href="/lead/${lead.id}/diagnostico">Diagnóstico</a>), mostre o projeto e peça a decisão.</p>
    ${telDe(lead) ? html`<p><a class="botao primario" href="${telDe(lead)}">${rotuloLigar(lead)}</a></p>` : ''}
    <form method="post" action="/lead/${lead.id}/conversa-feita" class="linha-form">${campoCsrf(ctx.sessao)}${campoVoltar(voltar)}<button class="botao pequeno" type="submit">Conversa feita</button></form>
    ${compacto ? '' : html`<p class="ajuda">Depois, registre a resposta abaixo ("yes", outra coisa ou "no").</p>`}</div>`;
}

/** O que é próprio do lead para o áudio e a ligação, e o histórico das ligações. */
export function cartaoRoteiro(lead, ctx, config) {
  if (lead.canal !== 'whatsapp' || !['enviado', 'respondeu', 'yes'].includes(lead.estado)) return '';
  const r = lead.roteiro || {};
  const padrao = (tipo) => {
    const semProprio = { ...lead, roteiro: { ...r, [tipo]: '' } };
    return textoDoToque(semProprio, tipo);
  };
  const feitos = (lead.toques || []).map((t) => `${TOQUES.find((x) => x.tipo === t.tipo)?.titulo || t.tipo}: ${t.pulado ? 'pulado' : 'feito'} em ${dataHora(t.data, config.fuso)}${t.nota ? ` (${t.nota})` : ''}`);
  const ligacoes = (lead.ligacoes || []).map((l) => `${dataHora(l.data, config.fuso)}: ${RESULTADOS_LIGACAO[l.resultado]}${l.quando ? `, ${l.quando}` : ''}${l.nota ? ` · ${l.nota}` : ''}`);
  return html`<section class="cartao secao" id="roteiro" aria-labelledby="t-roteiro"><h2 id="t-roteiro">Áudio e ligação</h2>
    ${feitos.length || ligacoes.length ? html`<ul>${[...feitos, ...ligacoes].map((x) => html`<li>${x}</li>`)}</ul>` : html`<p class="suave">Nenhum toque feito ainda.</p>`}
    <form method="post" action="/lead/${lead.id}/roteiro">${campoCsrf(ctx.sessao)}
      <div class="campo"><label for="rot-sec">Nome de quem atende (secretária ou recepção)</label><input id="rot-sec" name="secretariaNome" type="text" value="${r.secretariaNome || ''}" placeholder="Larissa"></div>
      <div class="campo"><label for="rot-tel">Telefone do Google (o fixo do perfil da clínica)</label><input id="rot-tel" name="telefone" type="tel" value="${r.telefone ? formatarBR(r.telefone) : ''}" placeholder="(31) 3222-1234"><p class="ajuda">É o número que a recepção atende. O do WhatsApp costuma ser de plataforma: a ligação não toca e cai na caixa postal.</p></div>
      <div class="campo largo"><label for="rot-dor">A dor dela, em uma frase (entra depois de "Notei que")</label><input id="rot-dor" name="dor" type="text" value="${r.dor || ''}" placeholder="o anúncio leva direto para o WhatsApp, sem uma página com os resultados">
        <p class="ajuda">Sem "você" nem "ela": serve para a doutora e para a recepção. Vazio, usa: ${dorDe({ ...lead, roteiro: { ...r, dor: '' } })}</p></div>
      <div class="campo largo"><label for="rot-audio">Áudio escrito à mão (vazio = modelo)</label><textarea id="rot-audio" name="audio" rows="4" placeholder="${padrao('audio')}">${r.audio || ''}</textarea></div>
      <div class="campo largo"><label for="rot-lig">Abertura da ligação escrita à mão (vazio = modelo)</label><textarea id="rot-lig" name="ligacao" rows="4" placeholder="${padrao('ligacao')}">${r.ligacao || ''}</textarea></div>
      <button class="botao" type="submit">Salvar</button></form>
    ${toqueDevido(lead, ctx.ws.relogio())?.tipo === 'ligacao' ? '' : html`${roteiroCompleto(lead)}
      <details><summary>Registrar uma ligação fora da sequência</summary>${formLigacao(lead, ctx, { prefixo: 'rot' })}</details>`}
  </section>`;
}
