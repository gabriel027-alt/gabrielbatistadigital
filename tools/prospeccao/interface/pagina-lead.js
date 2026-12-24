import { html, cru, dataHora } from './html.js';
import { cartaoToque, cartaoConversa, cartaoRoteiro } from './cartao-roteiro.js';
import { cartaoCopiloto } from './cartao-copiloto.js';
import { pagina, selo, seloNivel, campoCsrf } from './layout.js';
import { seloLead } from './paginas.js';
import { listaDeVerificacao } from '../regras/checklist.js';
import { formatarHora } from '../regras/agenda.js';
import { RESULTADOS } from '../regras/operacoes.js';
import { linkTransparenciaAds } from '../busca/fontes.js';
import { MARCADORES, montarCorpo, TIPOS_FRASE } from '../qualidade/texto.js';
import { apiLigada } from '../escrita/escritor-api.js';
import { APOS_RESPOSTA } from '../escrita/escritor-modelo.js';
import { formElogio } from './form-elogio.js';
import { formDescartar } from './form-descartar.js';
import { diagnosticar } from '../diagnostico/especialista.js';
import { linkWaMe, formatarBR, validarNumeroProspeccao } from '../regras/whatsapp.js';
import { anuncioFraco, DESTINOS_ANUNCIO, PLATAFORMAS_ANUNCIO, ROTULO_NIVEL } from '../busca/pontuacao.js';
import fs from 'node:fs';

/** Busca pública na Biblioteca de Anúncios do Meta pelo nome da empresa (só abre a página; nada é lido sozinho). */
function linkBibliotecaMeta(lead) {
  const q = new URLSearchParams({ active_status: 'active', ad_type: 'all', country: lead.pais || 'ALL', q: lead.empresa || lead.dominio, search_type: 'keyword_unordered' });
  return `https://www.facebook.com/ads/library/?${q}`;
}
import path from 'node:path';

const ROTULO_TIPO = { saudacao: 'Saudação', apresentacao: 'Apresentação', fato: 'Fato (precisa de prova)', forca: 'Ponto forte (precisa de prova)', sugestao: 'Sugestão', oferta: 'Oferta', pergunta: 'Pergunta', despedida: 'Despedida', assinatura: 'Assinatura', recusa: 'Linha de recusa' };

function resumoValor(v) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'object') return String(v);
  return Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => `${k}: ${Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x}`).join(' · ');
}

function substituicoes(privado, mascarar) {
  return {
    [MARCADORES.email]: privado.emailRemetente || (mascarar ? '[e-mail do remetente: preencher em Configurações]' : ''),
    [MARCADORES.endereco]: privado.enderecoPostal || (mascarar ? '[endereço postal: preencher em Configurações]' : ''),
  };
}

/** "Tem secretária": muda a 2ª mensagem do WhatsApp para trazer a dor como aviso útil. */
function formSecretaria(lead, ctx) {
  return html`<form method="post" action="/lead/${lead.id}/secretaria" class="linha-form">${campoCsrf(ctx.sessao)}
    <div class="campo largo"><label><input type="checkbox" name="secretaria" value="sim" ${lead.secretaria ? cru('checked') : ''}> Quem atende é secretária ou equipe</label>
    <p class="ajuda">Sinais: o contato se chama "Agendamento", a resposta automática é da equipe ou o perfil fala em "minha equipe". Marcado, a 2ª mensagem já traz o problema que você viu, como um aviso útil, e pede para repassar ao médico. Secretária repassa o que parece importante e recusa o que parece venda.</p></div>
    <div class="campo" style="align-self:end"><button class="botao pequeno" type="submit">Salvar</button></div>
  </form>`;
}

/** Decisão sobre o lead, no topo da página: aprovar (só pede o WhatsApp) ou descartar. Também desfaz um descarte por engano. */
export function cartaoDecisao(lead, ctx) {
  if (!lead.instagram || lead.unidoA) return '';
  const ig = lead.instagram;
  if (lead.faltaNumero && lead.estado === 'analisado') {
    return html`<section class="cartao decisao" id="decisao" aria-labelledby="t-decisao"><h2 id="t-decisao">✓ Aprovado. Falta só o número</h2>
    <p>O link da bio esconde o número. <a href="${ig.linkBio}" target="_blank" rel="noopener noreferrer">Abrir a conversa</a>, toque no nome no topo e copie o número para cá. Sem ele, a ferramenta não registra o envio.</p>
    <form method="post" action="/lead/${lead.id}/aprovar-lead" class="linha-form">${campoCsrf(ctx.sessao)}
      <div class="campo"><label for="dec-contato">Número do WhatsApp</label><input id="dec-contato" name="contato" type="text" required placeholder="DDD + número"></div>
      <div class="campo" style="align-self:end"><button class="botao primario grande" type="submit">Salvar número</button></div>
    </form></section>`;
  }
  if (!['conferir', 'descartado'].includes(lead.estado)) return '';
  const numero = lead.whatsapp?.numero || ig.whatsappDigitado;
  const contato = numero ? formatarBR(numero) : /wa\.me|whatsapp/i.test(ig.linkBio || '') ? ig.linkBio : '';
  const descartado = lead.estado === 'descartado';
  return html`<section class="cartao decisao" id="decisao" aria-labelledby="t-decisao"><h2 id="t-decisao">${descartado ? 'Descartado por engano?' : 'Este lead serve?'}</h2>
    <p>${descartado ? html`Motivo do descarte: ${lead.descarte?.motivo || 'não registrado'}. Se foi engano, aprove abaixo.`
    : lead.faltaContato ? html`<strong>Não achei o WhatsApp na conferência.</strong> Abra o link da bio, copie o número e cole aqui.`
      : 'Abra o perfil, veja se vale a pena e decida. Para aprovar, basta o WhatsApp.'}
    <a href="https://www.instagram.com/${ig.usuario}/" target="_blank" rel="noopener noreferrer">Abrir @${ig.usuario}</a></p>
    <form method="post" action="/lead/${lead.id}/aprovar-lead" class="linha-form">${campoCsrf(ctx.sessao)}
      <div class="campo"><label for="dec-contato">WhatsApp (link da bio ou número)</label><input id="dec-contato" name="contato" type="text" required value="${contato}" placeholder="wa.me/… ou DDD + número"></div>
      ${lead.cidade ? '' : html`<div class="campo"><label for="dec-cidade">Cidade</label><input id="dec-cidade" name="cidade" type="text" required placeholder="ex.: Goiânia, GO"></div>`}
      <div class="campo" style="align-self:end"><button class="botao primario grande" type="submit">✓ Aprovar este lead</button></div>
    </form>
    <p class="ajuda">Aprovar não envia nada: o lead sai de "Conferir à mão" e segue para a mensagem.</p>
    ${descartado ? '' : html`<div class="decisao-nao"><span class="suave">Não serve?</span> ${formDescartar(lead, ctx)}</div>`}
  </section>`;
}

