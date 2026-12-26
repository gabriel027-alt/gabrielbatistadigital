import fs from 'node:fs';
import path from 'node:path';
import { html, cru, dataHora } from './html.js';
import { pagina, selo, campoCsrf } from './layout.js';
import { PAISES, regraDoCanal, situacaoPais, liberadosDoCanal } from '../regras/paises.js';
import { LIMITE_MAXIMO } from '../regras/limite.js';
import { Supressao } from '../regras/supressao.js';
import { apiLigada, MODELO_API } from '../escrita/escritor-api.js';
import { pastaDados } from '../nucleo/caminhos.js';
import { configRodada, rotacaoParaTexto, CANAIS, BLOCOS, propostaAguardando } from '../rodada/rodada.js';
import { LIMITE_WHATSAPP_MAXIMO, LIMITE_WHATSAPP_PADRAO, formatarBR } from '../regras/whatsapp.js';

/** Situação de envio de um bloco: canal, regra do país para esse canal e, no WhatsApp, o número de prospecção. */
function situacaoBloco(config, privado, item) {
  const s = situacaoPais(item.pais, liberadosDoCanal(config, item.canal), item.canal);
  const canal = item.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail';
  const faltas = [];
  if (!s.liberado) faltas.push(s.motivo);
  if (item.canal === 'whatsapp' && !privado.numeroProspeccao) faltas.push('Falta o número de prospecção (chip separado) em "Remetente, endereço e WhatsApp".');
  return html`<p>${selo('neutro', `Canal: ${canal}`)} ${faltas.length ? selo('bloqueado', 'Envio bloqueado') : selo('ok', 'Envio liberado')}</p>
    ${faltas.length ? html`<ul class="ajuda">${faltas.map((f) => html`<li>${f}</li>`)}</ul><p class="ajuda">A busca e os rascunhos podem rodar; nada sai antes de você liberar.</p>` : html`<p class="ajuda">${s.motivo}</p>`}`;
}

function listaBloco(itens) {
  const nichos = [...new Set(itens.map((x) => x.nicho))];
  const cidades = [...new Set(itens.map((x) => `${x.cidade}${x.regiao ? `, ${x.regiao}` : ''}`))];
  return html`<p><strong>Nichos:</strong> ${nichos.join(' · ')}</p><p><strong>Cidades, nesta ordem:</strong> ${cidades.join(' → ')}</p><p class="suave num">${itens.length} combinações</p>`;
}

/** Rotação proposta (aguardando aprovação) ou aprovada: blocos com canal, regra do país e liga/desliga. */
function secaoProposta(ctx, config, rodada, privado) {
  const p = rodada.proposta;
  if (!p) return '';
  const aguardando = propostaAguardando(rodada);
  const fonte = aguardando ? p.itens : rodada.rotacao;
  const blocos = Object.keys(BLOCOS).map((b) => ({ id: b, itens: fonte.filter((x) => x.bloco === b) })).filter((b) => b.itens.length);
  return html`<div class="${aguardando ? 'alerta' : ''}" ${aguardando ? cru('role="status"') : ''}>
  <h3 class="secao">${aguardando ? html`${selo('aprovacao', 'Aguardando aprovação')} Rotação proposta` : html`${selo('ok', 'Aprovada')} Rotação em uso`}</h3>
  ${aguardando ? html`<p>Limpeza residencial nos EUA saiu da rotação. Enquanto você não aprovar esta proposta, as rodadas não fazem busca nova: só medem de novo a fila.</p>` : html`<p class="suave">Aprovada em ${dataHora(p.aprovadaEm, config.fuso)}.</p>`}
  ${blocos.map((b) => {
    const ativo = b.itens.some((x) => x.ativo !== false);
    return html`<article class="cartao"><h4>${BLOCOS[b.id]} ${ativo ? selo('ok', 'ligado') : selo('neutro', 'desligado')}</h4>
    ${situacaoBloco(config, privado, b.itens[0])}
    ${listaBloco(b.itens)}
    <form method="post" action="/configuracoes/rodada/bloco" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="bloco" value="${b.id}"><input type="hidden" name="ativo" value="${ativo ? '0' : '1'}"><button class="botao pequeno" type="submit">${ativo ? 'Desligar este bloco' : 'Ligar este bloco'}</button></form>
    </article>`;
  })}
  ${aguardando ? html`<form method="post" action="/configuracoes/rodada/aprovar">${campoCsrf(ctx.sessao)}<button class="botao primario" type="submit">Aprovar rotação proposta</button>
    <p class="ajuda">Aprovar só libera a busca. O envio continua preso às regras de cada país e canal, ao limite do dia e à sua aprovação de cada mensagem.</p></form>` : ''}
  </div>`;
}

