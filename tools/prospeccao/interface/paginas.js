import { html, cru, dataHora } from './html.js';
import { pagina, selo, seloNivel, campoCsrf, VERSAO } from './layout.js';
import { porPrioridade } from '../nucleo/prioridade.js';
import { situacaoLimite } from '../regras/limite.js';
import { emSilencio, formatarHora } from '../regras/agenda.js';
import { listaDeVerificacao } from '../regras/checklist.js';
import { PAISES } from '../regras/paises.js';
import { calcularMetricas, resumoSemanal } from '../metricas/metricas.js';
import { IDIOMAS } from '../qualidade/estilo.js';
import { resumosDe, configRodada, propostaAguardando } from '../rodada/rodada.js';
import { Colecao } from '../nucleo/armazenamento.js';
import { dataLocal } from '../regras/agenda.js';
import { linkBibliotecaMeta } from '../busca/anunciantes.js';

/** Combinações nicho + cidade da rotação ativa (do Brasil primeiro), para as buscas prontas da Biblioteca. */
function linhasRotacao(config) {
  const vistos = new Set();
  return configRodada(config).ativos.filter((x) => x.pais === 'BR').filter((x) => {
    const k = `${x.nicho}|${x.cidade}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).slice(0, 8);
}

const ESTADO_LEAD = {
  analisando: ['neutro', 'Analisando'],
  analisado: ['atencao', 'Pronto para rascunho'],
  rascunho: ['aprovacao', 'Rascunho para revisar'],
  aprovado: ['aprovacao', 'Aprovado: enviar no Gmail'],
  enviado: ['neutro', 'Enviado, aguardando'],
  respondeu: ['atencao', 'Respondeu'],
  yes: ['ok', 'Disse "yes"'],
  recusou: ['bloqueado', 'Recusou'],
  descartado: ['bloqueado', 'Descartado'],
};

export function seloLead(lead) {
  const [tipo, rotulo] = ESTADO_LEAD[lead.estado] || ['neutro', lead.estado];
  return selo(tipo, rotulo);
}

export function cartaoLead(lead) {
  const motivo = lead.estado === 'descartado'
    ? `Descartado: ${lead.descarte?.motivo}`
    : lead.estado === 'enviado' && lead.enviadoEm
      ? `Enviado em ${dataHora(lead.enviadoEm)}${lead.fonte?.startsWith('rodada manual') ? ' (antes da ferramenta)' : ''}. Sem resposta até agora.`
      : (lead.motivos || []).slice(0, 3).map((m) => `${m.pontos >= 0 ? '+' : ''}${m.pontos} ${m.motivo}`).join(' · ');
  return html`<article class="cartao lead">
    <div class="nota" aria-label="${lead.nota === null || lead.nota === undefined ? 'Sem nota' : `Nota ${lead.nota} de 100`}">${lead.nota ?? '✓'}</div>
    <h3><a href="/lead/${lead.id}">${lead.empresa}</a></h3>
    <div>${seloLead(lead)}</div>
    <p class="suave">${lead.cidade || 'cidade a conferir'}${lead.regiao ? `, ${lead.regiao}` : ''} · ${lead.dominio} · ${lead.idioma}</p>
    <p class="motivo">${motivo || 'Sem motivo registrado'}</p>
  </article>`;
}

/* ---------- Entrar ---------- */
export function paginaEntrar({ config, definido, erro, tema }) {
  return html`<!doctype html>
<html lang="pt-BR" data-theme="${tema === 'auto' ? '' : tema}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Entrar · ${config.marca?.nomeCurto || config.nome}</title>
<link rel="stylesheet" href="/estatico/tema.css?v=${VERSAO}"><link rel="stylesheet" href="/estatico/estilo.css?v=${VERSAO}"></head>
<body><main id="conteudo" class="entrar">
<div class="cartao">
<h1>${definido ? 'Entrar' : 'Criar PIN'}</h1>
<p class="suave">${definido ? `Ferramenta local de ${config.nome}. Só abre neste computador.` : 'Primeiro acesso. Escolha um PIN de 6 a 12 números. Ele protege a ferramenta neste computador; não existe recuperação, só apagar a pasta de dados.'}</p>
${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
<form method="post" action="${definido ? '/entrar' : '/pin/criar'}">
  <div class="campo"><label for="pin">PIN</label><input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required pattern="[0-9]{6,12}"></div>
  ${definido ? '' : html`<div class="campo"><label for="pin2">Repita o PIN</label><input id="pin2" name="pin2" type="password" inputmode="numeric" required pattern="[0-9]{6,12}"></div>`}
  <button class="botao primario" type="submit">${definido ? 'Entrar' : 'Criar PIN e entrar'}</button>
</form></div></main></body></html>`;
}

/* ---------- Rodadas automáticas (resumo do dia na tela Hoje) ---------- */
function secaoRodadas(ws, agora, config) {
  const hoje = dataLocal(agora, config.fuso);
  const resumos = resumosDe(ws).filter((r) => dataLocal(Date.parse(r.data), config.fuso) === hoje);
  const estados = new Colecao(ws.pasta, 'rodadas', 'rod').filtrar((r) => r.chave.startsWith(hoje) && r.estado !== 'ok');
  const aviso = propostaAguardando(configRodada(config))
    ? html`<div class="alerta" role="status">${selo('aprovacao', 'Precisa de você')} <strong>Rotação nova aguardando sua aprovação.</strong> Até lá, as rodadas não fazem busca nova: só medem de novo a fila. <a href="/configuracoes#rodada">Ver e aprovar em Configurações</a></div>`
    : '';
  if (!resumos.length && !estados.length) {
    return html`<section class="secao" aria-labelledby="t-rod"><h2 id="t-rod">Rodadas automáticas</h2>${aviso}<p class="vazio">Nenhuma rodada hoje. O agente agendado roda em dias úteis; para rodar agora: <code>npm.cmd run prospeccao:rodada</code>. Rodada nunca envia nada.</p></section>`;
  }
  return html`<section class="secao" aria-labelledby="t-rod"><h2 id="t-rod">Rodadas automáticas de hoje</h2>${aviso}
  <p class="suave">Busca, medição de novo e rascunhos escritos pelo modelo (sem IA, sem gastar tokens). Nada é enviado nem agendado pelas rodadas.</p>
  ${estados.map((e) => html`<div class="alerta ${e.estado === 'falhou' ? 'grave' : ''}" role="status">${e.estado === 'falhou' ? selo('erro', 'Falhou') : e.estado === 'pausada' ? selo('so-voce', 'Pausada') : selo('neutro', e.estado)} ${e.chave}: ${e.erro || e.motivo || ''}</div>`)}
  ${resumos.reverse().map((r) => html`<article class="cartao"><h3>${dataHora(r.data, config.fuso)} · ${r.item ? `${r.item.nicho} em ${r.item.cidade}${r.item.regiao ? `, ${r.item.regiao}` : ''}` : `Sem busca nova: ${r.semBusca}`}</h3>
    ${r.rotacao?.texto ? html`<p class="suave">${r.rotacao.texto}</p>` : ''}
    ${r.item && r.diagnostico && r.diagnostico.motivo !== 'ok' ? html`<p><strong>Por que nenhum lead novo:</strong> ${r.diagnostico.texto}</p>` : ''}
    <p>${r.item ? html`<span class="num">${r.encontrados || 0}</span> encontrado(s) · ` : ''}<span class="num">${r.novos.length}</span> lead(s) novo(s) ·<span class="num">${r.descartados.length}</span> descartado(s) · <span class="num">${r.remedidos}</span> medido(s) de novo · <span class="num">${r.mudaram.length}</span> mudou(aram) · <span class="num">${(r.rascunhos || r.briefs || []).length}</span> rascunho(s) escrito(s) · <span class="num">${r.aguardandoAprovacao.length}</span> esperando aprovação</p>
    ${r.novos.length ? html`<p>Novos: ${r.novos.map((n, i) => html`${i ? ', ' : ''}<a href="/lead/${n.leadId}">${n.empresa}</a> (${n.nota})`)}</p>` : ''}
    ${r.paraConferir?.length ? html`<p>Instagram para conferir à mão: ${r.paraConferir.map((p, i) => html`${i ? ', ' : ''}<a href="/lead/${p.leadId}#instagram">@${p.usuario}</a>`)}</p>` : ''}
    ${r.bibliotecaMeta ? html`<p class="suave">Anúncios desta linha: <a href="${r.bibliotecaMeta}" target="_blank" rel="noopener noreferrer">abrir a Biblioteca do Meta</a> e colar os que valerem em <a href="/buscar#anuncios">Buscar</a>.</p>` : ''}
    ${r.mudaram.length ? html`<p>Mudaram: ${r.mudaram.map((m, i) => html`${i ? '; ' : ''}<a href="/lead/${m.leadId}">${m.empresa}</a> (${m.antes || '—'} → ${m.depois || '—'})`)}</p>` : ''}
    ${r.filaCancelada?.length ? html`<p>Tirados da fila (o problema sumiu): ${r.filaCancelada.map((f) => f.empresa).join(', ')}</p>` : ''}
    ${r.descartados.length ? html`<details><summary>Descartados e por quê</summary><ul>${r.descartados.map((d) => html`<li>${d.dominio}: ${d.motivo}</li>`)}</ul></details>` : ''}
    ${r.erros.length ? html`<p class="suave">Avisos: ${r.erros.join(' · ')}</p>` : ''}
  </article>`)}</section>`;
}

/* ---------- Hoje ---------- */
export function paginaHoje(ctx) {
  const { ws } = ctx;
  const config = ws.config();
  const agora = ws.relogio();
  const lim = situacaoLimite(ws, agora);
  const leads = ws.leads.todos();
  const privado = ws.privado();
  const rascunhos = ws.rascunhos.filtrar((r) => r.estado === 'pronto');
  const fila = ws.fila.filtrar((f) => f.estado === 'agendado').sort((a, b) => a.agendadoPara.localeCompare(b.agendadoPara));
  const aguardando = leads.filter((l) => l.estado === 'enviado');
  const lembretes = aguardando.filter((l) => agora - Date.parse(l.enviadoEm) >= 7 * 86400000);
  const prontos = leads.filter((l) => l.estado === 'analisado').sort(porPrioridade);
  const integridade = ws.registro.verificar();

  const alertas = [];
  if (!privado.enderecoPostal || !privado.emailRemetente) alertas.push(['grave', html`Falta endereço postal ou e-mail do remetente. Sem isso nenhum e-mail para os EUA pode ser aprovado. <a href="/configuracoes#assinatura">Preencher em Configurações</a>.`]);
  if (!integridade.ok) alertas.push(['grave', `Registro com problema na linha ${integridade.linha}: ${integridade.motivo}. Algo alterou o arquivo.`]);
  for (const f of fila) if (emSilencio(Date.parse(f.agendadoPara), config.fuso, config.regras.horarioSilencio)) alertas.push(['', `Um lembrete cai no seu horário de silêncio (${formatarHora(Date.parse(f.agendadoPara), config.fuso)}). Ele fica na fila até de manhã.`]);
  if (lim.restante === 0 && lim.limite > 0) alertas.push(['', `Limite do dia atingido (${lim.usados}/${lim.limite}). Novas aprovações só amanhã.`]);

  const corpo = html`
<div class="cabeca"><div><h1>Hoje</h1><p class="suave">O que precisa de você agora, por que, e o que acontece ao clicar.</p></div></div>
${alertas.map(([g, t]) => html`<div class="alerta ${g}" role="${g === 'grave' ? 'alert' : 'status'}">${t}</div>`)}
<section class="cartao" aria-labelledby="t-fila-dia"><h2 id="t-fila-dia">Fila do dia</h2>
  <p><span class="num">${fila.length}</span> para enviar · <span class="num">${rascunhos.length}</span> para aprovar · <span class="num">${prontos.length}</span> para escrever · <span class="num">${leads.filter((l) => l.estado === 'conferir').length}</span> perfis para conferir</p>
  <p><a class="botao primario" href="/fila-do-dia">Abrir a Fila do dia</a> <span class="suave">Tudo o que precisa de você, numa tela, em ordem.</span></p></section>
<div class="grade">
  <section class="cartao" aria-labelledby="t-limite"><h2 id="t-limite">Limite do dia</h2>
    <div class="medidor"><span class="grande">${lim.usados}/${lim.limite}</span><div class="barra" role="img" aria-label="${lim.usados} de ${lim.limite} usados"><span style="width:${lim.limite ? Math.round((lim.usados / lim.limite) * 100) : 100}%"></span></div></div>
    <p class="suave">Teto rígido para conta Gmail nova. Muda só em Configurações, e a mudança fica no registro.</p></section>
  <section class="cartao" aria-labelledby="t-resumo"><h2 id="t-resumo">Resumo</h2>
    <ul class="suave">
      <li><span class="num">${rascunhos.length}</span> rascunho(s) para revisar</li>
      <li><span class="num">${fila.length}</span> aprovado(s) esperando você enviar</li>
      <li><span class="num">${aguardando.length}</span> enviado(s) aguardando resposta</li>
      <li><span class="num">${lembretes.length}</span> sem resposta há 7 dias ou mais (um lembrete curto é permitido)</li>
    </ul></section>
</div>

${secaoRodadas(ws, agora, config)}

<section class="secao" aria-labelledby="t-fila"><h2 id="t-fila">Enviando em breve</h2>
${fila.length ? html`<p class="suave">Primeiro contato nunca sai sozinho. No horário, copie o texto no lead e envie pelo Gmail; depois marque "Já enviei". Cancelar devolve o rascunho e libera a vaga do dia.</p>
<ul class="fila">${fila.map((f) => {
    const lead = ws.leads.obter(f.leadId);
    return html`<li><div><a href="/lead/${lead.id}"><strong>${lead.empresa}</strong></a> ${seloNivel(f.nivel)}<br><span class="suave">Manhã de lá: ${formatarHora(Date.parse(f.agendadoPara), f.fusoDestino, 'pt-BR')} (${f.fusoDestino}) · aqui: ${formatarHora(Date.parse(f.agendadoPara), config.fuso)}</span> · <span class="contagem" data-ate="${f.agendadoPara}">${dataHora(f.agendadoPara, config.fuso)}</span></div>
      <div><a class="botao pequeno" href="/lead/${lead.id}#enviar">Abrir texto</a>
      <form method="post" action="/fila/${f.id}/cancelar" class="inline">${campoCsrf(ctx.sessao)}<button class="botao pequeno perigo" type="submit">Cancelar</button></form></div></li>`;
  })}</ul>` : html`<p class="vazio">Nada na fila.</p>`}
</section>

<section class="secao" aria-labelledby="t-aprov"><h2 id="t-aprov">Rascunhos para revisar</h2>
${rascunhos.length ? html`<div class="lista-leads">${rascunhos.map((r) => {
    const lead = ws.leads.obter(r.leadId);
    let lista;
    try { lista = listaDeVerificacao(ws, r.id, agora); } catch { lista = { liberado: false, itens: [] }; }
    const faltam = lista.itens.filter((i) => !i.ok).map((i) => i.rotulo);
    return html`<article class="cartao lead"><div class="nota">${lead.nota}</div><h3><a href="/lead/${lead.id}">${lead.empresa}</a></h3>
      <div>${lista.liberado ? selo('ok', 'Pronto para aprovar') : selo('atencao', `${faltam.length} item(ns) pendente(s)`)}</div>
      <p class="suave">${r.assunto} · variante ${r.variante} · ${r.idioma}</p>
      <p class="motivo">${faltam.length ? `Falta: ${faltam.join(', ')}` : 'Lista de verificação completa.'}</p></article>`;
  })}</div>` : html`<p class="vazio">Nenhum rascunho esperando. ${prontos.length ? html`Há ${prontos.length} lead(s) analisado(s) sem rascunho, abaixo.` : html`<a href="/buscar">Buscar empresas</a>.`}</p>`}
</section>

${prontos.length ? html`<section class="secao" aria-labelledby="t-prontos"><h2 id="t-prontos">Analisados, sem rascunho</h2><div class="lista-leads">${prontos.slice(0, 6).map(cartaoLead)}</div></section>` : ''}

${aguardando.length ? html`<section class="secao" aria-labelledby="t-aguard"><h2 id="t-aguard">Aguardando resposta</h2>
<p class="suave">Chegou resposta no Gmail? Registre no lead: "no" entra na lista de recusa para sempre.</p>
<div class="lista-leads">${aguardando.map(cartaoLead)}</div></section>` : ''}
`;
  return pagina({ ...ctx, titulo: 'Hoje', atual: 'hoje', corpo });
}

/* ---------- Buscar ---------- */
export function paginaBuscar(ctx, { job = null, buscaId = null } = {}) {
  const { ws } = ctx;
  const config = ws.config();
  const buscas = ws.buscas.todos().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const busca = buscaId ? ws.buscas.obter(buscaId) : buscas[0];
  const leads = busca ? busca.leadIds.map((id) => ws.leads.obter(id)).filter(Boolean) : [];
  const bons = leads.filter((l) => l.estado !== 'descartado').sort((a, b) => b.nota - a.nota);
  const ultimo = busca || {};
  const corpo = html`
<div class="cabeca"><div><h1>Buscar</h1><p class="suave">Fontes públicas e gratuitas. Franquias, diretórios, sites bons e sites sem e-mail ficam de fora, sempre com o motivo.</p></div></div>
<div class="duas">
<section class="cartao" aria-labelledby="t-form"><h2 id="t-form">Nova busca</h2>
<form method="post" action="/buscar">${campoCsrf(ctx.sessao)}
  <div class="linha-form">
    <div class="campo"><label for="nicho">Nicho (em inglês para os EUA)</label><input id="nicho" name="nicho" type="text" required value="${ultimo.nicho || config.busca.nichosSugeridos[0]}" list="nichos"><datalist id="nichos">${config.busca.nichosSugeridos.map((n) => html`<option value="${n}">`)}</datalist></div>
    <div class="campo"><label for="cidade">Cidade</label><input id="cidade" name="cidade" type="text" required value="${(ultimo.pais || 'US') === 'BR' ? 'Brasil' : (ultimo.cidade || 'Raleigh')}"><p class="ajuda">Para anúncios da Biblioteca do Brasil todo, escreva <strong>Brasil</strong>: cada lead fica com a cidade a conferir e a mensagem só sai depois que você anotar a cidade.</p></div>
    <div class="campo"><label for="regiao">Estado / região</label><input id="regiao" name="regiao" type="text" value="${(ultimo.pais || 'US') === 'BR' ? '' : (ultimo.regiao || 'NC')}"><p class="ajuda">Sigla do estado nos EUA. Define o fuso da manhã de envio.</p></div>
  </div>
  <div class="linha-form">
    <div class="campo"><label for="pais">País</label><select id="pais" name="pais">${Object.entries(PAISES).map(([c, p]) => html`<option value="${c}" ${c === (ultimo.pais || 'US') ? cru('selected') : ''}>${p.nome}${config.regras.paisesLiberados.includes(c) ? '' : ' (bloqueado para envio)'}</option>`)}</select></div>
    <div class="campo"><label for="canal">Canal</label><select id="canal" name="canal"><option value="email" ${(ultimo.canal || 'email') === 'email' ? cru('selected') : ''}>E-mail</option><option value="whatsapp" ${ultimo.canal === 'whatsapp' ? cru('selected') : ''}>WhatsApp (precisa de número público no site)</option></select></div>
    <div class="campo"><label for="idioma">Idioma da mensagem</label><select id="idioma" name="idioma">${IDIOMAS.map((i) => html`<option value="${i}" ${i === (ultimo.idioma || 'en') ? cru('selected') : ''}>${i}</option>`)}</select></div>
    <div class="campo"><label for="maximo">Máximo por fonte</label><input id="maximo" name="maximo" type="number" min="1" max="25" value="10"></div>
  </div>
  <fieldset><legend>Fontes</legend>
    <p class="ajuda">As duas fontes do buscador vêm desmarcadas: a busca do dia é a colagem da Biblioteca, e o perfil de cada anunciante é procurado sozinho. Marque só quando quiser buscar também perfis e sites pelo buscador.</p>
    <label class="escolha"><input type="checkbox" name="fontes" value="instagram"> Instagram, pelo buscador (só lê o resultado da busca; nunca abre o Instagram; cada perfil vai para "Conferir à mão")</label>
    <label class="escolha"><input type="checkbox" name="fontes" value="duckduckgo"> DuckDuckGo (sites; perfis de diretório só com WhatsApp entram antes)</label>
    <label class="escolha"><input type="checkbox" name="fontes" value="expertise" data-padrao-us ${(ultimo.pais || 'US') === 'US' ? cru('checked') : ''}> Lista da Expertise.com (só EUA)</label>
    <div class="campo"><label for="expertiseUrl">Link da lista da Expertise.com (opcional)</label><input id="expertiseUrl" name="expertiseUrl" type="url" placeholder="https://www.expertise.com/nc/raleigh/house-cleaning-services"></div>
    <label class="escolha"><input type="checkbox" name="fontes" value="maps" disabled> Google Maps: precisa da sua aprovação (API Places oficial, com chave e faturamento)</label>
    <div class="campo"><label for="urls">Sites colados (um por linha, opcional)</label><textarea id="urls" name="urls"></textarea></div>
  </fieldset>
  <fieldset id="anuncios"><legend>Anúncios (Biblioteca do Meta, colando links)</legend>
    <p class="ajuda">Os termos do Meta proíbem a leitura automática da Biblioteca. Abra a busca, escolha anúncios de clínicas, e cole uma linha por anúncio:
    <code>link do anúncio | destino | nome da página | ativo desde</code>. Destino é o endereço para onde o anúncio leva (site, wa.me, instagram.com/…) ou a palavra "formulário".
    Exemplo: <code>https://www.facebook.com/ads/library/?id=123 | wa.me/55DDNUMERO | Clínica X | 10/11/2026</code></p>
    <p class="ajuda">Buscas prontas: ${linhasRotacao(config).map((x, i) => html`${i ? ' · ' : ''}<a href="${linkBibliotecaMeta(x)}" target="_blank" rel="noopener noreferrer">${x.nicho} em ${x.cidade}</a>`)}</p>
    <div class="ler-perfil" data-ler-biblioteca>
      <p><strong>Vários de uma vez:</strong> com a busca da Biblioteca aberta no seu navegador, role até carregar os anúncios, copie a página inteira (Ctrl+A, Ctrl+C) e cole no quadro abaixo (Ctrl+V). A ferramenta monta uma linha por página que anuncia, com o anúncio mais antigo dela. O que o texto não mostra fica com "?" para você completar.</p>
      <textarea class="colar-print" data-zona-biblioteca rows="2" aria-label="Colar aqui o texto da página da Biblioteca" placeholder="Cole aqui a página da Biblioteca (Ctrl+V)"></textarea>
      <p class="status-perfil" data-status-biblioteca role="status" aria-live="polite"></p>
    </div>
    <div class="campo"><label for="anuncios-colados">Anúncios colados (um por linha)</label><textarea id="anuncios-colados" name="anuncios" rows="4"></textarea></div>
    <p class="ajuda">Anúncio colado entra sempre (não conta no máximo). O destino é medido como qualquer site; WhatsApp, Instagram e Facebook não são abertos: viram "sem site próprio". Se o negócio já estiver na ferramenta, o anúncio é unido ao lead que existe.</p>
  </fieldset>
  <p class="ajuda">Ao buscar: a ferramenta abre cada site no PC e num celular de 375 px, mede e guarda capturas como prova. Não envia nada. Não usa API paga.</p>
  <button class="botao primario" type="submit">Buscar e analisar</button>
</form></section>
<section aria-labelledby="t-prog">
${job ? html`<div class="cartao" data-job="${job}"><h2 id="t-prog">Andamento</h2><p data-texto aria-live="polite">Começando…</p><div class="progresso" aria-hidden="true"><span data-barra style="width:5%"></span></div></div>` : html`<div class="cartao"><h2 id="t-prog">Buscas anteriores</h2>
${buscas.length ? html`<ul>${buscas.slice(0, 10).map((b) => html`<li><a href="/buscar?busca=${b.id}">${b.nicho} · ${b.cidade}</a> <span class="suave">${dataHora(b.criadoEm, config.fuso)} · ${b.leadIds.length} analisados</span></li>`)}</ul>` : html`<p class="suave">Nenhuma busca ainda.</p>`}</div>`}
</section>
</div>
${busca ? html`<section class="secao" aria-labelledby="t-res"><h2 id="t-res">Resultado: ${busca.nicho} em ${busca.cidade}</h2>
<p class="suave">${busca.encontrados} encontrados · ${bons.length} para abordar · ${busca.descartados.length} descartados · ${dataHora(busca.criadoEm, config.fuso)}</p>
${busca.erros?.length ? html`<div class="alerta">${busca.erros.join(' · ')}</div>` : ''}
${bons.length ? html`<div class="lista-leads">${bons.map(cartaoLead)}</div>` : html`<p class="vazio">Nenhum lead bom nesta busca.</p>`}
<h3 class="secao">Descartados e por quê</h3>
<div class="rolagem" tabindex="0" role="region" aria-label="Tabela"><table class="tabela"><thead><tr><th scope="col">Empresa</th><th scope="col">Site</th><th scope="col">Fonte</th><th scope="col">Motivo</th></tr></thead><tbody>
${busca.descartados.map((d) => html`<tr><td>${d.leadId ? html`<a href="/lead/${d.leadId}">${d.titulo}</a>` : d.titulo}</td><td>${d.dominio}</td><td>${d.fonte}</td><td>${d.motivo}</td></tr>`)}
</tbody></table></div></section>` : ''}
`;
  return pagina({ ...ctx, titulo: 'Buscar', atual: 'buscar', corpo });
}

/* ---------- Números ---------- */
const pct = (x) => `${Math.round(x * 100)}%`;
function tabelaGrupo(titulo, linhas) {
  return html`<section class="cartao"><h3>${titulo}</h3>${linhas.length ? html`<div class="rolagem" tabindex="0" role="region" aria-label="Tabela"><table class="tabela"><thead><tr><th scope="col">${titulo.replace('Por ', '')}</th><th scope="col">Envios</th><th scope="col">Resposta</th><th scope="col">"yes"</th><th scope="col">Devolvidos</th></tr></thead><tbody>
  ${linhas.map((g) => html`<tr><td>${g.chave}</td><td class="num">${g.envios}</td><td class="num">${g.respostas} (${pct(g.taxaResposta)})</td><td class="num">${g.yes} (${pct(g.taxaYes)})</td><td class="num">${g.devolvidos}</td></tr>`)}
  </tbody></table></div>` : html`<p class="suave">Sem envios ainda.</p>`}</section>`;
}

export function paginaNumeros(ctx) {
  const { ws } = ctx;
  const m = calcularMetricas(ws);
  const corpo = html`
<div class="cabeca"><div><h1>Números</h1><p class="suave">Contagem do que foi enviado por você e do que você registrou como resposta. Saúde da entrega é indicador, não prova de caixa de entrada.</p></div></div>
<div class="grade">
  <div class="cartao"><h2>Envios</h2><p class="grande">${m.total.envios}</p></div>
  <div class="cartao"><h2>Taxa de resposta</h2><p class="grande">${pct(m.total.taxaResposta)}</p><p class="suave">${m.total.respostas} resposta(s)</p></div>
  <div class="cartao"><h2>"yes"</h2><p class="grande">${m.total.yes}</p><p class="suave">${pct(m.total.taxaYes)} dos envios</p></div>
  <div class="cartao"><h2>Edições por rascunho</h2><p class="grande">${m.edicoesMedias.toFixed(1)}</p><p class="suave">Se sobe, os modelos precisam de ajuste.</p></div>
</div>
<div class="grade secao">${tabelaGrupo('Por nicho', m.porNicho)}${tabelaGrupo('Por cidade', m.porCidade)}${tabelaGrupo('Por idioma', m.porIdioma)}${tabelaGrupo('Por variante', m.porVariante)}</div>
<section class="secao cartao"><h2>Saúde da entrega</h2>${m.saude.length ? html`<ul>${m.saude.map((s) => html`<li>${s.chave}: ${s.devolvidos} devolução(ões)</li>`)}</ul>` : html`<p class="suave">Nenhuma devolução registrada.</p>`}</section>
<section class="secao cartao"><h2>Relatório semanal</h2><pre class="texto">${resumoSemanal(ws)}</pre></section>
`;
  return pagina({ ...ctx, titulo: 'Números', atual: 'numeros', corpo });
}

/* ---------- Registro ---------- */
export function paginaRegistro(ctx) {
  const { ws } = ctx;
  const config = ws.config();
  const linhas = ws.registro.ler().reverse().slice(0, 300);
  const v = ws.registro.verificar();
  const corpo = html`
<div class="cabeca"><div><h1>Registro</h1><p class="suave">Tudo o que a ferramenta e você fizeram, quando, por qual regra e quem aprovou. Só se acrescenta; nada se apaga.</p></div>
<div>${v.ok ? selo('ok', `Cadeia íntegra (${v.linhas} linhas)`) : selo('erro', `Cadeia quebrada na linha ${v.linha}`)}</div></div>
<div class="rolagem cartao" tabindex="0" role="region" aria-label="Registro"><table class="tabela"><thead><tr><th scope="col">#</th><th scope="col">Quando</th><th scope="col">Ação</th><th scope="col">Regra</th><th scope="col">Quem</th><th scope="col">Alvo</th></tr></thead><tbody>
${linhas.map((l) => html`<tr><td class="num">${l.seq}</td><td class="num">${dataHora(l.data, config.fuso)}</td><td>${l.acao}</td><td>${l.regra || '—'}</td><td>${l.ator}</td><td>${l.alvo || '—'}</td></tr>`)}
</tbody></table></div>`;
  return pagina({ ...ctx, titulo: 'Registro', atual: 'registro', corpo });
}

/* ---------- Fase 2 ---------- */
export function paginaFase2(ctx, qual) {
  const textos = {
    conversas: ['Conversas', 'Cada conversa do Gmail com o selo de nível (Automático, Aprovação, Só você), o idioma detectado e a resposta sugerida no idioma de quem escreveu.', 'Hoje, registre as respostas no próprio lead (yes, no, outra, devolvido).'],
    respostas: ['Respostas aprovadas', 'Biblioteca por categoria e idioma, com o interruptor "liberar automático" por categoria e a contagem de usos e edições. Preço, contrato, pagamento, garantia e compromisso ficam sempre em "Só você".', 'Nada é respondido automaticamente nesta fase.'],
  }[qual];
  const corpo = html`<div class="cabeca"><div><h1>${textos[0]}</h1><p class="suave">Fase 2: depende da conexão com o Gmail (rascunho e leitura), que ainda não foi feita.</p></div></div>
<div class="cartao"><p>${selo('bloqueado', 'Ainda não ativo')}</p><p>${textos[1]}</p><p class="suave">${textos[2]}</p></div>`;
  return pagina({ ...ctx, titulo: textos[0], atual: qual, corpo });
}