/** Perfil do Instagram: o que o buscador mostrou e o formulário da conferência à mão. */
function secaoInstagram(lead, config, ctx) {
  const ig = lead.instagram;
  return html`<h3 class="secao" id="instagram">Instagram (@${ig.usuario})</h3>
  <p class="suave">A ferramenta não abre o Instagram (os termos do Meta proíbem coleta automática). Abra o perfil no seu navegador, sem seguir nem curtir, e anote aqui o que vê. Cada dado vira prova conferida por você.
  <a href="https://www.instagram.com/${ig.usuario}/" target="_blank" rel="noopener noreferrer">Abrir @${ig.usuario}</a></p>
  <p class="suave">Do buscador: ${ig.trechoBusca ? `"${ig.trechoBusca}"` : 'sem trecho'}${ig.seguidores != null ? ` · ${ig.seguidores} seguidores (${ig.fonteNumeros})` : ''}${ig.conferidoEm ? ` · conferido em ${dataHora(ig.conferidoEm, config.fuso)}` : ''}</p>
  <div class="ler-perfil" data-ler-perfil="${lead.id}">
    <p><strong>Preencher sozinho:</strong> com o perfil aberto no navegador, copie o texto da página (Ctrl+A, Ctrl+C) ou tire um print só do topo do perfil (Win+Shift+S). Clique no quadro abaixo e cole (Ctrl+V). A ferramenta preenche os campos; você confere e salva.</p>
    <div class="colar-print" tabindex="0" data-zona-perfil role="group" aria-label="Área para colar o texto ou o print do perfil">
      <p>Clique aqui e cole o texto ou o print (Ctrl+V), ou <label class="botao pequeno">escolha o print<input type="file" accept="image/*" data-arquivo-perfil class="sr"></label></p>
    </div>
    <p class="ajuda">O texto copiado sai exato. O print é lido pelo OCR do próprio Windows, sem internet e sem custo, mas pode trocar letras: confira o link. A data do último post não está no topo: cole também o texto ou o print do primeiro post que não esteja fixado.</p>
    <p class="status-perfil" data-status-perfil role="status" aria-live="polite"></p>
    <details data-lido-perfil hidden><summary>O que a ferramenta leu</summary><pre></pre></details>
  </div>
  <form method="post" action="/lead/${lead.id}/instagram" class="linha-form" data-form-instagram>${campoCsrf(ctx.sessao)}
    <div class="campo"><label for="ig-link">Link na bio (vazio se não tiver)</label><input id="ig-link" name="linkBio" type="url" inputmode="url" value="${ig.linkBio || ''}" placeholder="https://… ou wa.me/…"></div>
    <div class="campo"><label for="ig-zap">WhatsApp do link (se não aparece o número)</label><input id="ig-zap" name="whatsappNumero" type="tel" inputmode="tel" value="${ig.whatsappDigitado ? formatarBR(ig.whatsappDigitado) : ''}" placeholder="DDD + número, com o 9"><p class="ajuda">Link do tipo api.whatsapp.com/message/… esconde o número: toque nele no celular, veja o número na conversa e digite aqui (com o 9).</p></div>
    <div class="campo"><label for="ig-site">Site do link (só se a ferramenta pedir)</label><input id="ig-site" name="siteFinal" inputmode="url" value="${ig.linkSeguido?.digitado ? (ig.linkSeguido.siteProprio || 'nenhum') : ''}" placeholder="https://… ou nenhum"><p class="ajuda">A ferramenta segue o link da bio sozinha (bit.ly, Linktree, pink.med…) até o site final. Se ela não conseguir abrir, abra o link, veja aonde leva e escreva o site próprio, ou "nenhum".</p></div>
    <div class="campo"><label><input type="checkbox" name="siteForaDoAr" value="sim"> Abri o site no meu navegador e ele não abre</label><input aria-label="O que aparece no lugar do site" name="erroSite" placeholder="ex.: 403 Forbidden"><p class="ajuda">Marque só se você viu o erro no seu navegador. A ferramenta trata 403 como bloqueio de robô; a sua conferência é a prova de que o visitante também não entra.</p></div>
    <div class="campo"><label for="ig-ultima">Última publicação</label><input id="ig-ultima" name="ultimaPublicacao" type="date" value="${ig.ultimaPublicacao || ''}"></div>
    <div class="campo"><label for="ig-seg">Seguidores</label><input id="ig-seg" name="seguidores" inputmode="numeric" value="${ig.seguidores ?? ''}"><p class="ajuda">Menos de 1.000: a ferramenta descarta como perfil pequeno.</p></div>
    <div class="campo"><label for="ig-pub">Publicações</label><input id="ig-pub" name="publicacoes" inputmode="numeric" value="${ig.publicacoes ?? ''}"><p class="ajuda">Menos de 100 baixa a nota, sem descartar.</p></div>
    <div class="campo"><label for="ig-cta">A bio chama para agendar?</label><select id="ig-cta" name="bioTemAgendar"><option value="">Não conferido</option><option value="sim" ${ig.bioTemAgendar === 'sim' ? cru('selected') : ''}>Sim</option><option value="nao" ${ig.bioTemAgendar === 'nao' ? cru('selected') : ''}>Não</option></select></div>
    ${lead.cidade ? '' : html`<div class="campo"><label for="ig-cidade">Cidade (obrigatório)</label><input id="ig-cidade" name="cidade" type="text" required placeholder="ex.: Goiânia, GO"><p class="ajuda">Busca ampla: veja na bio, no endereço ou no site onde a clínica atende.</p></div>`}
    <div class="campo largo"><label for="ig-bio">Texto da bio (cole)</label><textarea id="ig-bio" name="bioTexto" rows="3" required>${ig.bioTexto || ''}</textarea></div>
    <div class="campo" style="align-self:end"><button class="botao pequeno primario" type="submit">Salvar conferência e medir</button></div>
  </form>`;
}