export function paginaConfiguracoes(ctx, { erro = null } = {}) {
  const { ws } = ctx;
  const config = ws.config();
  const r = config.regras;
  const privado = ws.privado();
  let agenteEstado = {};
  try { agenteEstado = JSON.parse(fs.readFileSync(path.join(ws.pasta, 'agente-estado.json'), 'utf8')); } catch { /* ainda não ligou */ }
  const supressao = new Supressao(ws.pasta, ws.relogio).lista();
  const rodada = configRodada(config);
  const corpo = html`
<div class="cabeca"><div><h1>Configurações</h1><p class="suave">Empresa (workspace) <strong>${config.nome}</strong> · id <code>${config.id}</code> · dados em <code>${pastaDados()}</code> (fora do Git).</p></div></div>
${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
<div class="duas">
<div>
<section class="cartao" aria-labelledby="t-regras"><h2 id="t-regras">Limites e horários</h2>
<form method="post" action="/configuracoes/regras">${campoCsrf(ctx.sessao)}
  <div class="linha-form">
    <div class="campo"><label for="limite">Limite diário de primeiros contatos</label><input id="limite" name="limiteDiario" type="number" min="0" max="${LIMITE_MAXIMO}" value="${r.limiteDiario}"><p class="ajuda">Teto absoluto: ${LIMITE_MAXIMO}. Padrão 3 para conta Gmail nova.</p></div>
    <div class="campo"><label for="j-ini">Janela de envio (hora de lá), início</label><input id="j-ini" name="janelaInicio" type="time" value="${r.janelaEnvio.inicio}"></div>
    <div class="campo"><label for="j-fim">Janela de envio, fim</label><input id="j-fim" name="janelaFim" type="time" value="${r.janelaEnvio.fim}"></div>
  </div>
  <div class="linha-form">
    <div class="campo"><label for="s-ini">Silêncio (sua hora), início</label><input id="s-ini" name="silencioInicio" type="time" value="${r.horarioSilencio.inicio}"></div>
    <div class="campo"><label for="s-fim">Silêncio, fim</label><input id="s-fim" name="silencioFim" type="time" value="${r.horarioSilencio.fim}"></div>
  </div>
  <label class="escolha"><input type="checkbox" name="ensaio" value="1" ${r.ensaio ? cru('checked') : ''}> Modo de ensaio (mostra o que faria, sem agendar)</label>
  <fieldset><legend>Países liberados</legend>
    <p class="ajuda">Só país com regra conferida pode ser liberado. Liberar um país novo religa o modo de ensaio.</p>
    ${Object.entries(PAISES).map(([c, p]) => html`<label class="escolha"><input type="checkbox" name="paises" value="${c}" ${r.paisesLiberados.includes(c) ? cru('checked') : ''} ${p.conferido ? '' : cru('disabled')}> ${p.nome} · ${p.lei} ${p.conferido ? selo('ok', 'conferido') : selo('bloqueado', 'não conferido')}</label>`)}
  </fieldset>
  <fieldset><legend>WhatsApp</legend>
    <div class="campo"><label for="limite-w">Limite diário de primeiros contatos pelo WhatsApp</label><input id="limite-w" name="limiteDiarioWhatsapp" type="number" min="0" max="${LIMITE_WHATSAPP_MAXIMO}" value="${r.limiteDiarioWhatsapp ?? LIMITE_WHATSAPP_PADRAO}"><p class="ajuda">Separado do e-mail. Comece com 5 e suba aos poucos: chip novo mandando muito para desconhecidos é banido. Teto: ${LIMITE_WHATSAPP_MAXIMO}.</p></div>
    <p class="ajuda">Países liberados para WhatsApp (regra própria por canal):</p>
    ${Object.entries(PAISES).map(([c]) => { const rg = regraDoCanal(c, 'whatsapp'); return html`<label class="escolha"><input type="checkbox" name="paisesWhatsapp" value="${c}" ${(r.paisesLiberadosWhatsapp || []).includes(c) ? cru('checked') : ''} ${rg.conferido ? '' : cru('disabled')}> ${rg.nome} · ${rg.lei} ${rg.conferido ? selo('ok', 'conferido') : selo('bloqueado', 'não conferido')}</label>`; })}
  </fieldset>
  <button class="botao primario" type="submit">Salvar regras</button>
</form></section>

<section class="cartao" id="rodada" aria-labelledby="t-rodada"><h2 id="t-rodada">Rodadas automáticas</h2>
<p class="suave">O agente agendado pega o próximo item ativo da rotação a cada rodada (dias úteis 9h, 13h e 17h), busca, analisa, mede de novo a fila e escreve os rascunhos pelo modelo (sem IA, sem gastar tokens). Nunca envia nem agenda nada. Pausar tudo também para as rodadas.</p>
${secaoProposta(ctx, config, rodada, privado)}
${rodada.retirados.length ? html`<details><summary>Fora da rotação (${rodada.retirados.length})</summary><ul class="suave">${rodada.retirados.map((x) => html`<li>${x.nicho} · ${x.cidade}, ${x.regiao} · ${x.motivo || ''}</li>`)}</ul><p class="ajuda">Os leads e o histórico desses itens continuam no Funil.</p></details>` : ''}
<form method="post" action="/configuracoes/rodada">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="rotacao">Rotação ativa (uma linha por item: nicho | cidade | estado | país | idioma | canal)</label>
  <textarea id="rotacao" name="rotacao" rows="6">${rotacaoParaTexto(rodada.ativos)}</textarea>
  <p class="ajuda">${rodada.ativos.length ? `Próximo: linha ${(rodada.proximo % rodada.ativos.length) + 1}.` : 'Vazia: as rodadas só medem de novo a fila.'} Canais disponíveis: ${CANAIS.join(', ')}. País precisa estar na tabela de regras. Itens de bloco desligado não aparecem aqui e são mantidos.</p></div>
  <div class="linha-form"><div class="campo"><label for="rod-max">Máximo de sites por rodada</label><input id="rod-max" name="maximo" type="number" min="1" max="25" value="${rodada.maximo}"></div></div>
  <button class="botao primario" type="submit">Salvar rotação</button>
</form></section>

<section class="cartao" id="assinatura" aria-labelledby="t-ass"><h2 id="t-ass">Remetente, endereço e WhatsApp</h2>
<p class="suave">Guardados cifrados com a proteção do Windows (DPAPI), só nesta conta deste computador. Nunca vão para o Git nem para a IA; entram no texto só na hora de copiar para o Gmail.</p>
<form method="post" action="/configuracoes/privado">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="email-rem">E-mail do remetente</label><input id="email-rem" name="emailRemetente" type="text" autocomplete="off" value="${privado.emailRemetente || ''}"></div>
  <div class="campo"><label for="numero-w">Número de prospecção (WhatsApp Business)</label><input id="numero-w" name="numeroProspeccao" type="text" inputmode="tel" autocomplete="off" placeholder="+55 DDD 9XXXX-XXXX" value="${privado.numeroProspeccao ? formatarBR(privado.numeroProspeccao) : ''}"><p class="ajuda">O chip separado, nunca o número principal do site. Digite exatamente o número que o WhatsApp Business mostra (Configurações → Perfil), com o 9. Fica cifrado aqui, fora do Git.</p></div>
  <div class="campo"><label for="tavily">Chave da Tavily (achar o @ de quem anuncia)</label><input id="tavily" name="tavilyChave" type="password" autocomplete="off" placeholder="${privado.tavilyChave ? 'guardada (vazio mantém)' : 'tvly-…'}"><p class="ajuda">Plano grátis da Tavily: 1.000 buscas por mês, sem cartão. Com a chave, o anúncio que leva ao Instagram tem o perfil procurado por ela, e o DuckDuckGo fica de reserva. Vazio mantém a chave guardada.</p></div>
  <div class="campo"><label for="youtube">Chave do YouTube (achar criadores com produto)</label><input id="youtube" name="youtubeChave" type="password" autocomplete="off" placeholder="${privado.youtubeChave ? 'guardada (vazio mantém)' : 'AIza…'}"><p class="ajuda">API oficial do YouTube, grátis (cota padrão: 100 buscas por dia). Crie no Google Cloud, ative a YouTube Data API v3 e copie a chave. Vazio mantém a chave guardada.</p></div>
  <div class="campo"><label for="endereco">Endereço postal físico válido (exigido nos EUA)</label><textarea id="endereco" name="enderecoPostal" rows="3">${privado.enderecoPostal || ''}</textarea><p class="ajuda">Pode ser caixa postal. Uma linha só fica melhor na assinatura.</p></div>
  <button class="botao primario" type="submit">Salvar</button>
</form></section>

<section class="cartao" id="agente" aria-labelledby="t-agente"><h2 id="t-agente">Agente que responde (API do WhatsApp)</h2>
<p class="suave">Responde só depois que a pessoa responde à sua primeira mensagem, com as frases da sequência (elogio → filtro: já tem site ou anúncio? → Google → prévia), e te avisa no Telegram. Preço, interesse e tudo o que foge da sequência ficam com você. Tudo cifrado aqui (DPAPI), nunca no Git. Ligue com <code>npm.cmd run prospeccao:agente</code>.</p>
<p><strong>URL de callback:</strong> ${agenteEstado.url || 'ligue o agente para ver'}<br><strong>Token de verificação:</strong> ${privado.agenteVerifyToken || 'aparece quando o agente ligar'}</p>
<form method="post" action="/configuracoes/agente">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="ag-token">Token de acesso da Meta (permanente, do usuário do sistema)</label><input id="ag-token" name="agenteToken" type="password" autocomplete="off" placeholder="${privado.agenteToken ? 'guardado (vazio mantém)' : 'EAA…'}"><p class="ajuda">Cole direto aqui, nunca no chat nem em print. Vazio mantém o guardado.</p></div>
  <div class="campo"><label for="ag-secret">Chave secreta do app</label><input id="ag-secret" name="agenteAppSecret" type="password" autocomplete="off" placeholder="${privado.agenteAppSecret ? 'guardada (vazio mantém)' : '32 letras e números'}"><p class="ajuda">Meta for Developers → app Atendimento Gabriel → Configurações do app → Básico → Chave secreta do app → Mostrar.</p></div>
  <div class="campo"><label for="ag-num">ID do número de telefone</label><input id="ag-num" name="agenteNumeroId" type="text" inputmode="numeric" autocomplete="off" value="${privado.agenteNumeroId || ''}"><p class="ajuda">Na tela "Configuração da API", abaixo do número: "Identificação do número de telefone" (só números, não é o telefone).</p></div>
  <div class="campo"><label for="ag-teste">Seu WhatsApp pessoal, para testar</label><input id="ag-teste" name="agenteTesteNumero" type="text" inputmode="tel" autocomplete="off" value="${privado.agenteTesteNumero || ''}"><p class="ajuda">Quando esse número escrever, o agente trata como uma "Dra. Teste". Vazio desliga o teste.</p></div>
  <div class="campo"><label for="ag-lead">Lead usado no teste (para cidade, nicho e prévia)</label><input id="ag-lead" name="agenteTesteLead" type="text" autocomplete="off" placeholder="lead_…" value="${privado.agenteTesteLead || ''}"></div>
  <button class="botao primario" type="submit">Salvar</button>
</form></section>

<section class="cartao" aria-labelledby="t-tabela"><h2 id="t-tabela">Regras por país</h2>
<div class="rolagem" tabindex="0" role="region" aria-label="Tabela"><table class="tabela"><thead><tr><th scope="col">País</th><th scope="col">Lei</th><th scope="col">Situação</th></tr></thead><tbody>
${Object.entries(PAISES).map(([c, p]) => html`<tr><td>${p.nome} (${c})</td><td>${p.lei}</td><td>${p.conferido ? html`${selo('ok', 'conferido')} ${p.requisitos.join(', ')}` : selo('bloqueado', 'bloqueado')}<br><span class="suave">${p.observacao}</span></td></tr>`)}
</tbody></table></div></section>
</div>
<div>
<section class="cartao" aria-labelledby="t-con"><h2 id="t-con">Conexões</h2>
<p>${selo('bloqueado', 'Gmail não conectado')} <span class="suave">Fase 2: autorização com permissão mínima (rascunho e leitura), explicada na tela antes, cifrada com DPAPI.</span></p>
<button class="botao" type="button" disabled>Revogar acesso</button></section>

<section class="cartao" aria-labelledby="t-ia"><h2 id="t-ia">Escrita</h2>
<p>Padrão: <strong>Claude Code</strong> na sua assinatura, sob pedido, com o modelo por lacunas como reserva.</p>
<p>${apiLigada(config) ? selo('aprovacao', `API ligada (${MODELO_API})`) : selo('bloqueado', 'API do Claude desligada')} <span class="suave">Custa por uso. Só liga com sua aprovação, editando <code>ia.apiAprovada</code> no workspace e instalando o SDK oficial.</span></p>
<p class="suave">A IA recebe só fatos do site público, idioma e modelo. Nunca tokens, senha, endereço ou histórico completo.</p></section>

<section class="cartao" aria-labelledby="t-sup"><h2 id="t-sup">Lista de recusa (permanente)</h2>
<p class="suave">Quem está aqui nunca mais recebe nada. Não existe botão de remover.</p>
<form method="post" action="/supressao" class="linha-form">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="sup-valor">E-mail ou @domínio</label><input id="sup-valor" name="valor" type="text" required></div>
  <div class="campo"><label for="sup-motivo">Motivo</label><input id="sup-motivo" name="motivo" type="text" value="pediu para não receber"></div>
  <div class="campo" style="align-self:end"><button class="botao" type="submit">Adicionar</button></div>
</form>
${supressao.length ? html`<ul>${supressao.map((s) => html`<li>${s.valor} <span class="suave">· ${s.motivo} · ${dataHora(s.data, config.fuso)}</span></li>`)}</ul>` : html`<p class="suave">Vazia.</p>`}</section>

<section class="cartao" aria-labelledby="t-seg"><h2 id="t-seg">Segurança</h2>
<ul class="suave">
  <li>Servidor só em 127.0.0.1 (não aparece na rede).</li>
  <li>PIN guardado como hash; 5 erros bloqueiam por 5 minutos.</li>
  <li>Cópia cifrada: <code>npm run prospeccao:backup</code> (pede uma frase). Restauração em pasta nova: <code>npm run prospeccao:restaurar</code>.</li>
  <li>Antes do commit: <code>npm run prospeccao:segredos</code> bloqueia e-mails, endereços e tokens no código.</li>
</ul>
<form method="post" action="/sair">${campoCsrf(ctx.sessao)}<button class="botao" type="submit">Sair</button></form></section>
</div></div>`;
  return pagina({ ...ctx, titulo: 'Configurações', atual: 'configuracoes', corpo });
}