function painelProva(lead, analise, provas, config, ctx) {
  const capturas = provas.filter((p) => p.tipo === 'captura');
  const medicoes = provas.filter((p) => p.tipo !== 'captura');
  return html`<section class="cartao" aria-labelledby="t-prova"><h2 id="t-prova">Prova</h2>
  ${analise ? html`<p class="suave">Analisado em ${dataHora(analise.data, config.fuso)} · ${analise.url}</p>` : html`<p class="suave">Sem análise.</p>`}
  <form method="post" action="/lead/${lead.id}/reanalisar">${campoCsrf(ctx.sessao)}<button class="botao pequeno" type="submit">Medir de novo</button>
  <span class="ajuda">Reabre o site (cerca de 1 minuto). Antes de enviar, use isto: se o site mudou, as provas antigas deixam de valer e o rascunho é bloqueado.</span></form>
  ${capturas.length ? html`<div class="capturas">${capturas.map((c) => html`<figure><a href="/capturas/${lead.id}/${c.captura}"><img src="/capturas/${lead.id}/${c.captura}" alt="${c.rotulo}" loading="lazy"></a><figcaption>${c.rotulo} · ${dataHora(c.data, config.fuso)}</figcaption></figure>`)}</div>` : ''}
  <h3 class="secao">Achados: confira cada um na captura</h3>
  <p class="suave">A ferramenta prova que a frase bate com a medição; só você garante que a medição está certa. Olhe o recorte e marque.</p>
  ${medicoes.length ? html`<ul class="achados">${medicoes.map((p) => html`<li class="achado" id="${p.id}">
    ${p.captura ? html`<a href="/capturas/${lead.id}/${p.captura}"><img src="/capturas/${lead.id}/${p.captura}" alt="Recorte da captura: ${p.rotulo}" loading="lazy"></a>` : html`<span class="sem-recorte suave">sem recorte</span>`}
    <div><p><strong>${p.rotulo}</strong></p><p class="suave num">${resumoValor(p.valor)} · ${dataHora(p.data, config.fuso)}</p>
    ${p.tipo === 'sinal' ? '' : html`<form method="post" action="/prova/${p.id}/conferir" class="inline">${campoCsrf(ctx.sessao)}<input type="hidden" name="conferida" value="${p.conferida ? '0' : '1'}">
      ${p.conferida ? html`${selo('ok', 'Conferi na captura')} <button class="botao pequeno" type="submit">Desmarcar</button>` : html`<button class="botao pequeno" type="submit">Conferi na captura</button> ${selo('atencao', 'não conferido')}`}</form>`}</div></li>`)}</ul>` : html`<p class="suave">Nada medido.</p>`}
  ${lead.instagram ? secaoInstagram(lead, config, ctx) : ''}
  <h3 class="secao" id="anuncio">Anúncio (conferido à mão)</h3>
  <p class="suave">Quem anuncia e manda o clique para um destino fraco tem a dor mais forte. A ferramenta não consulta as bibliotecas sozinha: abra, veja o anúncio e para onde ele leva, e anote aqui com o link de onde viu.
  <a href="${linkBibliotecaMeta(lead)}" target="_blank" rel="noopener noreferrer">Biblioteca de Anúncios do Meta</a> ·
  <a href="${linkTransparenciaAds(lead.dominio, lead.pais)}" target="_blank" rel="noopener noreferrer">Transparência de Anúncios do Google</a></p>
  ${lead.anuncio ? html`<p>${selo(anuncioFraco(lead.anuncio) ? 'ok' : 'neutro', anuncioFraco(lead.anuncio) ? 'Dor muito alta: anúncio com destino fraco' : 'Anuncia, destino bom')} ${PLATAFORMAS_ANUNCIO[lead.anuncio.plataforma]}: ${DESTINOS_ANUNCIO[lead.anuncio.destino]?.texto} · <a href="${lead.anuncio.fonte}" target="_blank" rel="noopener noreferrer">onde vi</a> · ${dataHora(lead.anuncio.conferidoEm, config.fuso)}</p>
  ${lead.anuncio.origem === 'colado' ? html`<p class="suave">Colado por você: ${[lead.anuncio.pagina && `página "${lead.anuncio.pagina}"`, lead.anuncio.anuncioId && `anúncio ${lead.anuncio.anuncioId}`, lead.anuncio.ativoDesde && `ativo desde ${lead.anuncio.ativoDesde.split('-').reverse().join('/')}`, lead.anuncio.destinoUrl && `destino ${lead.anuncio.destinoUrl}`].filter(Boolean).join(' · ')}. A captura do anúncio fica na Biblioteca (link "onde vi"); a do destino está acima.</p>` : ''}` : ''}
  <form method="post" action="/lead/${lead.id}/anuncio" class="linha-form">${campoCsrf(ctx.sessao)}
    <div class="campo"><label for="anuncio-plataforma">Onde anuncia</label><select id="anuncio-plataforma" name="plataforma"><option value="">Não anuncia / não conferido</option>${Object.entries(PLATAFORMAS_ANUNCIO).map(([v, r]) => html`<option value="${v}" ${lead.anuncio?.plataforma === v ? cru('selected') : ''}>${r}</option>`)}</select></div>
    <div class="campo"><label for="anuncio-destino">Para onde o anúncio leva</label><select id="anuncio-destino" name="destino">${Object.entries(DESTINOS_ANUNCIO).map(([v, d]) => html`<option value="${v}" ${lead.anuncio?.destino === v ? cru('selected') : ''}>${d.texto[0].toUpperCase()}${d.texto.slice(1)}</option>`)}</select></div>
    <div class="campo"><label for="anuncio-fonte">Link de onde você viu o anúncio</label><input id="anuncio-fonte" name="fonte" type="url" inputmode="url" value="${lead.anuncio?.fonte || ''}" placeholder="https://www.facebook.com/ads/library/?id=…"></div>
    <div class="campo" style="align-self:end"><button class="botao pequeno" type="submit">Salvar e recalcular nota</button></div>
  </form></section>`;
}

/** Sequência do WhatsApp: o texto de cada mensagem (parágrafo = mensagem). */
function mensagensDe(rascunho) {
  const n = Math.max(0, ...rascunho.frases.map((f) => f.paragrafo ?? 0));
  return Array.from({ length: n + 1 }, (_, i) => montarCorpo(rascunho.frases.filter((f) => (f.paragrafo ?? 0) === i)).trim()).filter(Boolean);
}
const rotuloMensagem = (i) => `Mensagem ${i + 1} · ${i < APOS_RESPOSTA ? 'agora' : 'depois que a pessoa responder'}`;

/** Se quem responder for a recepção ou a equipe: as mensagens prontas, uma de cada vez. */
function cartaoRecepcao(rascunho, lead) {
  if (!rascunho?.recepcao?.length || lead.secretaria) return '';
  const msgs = mensagensDe({ frases: rascunho.recepcao });
  return html`<div class="cartao"><h3>Se quem responder for a recepção ou a equipe</h3>
    <p class="suave">Se a resposta tratar você como paciente ("como posso ajudar?", "me envie uma foto"), não mande o elogio: mande estas, uma de cada vez. Se a pessoa disser que vai repassar, agradeça curto e espere.</p>
    ${msgs.map((texto, i) => html`<div class="campo"><label for="rec-msg-${i}">Para a recepção · mensagem ${i + 1}</label><textarea id="rec-msg-${i}" readonly rows="3">${texto}</textarea> <button class="botao pequeno" type="button" data-copiar="rec-msg-${i}">Copiar</button></div>`)}</div>`;
}

/** Prévia da página do lead: imagens para mandar no WhatsApp (dia 2 da sequência ou quando pedirem um exemplo). */
function cartaoPrevia(lead, ctx, config) {
  if (lead.canal !== 'whatsapp' || lead.estado === 'descartado') return '';
  const p = lead.previa;
  const v = p ? encodeURIComponent(p.geradaEm) : '';
  const rotulos = { celular: 'Celular (primeira tela)', pc: 'Computador' };
  const id = lead.id;
  return html`<section class="cartao" id="previa" aria-labelledby="t-previa"><h2 id="t-previa">Prévia da página</h2>
    ${p ? html`<p class="suave">Gerada em ${dataHora(p.geradaEm, config.fuso)}${p.comFoto ? ' · com foto' : ' · sem foto (com as iniciais)'}. Mande só a imagem do celular: é a primeira tela.</p>
      <p>${Object.entries(rotulos).filter(([k]) => p.arquivos[k]).map(([k, rotulo]) => html`<a href="/capturas/${id}/${p.arquivos[k]}?v=${v}" target="_blank" rel="noopener">${rotulo}</a> `)}</p>
      <img src="/capturas/${id}/${p.arquivos.celular}?v=${v}" alt="Prévia da página no celular" style="max-width:220px;border-radius:12px;border:1px solid #ddd">`
      : html`<p class="suave">Monta a primeira tela da página, com a foto, o nome, a cidade e os procedimentos do lead, e tira as imagens do celular e do computador. Sem custo.</p>`}
    ${lead.cidade ? html`<form method="post" action="/lead/${id}/previa">${campoCsrf(ctx.sessao)}
      <div class="campo"><span class="suave">Foto ${p?.comFoto ? '(já tem; cole outra para trocar)' : '(recomendado: sem foto, a prévia fica só com as iniciais)'}</span>
        <p class="ajuda">Abra um post com o rosto dela bem iluminado (não a foto redonda do perfil, que é pequena), recorte só a foto com Win+Shift+S e cole aqui.</p>
        <div class="colar-print" tabindex="0" data-colar-print data-tipo="jpeg" role="group" aria-label="Área para colar a foto">
          <p>Clique aqui e cole a foto (Ctrl+V), ou <label class="botao pequeno">escolha o arquivo<input type="file" accept="image/*" data-arquivo-print class="sr"></label></p>
          <img data-previa-print alt="Foto colada" hidden style="max-width:160px">
        </div>
        <input type="hidden" name="foto" data-campo-print></div>
      <div class="campo"><label for="frase-${id}">Frase de destaque (opcional; sem "melhor", prêmio ou promessa)</label>
        <input id="frase-${id}" name="frase" type="text" maxlength="90" value="${lead.previaFrase || ''}" placeholder="${p?.frase || 'Realçando contornos, preservando sua essência'}"></div>
      <button class="botao pequeno primario" type="submit">${p ? 'Gerar de novo' : 'Gerar prévia'}</button></form>` : html`<p class="ajuda">Anote a cidade antes de gerar.</p>`}
  </section>`;
}

/** Mensagens com um "Copiar" cada (você manda uma de cada vez). */
function blocoMensagens(msgs, inicio, prefixo) {
  return msgs.map((texto, k) => {
    const i = inicio + k;
    return html`<div class="campo"><label for="${prefixo}-${i}">${rotuloMensagem(i)}</label><textarea id="${prefixo}-${i}" readonly rows="3">${texto}</textarea> <button class="botao pequeno" type="button" data-copiar="${prefixo}-${i}">Copiar mensagem ${i + 1}</button></div>`;
  });
}

function editorVisual(rascunho, qualidade, provas, privado, config) {
  const porId = new Map(provas.map((p) => [p.id, p]));
  const subs = substituicoes(privado, true);
  const paragrafos = [];
  rascunho.frases.forEach((f, i) => {
    const r = qualidade.frases[i];
    const cls = !r.ok ? 'sem-prova' : r.precisaProva ? 'com-prova' : '';
    let texto = f.texto;
    for (const [m, v] of Object.entries(subs)) texto = texto.split(m).join(v);
    const ligadas = (f.provaIds || []).map((id) => porId.get(id)).filter(Boolean);
    const dica = !r.ok
      ? html`<strong>Não sai assim:</strong> ${r.problemas.join('; ')}.`
      : ligadas.length
        ? html`${ligadas.map((p) => html`<span>${p.rotulo} (${dataHora(p.data, config.fuso)})${p.captura ? html`<img src="/capturas/${rascunho.leadId}/${p.captura}" alt="">` : ''}</span><br>`)}`
        : null;
    const corpo = dica
      ? html`<span class="frase ${cls}"><button type="button" class="gatilho" aria-describedby="dica-${i}">${texto}</button><span class="dica" role="tooltip" id="dica-${i}">${dica}</span></span>`
      : html`<span class="frase">${texto}</span>`;
    const p = f.paragrafo ?? 0;
    paragrafos[p] ??= { tipo: f.tipo, partes: [] };
    paragrafos[p].partes.push(corpo);
  });
  return html`<div class="email">
    ${rascunho.canal === 'whatsapp' ? html`<div class="assunto"><span class="suave">Mensagem de WhatsApp</span> (sem assunto)</div>` : html`<div class="assunto"><span class="suave">Assunto:</span> ${rascunho.assunto}</div>`}
    ${paragrafos.map((p, i) => (p ? html`${rascunho.sequencia ? html`<p class="suave">${rotuloMensagem(i)}</p>` : ''}<p>${p.partes.map((x, k) => html`${k ? (p.tipo === 'assinatura' || p.tipo === 'despedida' ? cru('<br>') : ' ') : ''}${x}`)}</p>` : ''))}
  </div>
  <p class="legenda"><span class="frase com-prova">sublinhado</span> = tem prova (passe o mouse ou foque) <span class="frase sem-prova">riscado</span> = sem prova, não sai</p>`;
}

function editorFormulario(rascunho, provas, ctx) {
  return html`<form method="post" action="/rascunho/${rascunho.id}/editar" class="cartao">${campoCsrf(ctx.sessao)}
  <h3>Editar rascunho</h3>
  <p class="suave">Apague o texto de uma frase para tirá-la. Frase de fato precisa marcar a prova. Suas trocas viram preferência depois de repetidas.</p>
  <div class="campo"><label for="assunto">Assunto</label><input id="assunto" name="assunto" type="text" value="${rascunho.assunto}"></div>
  ${rascunho.frases.map((f, i) => html`<fieldset><legend>Frase ${i + 1}</legend>
    <div class="linha-form"><div class="campo"><label for="tipo-${i}">Tipo</label><select id="tipo-${i}" name="tipo-${i}">${TIPOS_FRASE.map((t) => html`<option value="${t}" ${t === f.tipo ? cru('selected') : ''}>${ROTULO_TIPO[t]}</option>`)}</select></div>
    <div class="campo"><label for="par-${i}">Parágrafo</label><input id="par-${i}" name="paragrafo-${i}" type="number" min="0" max="9" value="${f.paragrafo ?? 0}"></div></div>
    <div class="campo"><label for="texto-${i}">Texto</label><textarea id="texto-${i}" name="texto-${i}">${f.texto}</textarea></div>
    ${provas.length && !['assinatura', 'despedida', 'recusa', 'saudacao'].includes(f.tipo) ? html`<div class="campo"><span class="suave">Provas:</span>${provas.map((p) => html`<label class="escolha"><input type="checkbox" name="prova-${i}" value="${p.id}" ${(f.provaIds || []).includes(p.id) ? cru('checked') : ''}> ${p.rotulo}</label>`)}</div>` : ''}
  </fieldset>`)}
  <input type="hidden" name="total" value="${rascunho.frases.length}">
  <button class="botao primario" type="submit">Salvar edição</button> <a class="botao" href="/lead/${rascunho.leadId}">Cancelar</a>
</form>`;
}

export function paginaLead(ctx, leadId, { editar = false, instrucao = null, erro = null } = {}) {
  const { ws } = ctx;
  const config = ws.config();
  const lead = ws.leads.obter(leadId);
  if (!lead) return null;
  const privado = ws.privado();
  const analise = lead.analiseId ? ws.analises.obter(lead.analiseId) : null;
  const provas = ws.provas.filtrar((p) => p.leadId === lead.id && !p.obsoleta);
  const rascunho = lead.rascunhoId ? ws.rascunhos.obter(lead.rascunhoId) : null;
  const rascunhoAtivo = rascunho && rascunho.estado !== 'descartado' ? rascunho : null;
  const filaItem = rascunhoAtivo ? ws.fila.filtrar((f) => f.rascunhoId === rascunhoAtivo.id).at(-1) : null;
  let lista = null;
  if (rascunhoAtivo && rascunhoAtivo.estado === 'pronto') lista = listaDeVerificacao(ws, rascunhoAtivo.id);
  const pedidoPendente = fs.existsSync(path.join(ws.pasta, 'pedidos', `${lead.id}.pedido.json`)) && !rascunhoAtivo;
  const respostaPronta = fs.existsSync(path.join(ws.pasta, 'pedidos', `${lead.id}.resposta.json`));
  const alvos = new Set([lead.id, ...ws.rascunhos.filtrar((r) => r.leadId === lead.id).map((r) => r.id), ...ws.fila.filtrar((f) => f.leadId === lead.id).map((f) => f.id)]);
  const historico = ws.registro.ler().filter((l) => alvos.has(l.alvo) || l.detalhe?.leadId === lead.id).reverse();

  // Onde o lead está e o que vem agora: uma trilha de etapas e uma frase com o próximo passo.
  const temElogio = provas.some((p) => p.codigo === 'elogio');
  const aprovado = Boolean(filaItem) || ['aprovado', 'enviado', 'respondeu', 'yes', 'recusou'].includes(lead.estado);
  const enviado = ['enviado', 'respondeu', 'yes', 'recusou'].includes(lead.estado);
  const etapas = [
    ...(lead.instagram ? [['Perfil conferido', Boolean(lead.instagram.conferidoEm) || lead.estado !== 'conferir']] : []),
    ...(lead.canal === 'whatsapp' ? [['Elogio', temElogio]] : []),
    ['Mensagem escrita', Boolean(rascunhoAtivo) || enviado],
    ['Aprovado', aprovado],
    ['Enviado', enviado],
  ];
  const proximo = (() => {
    if (lead.estado === 'descartado') return null;
    if (lead.estado === 'conferir') return html`Decida em <a href="#decisao">Este lead serve?</a>. Se quiser a nota completa, preencha a <a href="#instagram">seção Instagram</a>.`;
    if (lead.estado === 'analisando') return 'A ferramenta ainda está analisando. Atualize em um minuto.';
    if (enviado) return lead.estado === 'enviado' ? html`Enviado. Quando a pessoa responder, registre na <a href="#t-res">seção Resposta</a> e mande as mensagens 3 e 4.` : 'Conversa registrada.';
    if (filaItem?.estado === 'agendado') return html`Aprovado. Envie pela <a href="/fila-do-dia">Fila do dia</a>, em Enviar (ou na <a href="#enviar">seção abaixo</a>), a partir de ${formatarHora(Date.parse(filaItem.agendadoPara), filaItem.fusoDestino)}.`;
    if (!rascunhoAtivo) return lead.canal === 'whatsapp' && !temElogio
      ? html`Marque o elogio e clique em <a href="#t-escrever">Salvar elogio</a>. A ferramenta já escreve as mensagens.`
      : html`Clique em <a href="#t-escrever">Escrever com o modelo</a>.`;
    if (rascunhoAtivo.estado === 'pronto' && lista) return lista.liberado
      ? 'Tudo conferido. Leia as mensagens e clique em Aprovar, na barra do fim da tela. Aprovar não envia: o lead passa para a Fila do dia, em Enviar.'
      : `Antes de aprovar, falta: ${lista.itens.filter((i) => !i.ok).map((i) => i.rotulo).join(', ')}. Veja a lista de verificação abaixo.`;
    return null;
  })();
  const trilha = lead.estado === 'descartado' ? '' : html`<div class="cartao proximo-passo" role="status"><ol class="trilha">${etapas.map(([r, ok]) => html`<li class="${ok ? 'feito' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${r}<span class="sr">${ok ? ' (feito)' : ' (falta)'}</span></li>`)}</ol>${proximo ? html`<p><strong>Próximo passo:</strong> ${proximo}</p>` : ''}
    <p>${(() => { const n = diagnosticar(ws, lead).achados.length; return html`<a href="/lead/${lead.id}/diagnostico">Diagnóstico do especialista</a> <span class="suave">${n ? `(${n} ponto(s) de perda: o que a clínica perde, como resolver e o roteiro da conversa)` : '(pontos de perda, como resolver e o roteiro da conversa)'}</span>`; })()}</p></div>`;

  const secaoRascunho = (() => {
    if (lead.estado === 'descartado') return html`<div class="cartao"><h2>Rascunho</h2><p>${selo('bloqueado', 'Descartado')} ${lead.descarte?.motivo}</p></div>`;
    if (!rascunhoAtivo) {
      return html`<section class="cartao" aria-labelledby="t-escrever"><h2 id="t-escrever">Escrever o primeiro contato</h2>
      <p class="suave">${lead.canal === 'whatsapp' ? 'No WhatsApp: mensagens curtas, uma de cada vez. Elogio e pergunta agora; a dor e a solução só depois que a pessoa responder.' : 'Todo texto passa pelas camadas de qualidade: prova por frase, copywriting, humanizer, guia do idioma, exemplos de ouro e suas edições.'}</p>
      ${lead.canal === 'whatsapp' ? formElogio(ws, lead, ctx) : ''}
      ${lead.canal === 'whatsapp' ? formSecretaria(lead, ctx) : ''}
      ${instrucao ? html`<div class="alerta info"><p><strong>Cole isto no Claude Code</strong> (usa o limite do seu plano Claude):</p><pre class="texto" id="instrucao">${instrucao}</pre><p><button class="botao pequeno" type="button" data-copiar="instrucao">Copiar instrução</button></p></div>` : ''}
      <div class="grade">
        <form method="post" action="/lead/${lead.id}/rascunho">${campoCsrf(ctx.sessao)}<button class="botao primario" type="submit">Escrever com o modelo</button><p class="ajuda">Sem IA e sem gastar nada: frases prontas, só com as provas que existem.</p></form>
        <form method="post" action="/lead/${lead.id}/pedir-claude">${campoCsrf(ctx.sessao)}<button class="botao" type="submit">Pedir ao Claude Code</button><p class="ajuda">Opcional: usa o limite do seu plano Claude. Grava o brief e mostra a instrução para colar.</p></form>
        <form method="post" action="/lead/${lead.id}/importar-claude">${campoCsrf(ctx.sessao)}<button class="botao" type="submit" ${respostaPronta ? '' : cru('disabled')}>Importar resposta do Claude Code</button><p class="ajuda">${respostaPronta ? 'Resposta encontrada.' : pedidoPendente ? 'Esperando o arquivo de resposta.' : 'Só depois de pedir.'}</p></form>
        <form method="post" action="/lead/${lead.id}/api">${campoCsrf(ctx.sessao)}<button class="botao" type="submit" ${apiLigada(config) ? '' : cru('disabled')}>API do Claude</button><p class="ajuda">${apiLigada(config) ? 'Ligada.' : 'Desligada até você aprovar (custo por uso).'}</p></form>
      </div></section>`;
    }
    const q = lista?.qualidade;
    const corpoEditor = editar && rascunhoAtivo.estado === 'pronto' ? editorFormulario(rascunhoAtivo, provas, ctx) : q ? editorVisual(rascunhoAtivo, q, provas, privado, config) : Array.isArray(rascunhoAtivo.frases) ? html`<pre class="texto">${rascunhoAtivo.assunto}\n\n${montarCorpo(rascunhoAtivo.frases, substituicoes(privado, true))}</pre>` : html`<pre class="texto">${(rascunhoAtivo.mensagens || [rascunhoAtivo.texto || '']).join('\n\n')}</pre>`;
    return html`<section aria-labelledby="t-rasc"><div class="cabeca"><h2 id="t-rasc">Rascunho</h2><div>${seloNivel(rascunhoAtivo.nivel)} ${selo('neutro', `Variante ${rascunhoAtivo.variante}`)} ${selo('neutro', `Escritor: ${rascunhoAtivo.escritor}`)} ${selo('neutro', `${rascunhoAtivo.edicoes} edição(ões)`)}</div></div>
    ${rascunhoAtivo.sequencia && rascunhoAtivo.estado === 'pronto' ? formElogio(ws, lead, ctx) : ''}
    ${rascunhoAtivo.sequencia && rascunhoAtivo.estado === 'pronto' ? formSecretaria(lead, ctx) : ''}
    ${corpoEditor}
    ${q ? html`<div class="grade secao">
      <section class="cartao" aria-labelledby="t-check"><h3 id="t-check">Lista de verificação do envio</h3>
        <ul class="verificacao">${lista.itens.map((i) => html`<li><span class="${i.ok ? 'marca-ok' : 'marca-falta'}" aria-hidden="true">${i.ok ? '✓' : '✕'}</span><span><strong>${i.rotulo}</strong> <span class="sr">${i.ok ? 'ok' : 'pendente'}</span></span><span class="det">${i.detalhe}</span></li>`)}</ul>
        <p class="ajuda">Aprovar só acende com tudo ✓. O servidor confere de novo no clique.</p></section>
      <section class="cartao" aria-labelledby="t-cam"><h3 id="t-cam">Camadas de qualidade</h3>
        <ul class="camadas">${q.camadas.map((c) => html`<li>${c.ok ? selo('ok', c.nome) : selo('erro', c.nome)}${c.problemas.length ? html`<ul>${c.problemas.map((p) => html`<li>${p.severidade === 'bloqueio' ? 'Bloqueia' : 'Aviso'}${p.frase !== undefined ? ` (frase ${p.frase + 1})` : ''}: ${p.mensagem}</li>`)}</ul>` : ''}</li>`)}</ul></section>
    </div>` : ''}
    </section>`;
  })();

  const secaoEnvio = filaItem && filaItem.estado === 'agendado' ? (() => {
    if ((filaItem.canal || rascunhoAtivo.canal) === 'whatsapp') {
      // WhatsApp: só um link que você abre e envia à mão, do chip de prospecção. Nada sai sozinho.
      const seq = rascunhoAtivo.sequencia ? mensagensDe(rascunhoAtivo) : null;
      // Sequência: o link abre só com a 1ª mensagem; a 2ª você copia logo depois; 3 e 4 esperam a resposta.
      const texto = seq ? seq[0] : montarCorpo(rascunhoAtivo.frases);
      const numero = lead.whatsapp?.numero || '';
      const chip = privado.numeroProspeccao ? validarNumeroProspeccao(privado.numeroProspeccao) : null;
      const link = linkWaMe(numero, texto);
      return html`<section class="cartao secao" id="enviar" aria-labelledby="t-enviar"><h2 id="t-enviar">Enviar pelo WhatsApp (você envia)</h2>
      <div class="alerta grave" role="note"><strong>Use o WhatsApp Business do chip de prospecção${chip?.ok ? html` (final ${chip.numero.slice(-4)})` : ''}.</strong> Nunca o número principal. O link abre a conversa com o texto pronto; você confere e toca em enviar.</div>
      <p>Horário sugerido: <strong>${formatarHora(Date.parse(filaItem.agendadoPara), filaItem.fusoDestino)}</strong> (horário comercial de lá) · <span class="contagem" data-ate="${filaItem.agendadoPara}"></span></p>
      <div class="campo"><label for="env-numero">Para (WhatsApp público da empresa)</label><input id="env-numero" type="text" readonly value="${formatarBR(numero)}"> <button class="botao pequeno" type="button" data-copiar="env-numero">Copiar</button></div>
      ${seq
        ? html`<p><strong>Agora:</strong> envie a mensagem 1 (o link já abre com ela) e, um ou dois minutos depois, a 2. As mensagens 3 e 4 ficam guardadas para quando a pessoa responder.</p>
          ${blocoMensagens(seq.slice(0, APOS_RESPOSTA), 0, 'env-msg')}
          ${cartaoRecepcao(rascunhoAtivo, lead)}`
        : html`<div class="campo"><label for="env-corpo">Mensagem</label><textarea id="env-corpo" readonly rows="10">${texto}</textarea> <button class="botao pequeno" type="button" data-copiar="env-corpo">Copiar mensagem</button></div>`}
      <p><a class="botao primario" href="${link}" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a> <input id="env-link" type="text" readonly value="${link}" aria-label="Link wa.me para abrir no celular"> <button class="botao pequeno" type="button" data-copiar="env-link">Copiar link</button></p>
      <p class="ajuda">No computador, o link abre o WhatsApp que estiver conectado: confira que é o do chip. No celular, mande o link para você e abra no WhatsApp Business do chip.</p>
      <form method="post" action="/fila/${filaItem.id}/enviado" class="inline" data-confirmar="Confirma que você enviou esta mensagem pelo WhatsApp do chip de prospecção?">${campoCsrf(ctx.sessao)}<button class="botao primario" type="submit">Já enviei</button></form>
      <form method="post" action="/fila/${filaItem.id}/cancelar" class="inline">${campoCsrf(ctx.sessao)}<button class="botao perigo" type="submit">Cancelar</button></form>
    </section>`;
    }
    const subs = substituicoes(privado, false);
    const corpoFinal = montarCorpo(rascunhoAtivo.frases, subs);
    // Um destinatário só: o do domínio do site, senão o que lembra o nome do site, senão o primeiro.
    const emails = lead.emails || [];
    const base = (lead.dominio || '').split('.')[0];
    const para = emails.find((e) => e.endsWith(`@${lead.dominio}`)) || emails.find((e) => base && e.split('@')[0].includes(base)) || emails[0] || '';
    const outros = emails.filter((e) => e !== para);
    const mailto = `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(rascunhoAtivo.assunto)}&body=${encodeURIComponent(corpoFinal)}`;
    return html`<section class="cartao secao" id="enviar" aria-labelledby="t-enviar"><h2 id="t-enviar">Enviar pelo Gmail (você envia)</h2>
      <p>Melhor horário: <strong>${formatarHora(Date.parse(filaItem.agendadoPara), filaItem.fusoDestino)}</strong> na hora de lá (${filaItem.fusoDestino}) = ${formatarHora(Date.parse(filaItem.agendadoPara), config.fuso)} aqui · <span class="contagem" data-ate="${filaItem.agendadoPara}"></span></p>
      <p class="suave">Antes de enviar, reabra o site e confira se a observação ainda vale. Envie do Gmail comercial, sem tradução automática.</p>
      <div class="campo"><label for="env-para">Para</label><input id="env-para" type="text" readonly value="${para}"> <button class="botao pequeno" type="button" data-copiar="env-para">Copiar</button>${outros.length ? html`<p class="ajuda">Outro(s) e-mail(s) público(s), não usar junto: ${outros.join(', ')}</p>` : ''}</div>
      <div class="campo"><label for="env-assunto">Assunto</label><input id="env-assunto" type="text" readonly value="${rascunhoAtivo.assunto}"> <button class="botao pequeno" type="button" data-copiar="env-assunto">Copiar</button></div>
      <div class="campo"><label for="env-corpo">Texto</label><textarea id="env-corpo" readonly rows="14">${corpoFinal}</textarea> <button class="botao pequeno" type="button" data-copiar="env-corpo">Copiar texto</button> <a class="botao pequeno" href="${mailto}">Abrir no app de e-mail</a></div>
      <form method="post" action="/fila/${filaItem.id}/enviado" class="inline" data-confirmar="Confirma que você enviou este e-mail pelo Gmail?">${campoCsrf(ctx.sessao)}<button class="botao primario" type="submit">Já enviei</button></form>
      <form method="post" action="/fila/${filaItem.id}/cancelar" class="inline">${campoCsrf(ctx.sessao)}<button class="botao perigo" type="submit">Cancelar</button></form>
    </section>`;
  })() : '';

  // Sequência do WhatsApp: a dor e a solução, para mandar quando a pessoa responder.
  const continuacao = rascunho?.sequencia && ['enviado', 'respondeu', 'yes'].includes(lead.estado) ? mensagensDe(rascunho).slice(APOS_RESPOSTA) : [];
  const secaoResultado = ['enviado', 'respondeu', 'yes', 'recusou'].includes(lead.estado) ? html`<section class="cartao secao" aria-labelledby="t-res"><h2 id="t-res">Resposta</h2>
    ${cartaoConversa(lead, ctx)}${cartaoToque(lead, ctx)}${lead.estado === 'enviado' && !lead.resultado ? cartaoRecepcao(rascunho, lead) : ''}
    ${continuacao.length ? html`<div class="cartao"><h3>Quando a pessoa responder</h3><p class="suave">Responda primeiro ao que ela disse, com suas palavras. Depois, se couber, mande estas duas, uma de cada vez. Se ela disser "não", registre abaixo e pare.</p>${blocoMensagens(continuacao, APOS_RESPOSTA, 'cont-msg')}</div>` : ''}
    ${lead.resultado ? html`<p>${selo(lead.resultado.tipo === 'yes' ? 'ok' : lead.resultado.tipo === 'outra' ? 'atencao' : 'bloqueado', RESULTADOS[lead.resultado.tipo])} em ${dataHora(lead.resultado.data, config.fuso)}${lead.resultado.nota ? ` · ${lead.resultado.nota}` : ''}</p>` : html`<p class="suave">Enviado em ${dataHora(lead.enviadoEm, config.fuso)}. Sem resposta em uma semana: no máximo um lembrete curto.</p>`}
    ${lead.estado === 'recusou' ? html`<p class="suave">Na lista de recusa para sempre.</p>` : html`<form method="post" action="/lead/${lead.id}/resultado">${campoCsrf(ctx.sessao)}
      <fieldset><legend>Registrar o que aconteceu</legend>${Object.entries(RESULTADOS).map(([k, r]) => html`<label class="escolha"><input type="radio" name="tipo" value="${k}" required> ${r}</label>`)}</fieldset>
      <div class="campo"><label for="nota-res">Observação (opcional)</label><input id="nota-res" name="nota" type="text"></div>
      <button class="botao" type="submit">Registrar</button><p class="ajuda">"no" e spam entram na lista de recusa na hora e não saem mais. Devoluções e spam podem pausar tudo.</p></form>`}
  </section>` : '';

  const corpo = html`
<div class="cabeca"><div><p class="suave"><a href="/buscar">Buscar</a> / lead</p><h1>${lead.empresa}</h1>
<p>${seloLead(lead)} <span class="num">Nota ${lead.nota ?? '–'}</span> · ${lead.cidade || 'cidade a conferir'}${lead.regiao ? `, ${lead.regiao}` : ''} · ${lead.pais} · ${lead.idioma} · <a href="${lead.site}" target="_blank" rel="noopener noreferrer">${lead.dominio}</a></p>
<p class="suave">Canal: ${lead.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'} · contato público: ${lead.canal === 'whatsapp' ? (lead.whatsapp ? `WhatsApp ${formatarBR(lead.whatsapp.numero)} (${lead.whatsapp.origem === 'link' ? 'link' : 'texto'} no ${lead.whatsapp.onde})` : 'nenhum WhatsApp') : ((lead.emails || []).join(', ') || 'nenhum')} · fonte: ${lead.fonte}</p></div><div>${cartaoDecisao(lead, ctx) ? '' : formDescartar(lead, ctx)}</div></div>
${cartaoDecisao(lead, ctx)}
${trilha}
<form method="post" action="/lead/${lead.id}/nome" class="cartao linha-form">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="nome-empresa">Nome da empresa</label><input id="nome-empresa" name="empresa" type="text" value="${lead.empresa}">
  <p class="ajuda">Fonte: ${lead.empresaFonte || 'não registrada'}${lead.empresaConferida ? ' · conferido por você' : ` · confiança ${lead.empresaConfianca || '—'}. Confira no logo ou no rodapé do site.`}</p></div>
  <div class="campo" style="align-self:end">${lead.empresaConferida ? selo('ok', 'Nome conferido') : ''} <button class="botao pequeno" type="submit">${lead.empresaConferida ? 'Salvar nome' : 'Confirmar nome'}</button></div>
</form>
${!lead.cidade || lead.cidadeConferida ? html`<form method="post" action="/lead/${lead.id}/cidade" class="cartao linha-form">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="cidade-lead">Cidade</label><input id="cidade-lead" name="cidade" type="text" required value="${lead.cidade ? `${lead.cidade}${lead.regiao ? `, ${lead.regiao}` : ''}` : ''}" placeholder="ex.: Goiânia, GO">
  <p class="ajuda">${lead.cidade ? 'Conferida por você.' : 'Veio de uma busca ampla: a mensagem cita a cidade, então ela só é escrita depois que você anotar onde a clínica atende (bio, endereço ou site).'}</p></div>
  <div class="campo" style="align-self:end">${lead.cidade ? '' : selo('atencao', 'cidade a conferir')} <button class="botao pequeno" type="submit">Salvar cidade</button></div>
</form>` : ''}
${erro ? html`<div class="alerta grave" role="alert">${erro}</div>` : ''}
${lead.estado !== 'descartado' ? html`<form method="post" action="/lead/${lead.id}/google" class="cartao linha-form">${campoCsrf(ctx.sessao)}
  <div class="campo"><label for="google-total">Avaliações no Google</label><input id="google-total" name="avaliacoes" type="text" inputmode="numeric" value="${lead.google?.avaliacoes ?? ''}" placeholder="ex.: 87">
  <p class="ajuda">Pesquise o nome da clínica no Google e veja o mapa. Muitas avaliações (30 ou mais) e nenhum site é dor alta: tem gente procurando e nenhuma página para receber.</p></div>
  <div class="campo"><label for="google-nota">Nota</label><input id="google-nota" name="nota" type="text" inputmode="decimal" value="${lead.google?.nota ?? ''}" placeholder="ex.: 4,9" style="max-width:6em"></div>
  <div class="campo" style="align-self:end"><button class="botao pequeno" type="submit">Salvar</button></div>
</form>` : ''}
${lead.motivos?.length ? html`<details class="cartao"><summary><strong>Por que a nota ${lead.nota}</strong></summary><p class="suave">Dor forte primeiro. Só dor muito alta ou alta qualifica um lead; detalhes apoiam a mensagem, nunca qualificam sozinhos.</p><ul>${lead.motivos.map((m) => html`<li><span class="num">${m.pontos >= 0 ? '+' : ''}${m.pontos}</span> ${m.nivel ? html`<strong>${ROTULO_NIVEL[m.nivel] || m.nivel}:</strong> ` : ''}${m.motivo}</li>`)}</ul></details>` : ''}
<div class="duas secao">
  <div>${secaoRascunho}${secaoEnvio}${secaoResultado}${cartaoRoteiro(lead, ctx, config)}${cartaoCopiloto(lead, ctx)}</div>
  <div>${cartaoPrevia(lead, ctx, config)}${painelProva(lead, analise, provas, config, ctx)}
  <section class="cartao" aria-labelledby="t-hist"><h2 id="t-hist">Histórico</h2>${historico.length ? html`<ul>${historico.map((h) => html`<li><span class="num">${dataHora(h.data, config.fuso)}</span> · ${h.acao} <span class="suave">(${h.regra || '—'}, ${h.ator})</span></li>`)}</ul>` : html`<p class="suave">Vazio.</p>`}</section></div>
</div>`;

  let barra = null;
  if (rascunhoAtivo && rascunhoAtivo.estado === 'pronto' && !editar) {
    const quando = lista.agendamento;
    const explica = lista.liberado
      ? (lista.ensaio ? 'Ensaio: aprovar só registra o que faria. Nada é agendado.' : `Aprovar não envia: libera o texto e agenda um lembrete para ${formatarHora(quando.quando, quando.fuso)} (manhã de lá). Você envia pelo Gmail.`)
      : `Aprovar fica apagado até tudo ✓. Falta: ${lista.itens.filter((i) => !i.ok).map((i) => i.rotulo).join(', ')}.`;
    barra = html`<div class="barra-acao" role="region" aria-label="Ações do rascunho"><div class="dentro">
      <form method="post" action="/rascunho/${rascunhoAtivo.id}/aprovar" class="inline">${campoCsrf(ctx.sessao)}<button class="botao primario" type="submit" data-atalho="a" ${lista.liberado ? '' : cru('disabled')}>Aprovar <kbd>A</kbd></button></form>
      <a class="botao" href="/lead/${lead.id}?editar=1" data-atalho="e">Editar <kbd>E</kbd></a>
      <form method="post" action="/lead/${lead.id}/descartar" class="inline" data-confirmar="Descartar este lead? Ele não aparece mais nas buscas.">${campoCsrf(ctx.sessao)}<button class="botao perigo" type="submit" data-atalho="d">Descartar <kbd>D</kbd></button></form>
      <p class="explica">${explica}</p></div></div>`;
  }
  return pagina({ ...ctx, titulo: lead.empresa, atual: 'buscar', corpo, barra });
}
