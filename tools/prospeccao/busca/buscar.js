import path from 'node:path';
import { buscarDuckDuckGo, buscarExpertise, urlsExpertise, lerUrlsColadas, chaveDoEndereco, dominioDe, DIRETORIOS, consultasDe, pareceLista, buscarDiretorio } from './fontes.js';
import { marcaFranquia } from './franquias.js';
import { pontuar, anuncioFraco, filtroDePerfil } from './pontuacao.js';
import { escolherNome, limparNome } from './nome.js';
import { whatsappPublico } from '../analise/achados.js';
import { formatarBR, normalizarBR } from '../regras/whatsapp.js';
import { analisarSite, abrirNavegador, analiseSemVisita, analiseForaDoAr, plataformaSemSite, META_SEM_VISITA } from '../analise/analisar.js';
import { salvarAnuncio, recalcularNota } from './anuncio.js';
import { lerColagemAnuncios, candidatosDeAnuncios, destinoPeloLink, destinoPelaAnalise } from './anunciantes.js';
import { buscarPerfisInstagram, buscarPerfilPorNome, nomeGenerico, soPrenome, usuarioInstagram, chaveInstagram, lerNumeroAbreviado, raizDaMarca } from './instagram.js';
import { MAPS_PENDENTE } from './maps.js';
import { anotarCidade } from '../escrita/rascunhos.js';
import { seguirLinkDaBio, ehEncurtador, ehPaginaDeLinks } from './seguir-link.js';

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
import { Supressao } from '../regras/supressao.js';
import { idiomaPadrao } from '../regras/paises.js';

/** Nome provisório até a análise ler og:site_name, schema.org e o logo. */
function nomeEmpresa(titulo, dominio) {
  const t = limparNome((titulo || '').split(/\s[|\-–—:]\s|\s·\s/).pop());
  return t && t.length <= 70 ? t : dominio;
}

/** Converte a análise em provas guardadas (uma por achado, captura e sinal). */
export function salvarProvas(ws, lead, analise) {
  const base = { leadId: lead.id, url: analise.url, data: analise.data };
  const telaCel = analise.capturas.find((c) => c.tela === 'celular' && c.tipo === 'primeira-tela')?.arquivo || null;
  const provas = [];
  const add = (p) => provas.push(ws.provas.inserir({ ...base, ...p }));
  for (const c of analise.capturas) {
    add({ codigo: `captura-${c.tela}`, tipo: 'captura', rotulo: c.tela === 'celular' ? `Captura no celular (375x812), ${c.tipo}` : `Captura no PC (1366x768), ${c.tipo}`, valor: { viewport: c.tela === 'celular' ? '375x812' : '1366x768', tipo: c.tipo }, captura: c.arquivo });
  }
  // Cada achado leva o recorte que o mostra; começa "não conferido" até o usuário olhar a captura.
  for (const a of analise.achados) add({ codigo: a.codigo, tipo: 'medicao', rotulo: a.rotulo, valor: a.valor, captura: a.captura || telaCel, conferida: false });
  const s = analise.sinais || {};
  if (s.anosTrecho) add({ codigo: 'anos-no-mercado', tipo: 'texto-site', rotulo: `Texto do site: "${s.anosTrecho}"`, valor: { trecho: s.anosTrecho, ano: s.anoFundacao, anos: s.anosNoMercado }, captura: telaCel, conferida: false });
  // Avaliações: só com a fonte. Número só nos dados estruturados (invisível ao visitante) não vira argumento.
  if (s.avaliacoes?.total && s.avaliacoes.visivel) {
    add({ codigo: 'avaliacoes', tipo: 'avaliacao', rotulo: `Avaliações: nota ${s.avaliacoes.nota}, ${s.avaliacoes.total} avaliações (texto visível na página inicial: "${s.avaliacoes.trecho}")`, valor: { nota: s.avaliacoes.nota, total: s.avaliacoes.total, fonte: 'texto visível + JSON-LD', trecho: s.avaliacoes.trecho }, conferida: false });
  } else if (s.avaliacoes?.total) {
    add({ codigo: 'avaliacoes-nao-visiveis', tipo: 'sinal', rotulo: `Dados estruturados (JSON-LD, ${s.avaliacoes.item || 'sem item'}) declaram nota ${s.avaliacoes.nota} e ${s.avaliacoes.total} avaliações, mas o número não aparece na página. Não citar.`, valor: { nota: s.avaliacoes.nota, total: s.avaliacoes.total, fonte: 'JSON-LD aggregateRating', visivel: false } });
  }
  // WhatsApp público: o número e o lugar exato onde aparece (exigência da regra do Brasil).
  const w = whatsappPublico(analise.medicoes.celular || {});
  if (w) {
    // Número vindo do anúncio ou da bio do Instagram traz o próprio texto de origem.
    const onde = w.ondeTexto || `${w.origem === 'link' ? 'link do WhatsApp' : 'número escrito ao lado de "WhatsApp"'} no ${w.onde}`;
    add({ codigo: 'whatsapp-publico', tipo: 'contato', rotulo: `WhatsApp público ${formatarBR(w.numero)}: ${onde}${w.pagina ? ` (${w.pagina})` : ''}`, valor: { ...w, ondeTexto: onde }, captura: analise.recortes?.whatsapp || telaCel, conferida: false });
  }
  if (s.contratando) add({ codigo: 'contratando', tipo: 'sinal', rotulo: `Texto do site: "${s.contratando}"`, valor: { trecho: s.contratando } });
  return provas;
}

export const plataformaMeta = (url) => META_SEM_VISITA.includes(plataformaSemSite(url || '')?.id);

/** Número do WhatsApp num link wa.me / api.whatsapp.com (normalizado), ou null. */
export function numeroDoLink(url = '') {
  const m = /wa\.me\/(\d{10,13})|[?&]phone=(\d{10,13})/.exec(url);
  if (!m) return null;
  const r = normalizarBR(m[1] || m[2]);
  return r.ok ? r.numero : null;
}

/**
 * Lead que já existe para o mesmo negócio: mesmo domínio, mesmo WhatsApp ou mesmo perfil do Instagram.
 * Lead unido a outro (unidoA) não conta.
 */
export function acharExistente(ws, { dominio = null, url = '', usuario = null, numero = null }, excetoId = null) {
  const num = numero || numeroDoLink(url);
  const user = usuario || usuarioInstagram(url);
  return ws.leads.todos().find((l) => l.id !== excetoId && !l.unidoA && (
    (dominio && l.dominio === dominio)
    || (num && (l.whatsapp?.numero === num || l.dominio === `wa.me/${num}`))
    || (user && (l.instagram?.usuario === user || l.dominio === chaveInstagram(user)))
  )) || null;
}

/** Anúncio colado vira anúncio do lead (prova "anuncio-ativo" com o id, a página e o "ativo desde"). */
export function anexarAnuncio(ws, leadId, item, analise = null) {
  const destino = destinoPeloLink(item) || (analise ? destinoPelaAnalise(analise) : 'pagina-boa');
  return salvarAnuncio(ws, leadId, {
    plataforma: item.plataforma, destino, fonte: item.link,
    extras: { anuncioId: item.anuncioId || null, paginaId: item.paginaId || null, pagina: item.pagina || null, ativoDesde: item.ativoDesde || null, destinoUrl: item.destinoUrl || null, origem: 'colado' },
  });
}

/**
 * Grava uma análise no lead: provas, nota (com anúncio e Instagram), nome e estado.
 * Mesmo WhatsApp de outro lead: este é unido ao outro (não vira contato duplicado).
 * @returns {{veredito:object, unidoA:string|null}}
 */
export function gravarAnalise(ws, leadId, analise, { titulo = '', nomeDiretorio = null } = {}) {
  const lead = ws.leads.obter(leadId);
  const registroAnalise = ws.analises.inserir({ leadId, ...analise });
  const emails = analise.medicoes.celular?.emails || [];
  salvarProvas(ws, lead, analise);
  const sinais = { ...analise.sinais, anunciaGoogle: lead.sinais?.anunciaGoogle || 'nao-conferido' };
  const { nota, motivos } = pontuar({ achados: analise.achados, sinais: { ...sinais, instagram: lead.instagram, secretaria: lead.secretaria, google: lead.google }, emails, dominio: lead.dominio, nicho: lead.nicho, anuncio: lead.anuncio });
  // Sem site visitado (perfil do Instagram, wa.me): o nome vem do perfil. Nome já confirmado pelo Gabriel não muda.
  const semSite = !analise.medicoes.celular?.titulo;
  const nome = lead.empresaConferida
    ? { nome: lead.empresa, fonte: lead.empresaFonte, confianca: lead.empresaConfianca }
    : escolherNome({ ...(analise.medicoes.celular?.nomes || {}), nomePerfil: semSite ? lead.instagram?.nomePerfil : null, titulo: analise.medicoes.celular?.titulo || titulo, nomeDiretorio, dominio: lead.dominio, cidade: lead.cidade, regiao: lead.regiao });
  const whatsapp = whatsappPublico(analise.medicoes.celular || {});
  const outro = whatsapp ? acharExistente(ws, { numero: whatsapp.numero }, leadId) : null;
  const abordar = analise.veredito.abordar;
  ws.leads.atualizar(leadId, {
    empresa: nome.nome, empresaFonte: nome.fonte, empresaConfianca: nome.confianca, empresaConferida: Boolean(lead.empresaConferida),
    emails, whatsapp, analiseId: registroAnalise.id, nota, motivos, sinais,
    ...(outro
      ? { estado: 'descartado', unidoA: outro.id, descarte: { motivo: `mesmo WhatsApp do lead ${outro.empresa} (${outro.dominio}): unido a ele` } }
      : { estado: abordar ? 'analisado' : 'descartado', descarte: abordar ? null : { motivo: analise.veredito.motivo } }),
  });
  if (outro) ws.registro.anotar({ acao: 'lead-unido', regra: 'sem-duplicar-contato', ator: 'sistema', alvo: leadId, detalhe: { com: outro.id, por: 'whatsapp' } });
  return { veredito: analise.veredito, unidoA: outro?.id || null };
}

/**
 * Busca ampla: "Brasil" (ou vazio) no campo Cidade, para anúncios da Biblioteca do país todo.
 * Cada lead nasce sem cidade, a conferir à mão: a mensagem cita a cidade e não pode sair errada.
 */
export const CIDADE_AMPLA = /^\s*(brasil|todo o brasil|brasil todo|a conferir|-)?\s*$/i;
const cidadeDoPedido = (pedido) => (CIDADE_AMPLA.test(pedido.cidade || '') ? { cidade: null, regiao: '' } : { cidade: pedido.cidade, regiao: (pedido.regiao || '').toUpperCase() });

/** Perfil do Instagram achado no buscador: lead "conferir" (ninguém abre o perfil por automação). */
export function criarLeadInstagram(ws, c, pedido) {
  const { nota, motivos } = pontuar({ achados: [], sinais: { instagram: c.instagram }, nicho: pedido.nicho });
  const nome = escolherNome({ nomePerfil: c.titulo, titulo: c.titulo, dominio: c.dominio, cidade: pedido.cidade, regiao: pedido.regiao });
  // Só o número de seguidores do buscador decide aqui: o trecho da bio é parcial demais para julgar o ticket.
  // Quem anuncia não cai neste filtro: o anúncio pago já mostra que investe.
  const pequeno = c.anuncio ? null : filtroDePerfil({ seguidores: c.instagram?.seguidores, fonteNumeros: c.instagram?.fonteNumeros });
  const lead = ws.leads.inserir({
    empresa: nome.nome, empresaFonte: nome.fonte, empresaConfianca: nome.confianca, empresaConferida: false,
    site: c.url, dominio: c.dominio, ...cidadeDoPedido(pedido), pais: pedido.pais, idioma: pedido.idioma, nicho: pedido.nicho,
    fonte: c.fonte, emails: [], canal: pedido.canal, instagram: { ...c.instagram, nomePerfil: c.titulo }, nota, motivos, sinais: { anunciaGoogle: 'nao-conferido' },
    ...(pequeno ? { estado: 'descartado', descarte: { motivo: pequeno.motivo, filtro: pequeno.codigo } } : { estado: 'conferir' }),
  });
  if (pequeno) ws.registro.anotar({ acao: 'descartado', regra: 'filtro-de-perfil', ator: 'sistema', alvo: lead.id, detalhe: { motivo: pequeno.motivo } });
  const t = c.instagram;
  ws.provas.inserir({
    leadId: lead.id, codigo: 'instagram-busca', tipo: 'texto-busca', url: c.url, data: t.consultadoEm,
    rotulo: `Resultado do buscador para "site:instagram.com ${pedido.nicho} ${pedido.cidade}": ${t.trechoBusca ? `"${t.trechoBusca}"` : '(sem trecho)'}`,
    valor: t, conferida: false,
  });
  return lead;
}

const TEL_NA_BIO = /(?:whats|wpp|zap)[^\d+]{0,20}((?:\+?55\s*)?\(?\d{2}\)?\s*9?\s?\d{4}[-.\s]?\d{4})/i;
// api.whatsapp.com/message/XXXX ou wa.me/message/XXXX: link curto do WhatsApp Business, sem o número à vista.
export const LINK_CURTO_WHATS = /(?:api\.whatsapp\.com|wa\.me)\/message\//i;

/**
 * Conferência à mão do perfil do Instagram (o Gabriel abre o perfil no navegador dele e anota).
 * Cada dado vira prova conferida. Link na bio com site próprio: mede o site (ou une ao lead que já tem esse site).
 * Sem site (nenhum link, wa.me, Linktree…): "sem site próprio", com o WhatsApp da bio quando houver.
 */
export async function conferirInstagram(ws, leadId, dados, { navegador = null, analisar = analisarSite, seguir = seguirLinkDaBio, aprovado = false } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead?.instagram) throw new Error('Este lead não veio do Instagram.');
  const bioTexto = (dados.bioTexto || '').trim();
  if (!bioTexto) throw new Error('Cole o texto da bio: é a prova da conferência.');
  let linkBio = (dados.linkBio || '').trim() || null;
  if (linkBio && !/^https?:\/\//i.test(linkBio)) linkBio = `https://${linkBio}`;
  if (linkBio && !dominioDe(linkBio)) throw new Error('Link da bio inválido.');
  const ultimaPublicacao = (dados.ultimaPublicacao || '').trim() || null;
  if (ultimaPublicacao && !/^\d{4}-\d{2}-\d{2}$/.test(ultimaPublicacao)) throw new Error('Data da última publicação inválida.');
  const seguidores = dados.seguidores === undefined || dados.seguidores === '' ? null : lerNumeroAbreviado(String(dados.seguidores));
  const publicacoes = dados.publicacoes === undefined || dados.publicacoes === '' ? null : lerNumeroAbreviado(String(dados.publicacoes));
  // Número que o Gabriel viu ao tocar no link (o link curto do WhatsApp Business esconde o número).
  const whatsappDigitado = (dados.whatsappNumero || '').replace(/\D/g, '') || null;
  if (whatsappDigitado && !normalizarBR(whatsappDigitado).ok) throw new Error('Número do WhatsApp inválido: use DDD + número de celular, com o 9.');
  // Obrigatório: seguir o link até o site final (encurtador → destino; página de links → site próprio).
  // Sem conseguir abrir, a conferência não termina: o Gabriel abre o link e diz o site (ou "nenhum").
  const siteDigitado = (dados.siteFinal || '').trim();
  let seguido = null;
  if (siteDigitado) {
    const nenhum = /^(nenhum|n[aã]o tem|-)$/i.test(siteDigitado);
    const url = nenhum ? null : /^https?:\/\//i.test(siteDigitado) ? siteDigitado : `https://${siteDigitado}`;
    if (url && !dominioDe(url)) throw new Error('Site do link inválido.');
    seguido = { cadeia: linkBio ? [linkBio] : [], final: url || linkBio, tipo: url ? 'site' : 'pagina-de-links', siteProprio: url, digitado: true };
  } else if (linkBio && (ehEncurtador(linkBio) || ehPaginaDeLinks(linkBio))) {
    try {
      seguido = await seguir(linkBio);
    } catch (e) {
      throw new Error(`Não consegui seguir o link da bio (${e.message}). Abra ${linkBio} no navegador, veja aonde ele leva e escreva no campo "Site do link" o endereço do site próprio, ou "nenhum" se não houver site.`);
    }
  }
  // Destino que decide a análise: o site próprio achado, o fim da cadeia (wa.me, página de links) ou o próprio link.
  const destino = seguido ? (seguido.siteProprio || seguido.final) : linkBio;
  // Bio com vários links ("pink.med/… e mais 1"): o WhatsApp sozinho não prova que não há site (caso Dra. Marcela).
  if (/\be mais \d+\b|\band \d+ more\b/i.test(bioTexto) && (!destino || plataformaMeta(destino)) && !siteDigitado && !aprovado) {
    throw new Error('A bio tem mais de um link ("e mais 1"). Toque nos links no perfil e cole em "Link na bio" o que não é WhatsApp (site, Linktree, pink.med…), ou escreva em "Site do link" o site próprio, ou "nenhum".');
  }
  if (destino && LINK_CURTO_WHATS.test(destino) && !whatsappDigitado && !TEL_NA_BIO.test(bioTexto)) {
    throw new Error('O link da bio é um link curto do WhatsApp Business (…/message/…), que esconde o número. Toque nele no celular: o WhatsApp abre a conversa e mostra o número. Digite esse número no campo "WhatsApp do link" e salve de novo.');
  }
  // Lead de busca ampla nasce sem cidade: a conferência do perfil é onde ela aparece (bio, endereço, site).
  const cidadeDigitada = (dados.cidade || '').trim();
  if (!lead.cidade && !cidadeDigitada) throw new Error('Este lead veio de uma busca ampla e está sem cidade. Escreva em "Cidade" onde a clínica atende (está na bio, no endereço ou no site), por exemplo "Goiânia, GO". A mensagem cita a cidade.');
  if (cidadeDigitada) anotarCidade(ws, leadId, cidadeDigitada);
  const agora = ws.relogio();
  const ig = {
    ...lead.instagram,
    seguidores: seguidores ?? lead.instagram.seguidores,
    fonteNumeros: seguidores != null ? 'conferido à mão no perfil' : lead.instagram.fonteNumeros,
    publicacoes: publicacoes ?? lead.instagram.publicacoes ?? null,
    linkBio, ultimaPublicacao, parado: Boolean(ultimaPublicacao && agora - Date.parse(ultimaPublicacao) > 180 * 86400000),
    bioTexto: bioTexto.slice(0, 500), bioTemAgendar: dados.bioTemAgendar === 'sim' ? 'sim' : dados.bioTemAgendar === 'nao' ? 'nao' : null,
    whatsappDigitado,
    linkSeguido: seguido ? { cadeia: seguido.cadeia, final: seguido.final, tipo: seguido.tipo, siteProprio: seguido.siteProprio, digitado: Boolean(seguido.digitado) } : null,
    conferidoEm: new Date(agora).toISOString(),
  };
  const caminho = seguido
    ? `; seguido até ${seguido.siteProprio ? `o site ${seguido.siteProprio}` : seguido.tipo === 'meta' ? seguido.final : `${seguido.final}, sem site próprio`}${seguido.digitado ? ' (conferido à mão)' : ''}`
    : '';
  const zapDigitado = whatsappDigitado ? { bruto: whatsappDigitado, onde: 'bio do Instagram', ondeTexto: 'link do WhatsApp na bio', fonteNumero: 'instagram', href: linkBio || lead.site } : null;
  for (const p of ws.provas.filtrar((x) => x.leadId === leadId && x.codigo === 'instagram-perfil' && !x.obsoleta)) ws.provas.atualizar(p.id, { obsoleta: true });
  ws.provas.inserir({
    leadId, codigo: 'instagram-perfil', tipo: 'conferencia', url: lead.site, data: ig.conferidoEm, conferida: true, valor: ig,
    rotulo: `Perfil @${ig.usuario} conferido à mão: bio "${ig.bioTexto}"; link na bio: ${linkBio || 'nenhum'}${caminho}${ultimaPublicacao ? `; última publicação em ${ultimaPublicacao}` : ''}${ig.seguidores != null ? `; ${ig.seguidores} seguidores` : ''}${ig.publicacoes != null ? `; ${ig.publicacoes} publicações` : ''}`,
  });
  ws.leads.atualizar(leadId, { instagram: ig });
  ws.registro.anotar({ acao: 'instagram-conferido', regra: 'conferencia-manual', ator: 'usuario', alvo: leadId, detalhe: { usuario: ig.usuario, linkBio } });

  const op = { navegador, pastaCapturas: path.join(ws.pastaCapturas, leadId), prefixo: `ig-${ig.usuario.replace(/[^a-z0-9]/g, '-')}`, relogio: ws.relogio, canal: lead.canal || 'whatsapp' };
  let analise;
  if (destino && !plataformaSemSite(destino)) {
    // Site próprio (direto na bio ou achado seguindo o link): une ao lead que já tem esse site, ou mede o site.
    const dominio = chaveDoEndereco(destino);
    const outro = acharExistente(ws, { dominio }, leadId);
    if (outro) {
      ws.leads.atualizar(outro.id, { instagram: ig });
      recalcularNota(ws, outro.id);
      ws.leads.atualizar(leadId, { estado: 'descartado', unidoA: outro.id, descarte: { motivo: `mesmo negócio do lead ${outro.empresa} (${outro.dominio}): perfil unido a ele` } });
      ws.registro.anotar({ acao: 'lead-unido', regra: 'sem-duplicar-contato', ator: 'sistema', alvo: leadId, detalhe: { com: outro.id, por: 'site da bio' } });
      return { unidoA: outro.id };
    }
    ws.leads.atualizar(leadId, { site: destino, dominio });
    // "Abri no meu navegador e o site não abre": a conferência humana vale mais que o 403 da visita automática.
    analise = dados.siteForaDoAr === 'sim' || dados.siteForaDoAr === true
      ? analiseForaDoAr(destino, { relogio: ws.relogio, canal: op.canal, whatsapp: zapDigitado, erro: (dados.erroSite || '').trim().slice(0, 60) || 'não abre' })
      : await analisar(destino, { ...op, whatsapp: zapDigitado });
  } else if (destino && !plataformaMeta(destino)) {
    analise = await analisar(destino, { ...op, whatsapp: zapDigitado }); // Linktree e afins sem site próprio: página pública fora do Meta, mede normalmente.
  } else {
    const doLink = destino && !LINK_CURTO_WHATS.test(destino) ? (/(\d{10,13})/.exec(destino) || [])[1] : null;
    const doTexto = !doLink ? (TEL_NA_BIO.exec(bioTexto) || [])[1] : null;
    const bruto = doLink || doTexto;
    const whatsapp = zapDigitado || (bruto ? { bruto, onde: 'bio do Instagram', ondeTexto: doLink ? 'link do WhatsApp na bio' : 'número na bio', fonteNumero: 'instagram', href: linkBio || lead.site } : null);
    analise = analiseSemVisita(lead.site, { relogio: ws.relogio, canal: op.canal, whatsapp });
  }
  const r = gravarAnalise(ws, leadId, analise, { titulo: lead.empresa });
  // Filtro de perfil: pequeno ou só serviço barato sai da fila. Quem paga anúncio com destino fraco fica.
  const filtro = filtroDePerfil(ig, agora);
  const agoraLead = ws.leads.obter(leadId);
  // Aprovado pelo Gabriel: a decisão dele vale mais que o filtro e que a nota.
  if (aprovado && !r.unidoA) {
    ws.leads.atualizar(leadId, { estado: 'analisado', descarte: null, faltaContato: false, faltaNumero: false, aprovadoEm: new Date(agora).toISOString() });
    return { ...r, aprovado: true };
  }
  // Sem contato na bio não prova que não há contato (o print pode ter sido lido errado): nunca descarta, pede o número.
  const faltaContato = !r.unidoA && agoraLead.estado === 'descartado' && /^sem WhatsApp público/.test(agoraLead.descarte?.motivo || '');
  if (agoraLead.faltaContato || faltaContato) ws.leads.atualizar(leadId, { faltaContato, ...(faltaContato ? { estado: 'conferir', descarte: null } : {}) });
  if (filtro && !r.unidoA && (faltaContato || agoraLead.estado !== 'descartado') && !anuncioFraco(agoraLead.anuncio)) {
    ws.leads.atualizar(leadId, { estado: 'descartado', descarte: { motivo: filtro.motivo, filtro: filtro.codigo } });
    ws.registro.anotar({ acao: 'descartado', regra: 'filtro-de-perfil', ator: 'sistema', alvo: leadId, detalhe: { motivo: filtro.motivo } });
    return { ...r, filtro };
  }
  return r;
}

/**
 * "Aprovar este lead": decisão do Gabriel depois de ver o perfil. Só precisa do WhatsApp (número ou link da bio).
 * Vale também para um lead descartado por engano. Não envia nada nem aprova mensagem.
 */
const LINK_SEM_NUMERO = /(?:wa\.me|whatsapp\.com)\/(message|qr)\/([A-Za-z0-9]+)/i;
export async function aprovarLead(ws, leadId, { contato = '', cidade = '' } = {}, op = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead?.instagram) throw new Error('Este lead não veio do Instagram.');
  if (lead.unidoA) throw new Error('Este lead foi unido a outro: abra o outro.');
  if (!['conferir', 'descartado'].includes(lead.estado) && !lead.faltaNumero) throw new Error('Este lead já está aprovado.');
  const ig = lead.instagram;
  const texto = String(contato).trim();
  const bruto = texto ? numeroDoLink(texto) || texto.split('?')[0].replace(/\D/g, '') : lead.whatsapp?.numero || ig.whatsappDigitado || numeroDoLink(ig.linkBio || '') || '';
  const curto = LINK_SEM_NUMERO.exec(texto || ig.linkBio || '');
  if (curto && !lead.faltaNumero && !(texto ? '' : normalizarBR(bruto).ok)) {
    // Link curto do WhatsApp Business: esconde o número. A decisão vale agora; o número entra depois, quando a conversa abrir.
    if (cidade.trim()) anotarCidade(ws, leadId, cidade.trim());
    if (!ws.leads.obter(leadId).cidade) throw new Error('Escreva a cidade do lead para aprovar.');
    ws.leads.atualizar(leadId, { estado: 'analisado', descarte: null, faltaContato: false, faltaNumero: true, aprovadoEm: new Date(ws.relogio()).toISOString(), instagram: { ...ig, linkBio: `https://wa.me/${curto[1].toLowerCase()}/${curto[2]}` } });
    ws.registro.anotar({ acao: 'lead-aprovado', regra: 'decisao-do-usuario', ator: 'usuario', alvo: leadId, detalhe: { antes: lead.estado, faltaNumero: true } });
    return { aprovado: true, faltaNumero: true };
  }
  const n = normalizarBR(bruto);
  if (!n.ok) throw new Error('Para aprovar, cole o WhatsApp do lead: o link da bio (wa.me/…) ou o número com DDD.');
  const r = await conferirInstagram(ws, leadId, {
    linkBio: ig.linkBio || `https://wa.me/${n.numero}`, whatsappNumero: n.numero, cidade,
    bioTexto: ig.bioTexto || ig.bioTrecho || 'Perfil visto e aprovado pelo usuário',
    ultimaPublicacao: ig.ultimaPublicacao || '', bioTemAgendar: ig.bioTemAgendar || '',
    seguidores: '', publicacoes: '',
    siteFinal: ig.linkSeguido?.digitado ? ig.linkSeguido.siteProprio || 'nenhum' : '',
  }, { ...op, aprovado: true });
  ws.registro.anotar({ acao: 'lead-aprovado', regra: 'decisao-do-usuario', ator: 'usuario', alvo: leadId, detalhe: { antes: lead.estado, unidoA: r.unidoA || null } });
  return r;
}

/**
 * Reabre o site e mede de novo (regra: antes de enviar, conferir se a observação ainda vale).
 * Provas antigas ficam marcadas como obsoletas: rascunho que as cita volta a ser bloqueado.
 */
export async function reanalisarLead(ws, leadId, { navegador = null, analisar = analisarSite, ator = 'usuario' } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('lead não encontrado');
  const analise = await analisar(lead.site, { navegador, pastaCapturas: path.join(ws.pastaCapturas, lead.id), prefixo: `${lead.dominio.replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`, relogio: ws.relogio, canal: lead.canal || 'email' });
  const antigas = ws.provas.filtrar((p) => p.leadId === leadId && !p.obsoleta);
  // Mesmos achados de antes: as provas (e o "Conferi na captura") continuam valendo; só anota a nova medição.
  const codigos = (lista) => [...new Set(lista)].sort().join(',');
  const antes = codigos(antigas.filter((p) => p.tipo === 'medicao').map((p) => p.codigo));
  const depois = codigos(analise.achados.map((a) => a.codigo));
  const mudou = antes !== depois;
  const registroAnalise = ws.analises.inserir({ leadId, ...analise });
  if (mudou) {
    for (const p of antigas) ws.provas.atualizar(p.id, { obsoleta: true });
    salvarProvas(ws, lead, analise);
  } else {
    for (const p of antigas) ws.provas.atualizar(p.id, { remedidaEm: analise.data });
  }
  const emails = analise.medicoes.celular?.emails?.length ? analise.medicoes.celular.emails : lead.emails;
  // Anúncio colado com destino medido: a medição nova decide o destino de novo.
  if (lead.anuncio?.origem === 'colado' && !destinoPeloLink({ destinoUrl: lead.anuncio.destinoUrl, formulario: false })) {
    const destino = destinoPelaAnalise(analise);
    if (destino !== lead.anuncio.destino) lead.anuncio = { ...lead.anuncio, destino };
  }
  const { nota, motivos } = pontuar({ achados: analise.achados, sinais: { ...analise.sinais, instagram: lead.instagram, secretaria: lead.secretaria, google: lead.google }, emails, dominio: lead.dominio, anunciaGoogle: lead.sinais?.anunciaGoogle, nicho: lead.nicho, anuncio: lead.anuncio });
  // Anúncio conferido à mão com destino fraco qualifica mesmo sem dor no site (se houver contato e não for rede).
  const qualificaPorAnuncio = anuncioFraco(lead.anuncio) && !/franquia|sem e-mail|sem WhatsApp|não abriu|vazia/.test(analise.veredito.motivo);
  // Mesmos achados de antes: a regra nova de nota não descarta o que já estava pronto (rascunho guardado segue opcional).
  const continua = mudou ? analise.veredito.abordar || qualificaPorAnuncio : lead.estado !== 'descartado' || qualificaPorAnuncio;
  const mudaEstado = mudou || (qualificaPorAnuncio && lead.estado === 'descartado');
  const mudancas = { anuncio: lead.anuncio || null, analiseId: registroAnalise.id, whatsapp: whatsappPublico(analise.medicoes.celular || {}) || lead.whatsapp || null, nota, motivos, sinais: { ...analise.sinais, anunciaGoogle: lead.sinais?.anunciaGoogle || 'nao-conferido' } };
  // Lead já enviado ou respondido não muda de estado; os outros seguem o novo veredito.
  if (mudaEstado && ['analisado', 'rascunho', 'descartado'].includes(lead.estado)) {
    Object.assign(mudancas, continua ? { estado: lead.estado === 'descartado' ? 'analisado' : lead.estado, descarte: null } : { estado: 'descartado', descarte: { motivo: `medido de novo: ${analise.veredito.motivo}` } });
  }
  ws.leads.atualizar(leadId, mudancas);
  if (!continua && lead.rascunhoId) {
    const r = ws.rascunhos.obter(lead.rascunhoId);
    if (r?.estado === 'pronto') ws.rascunhos.atualizar(r.id, { estado: 'descartado' });
  }
  ws.registro.anotar({ acao: 'medido-de-novo', regra: 'reabrir-antes-de-enviar', ator, alvo: leadId, detalhe: { mudou, antes, depois, veredito: analise.veredito.motivo } });
  return { analise, continua, mudou, antes, depois };
}

/**
 * Busca, filtra, analisa e dá nota. Tudo o que é descartado fica registrado com o motivo.
 * @param {import('../nucleo/workspace.js').Workspace} ws
 * @param {{nicho:string, cidade:string, regiao?:string, pais:string, idioma?:string, fontes?:string[], urls?:string, expertiseUrl?:string, maximo?:number}} pedido
 */
/** Contagem dos motivos de descarte, do mais comum ao menos comum. */
export function motivosDeDescarte(descartados = []) {
  const conta = new Map();
  for (const d of descartados) conta.set(d.motivo, (conta.get(d.motivo) || 0) + 1);
  return [...conta].sort((a, b) => b[1] - a[1]).map(([motivo, quantos]) => ({ motivo, quantos }));
}

/**
 * Por que a busca deu (ou não) leads: nunca um zero sem explicação.
 * motivo: erro-fonte | bloqueio | nenhum-resultado | todos-filtrados | todos-descartados | ok
 */
export function diagnosticar({ candidatos, analisados, aproveitados, paraConferir = 0, erros = [], fontesInfo = {}, descartados = [] }) {
  const bloqueada = (fontesInfo.consultas || []).some((c) => c.bloqueio) || Boolean(fontesInfo.instagram?.bloqueio);
  const motivos = motivosDeDescarte(descartados);
  const lista = motivos.slice(0, 4).map((m) => `${m.motivo} (${m.quantos})`).join('; ');
  if (!candidatos) {
    if (bloqueada) return { motivo: 'bloqueio', texto: 'A busca achou 0: o DuckDuckGo bloqueou a consulta automática (tentou de novo e não conseguiu). Tente mais tarde.' };
    if (erros.length) return { motivo: 'erro-fonte', texto: `A busca achou 0: erro na fonte (${erros[0]}).` };
    return { motivo: 'nenhum-resultado', texto: 'A busca achou 0: a fonte respondeu, mas sem nenhum resultado para esta consulta.' };
  }
  if (!analisados) return { motivo: 'todos-filtrados', texto: `Achou ${candidatos}, mas nenhum foi para análise: ${lista}.` };
  if (!aproveitados) return { motivo: 'todos-descartados', texto: `Achou ${candidatos} e analisou ${analisados}, mas todos foram descartados: ${lista}.` };
  const fila = aproveitados - paraConferir;
  if (!fila && paraConferir) return { motivo: 'conferir', texto: `Achou ${candidatos}, analisou ${analisados - paraConferir}; nenhum site qualificou, e ${paraConferir} perfil(is) do Instagram esperam sua conferência à mão.${lista ? ` Descartes: ${lista}.` : ''}` };
  return { motivo: 'ok', texto: `Achou ${candidatos}, analisou ${analisados}, ${fila} na fila${paraConferir ? ` e ${paraConferir} perfil(is) do Instagram para conferir à mão` : ''}.` };
}

export async function executarBusca(ws, pedido, { progresso = () => {}, buscar = fetch, navegador = null, analisar = analisarSite, pausa = 4000 } = {}) {
  const idioma = pedido.idioma || idiomaPadrao(pedido.pais);
  const canal = pedido.canal || 'email';
  // A Expertise.com só lista empresas dos EUA.
  const fontes = (pedido.fontes || ['duckduckgo', 'expertise']).filter((f) => f !== 'expertise' || pedido.pais === 'US');
  const descartados = [];
  const candidatos = [];
  const erros = [];

  progresso({ etapa: 'fontes', texto: 'Consultando fontes públicas' });
  const fontesInfo = { consultas: [], diretorios: [] };
  // Instagram primeiro: é onde está quem não tem site (prioridade do Gabriel, 04/12/2026).
  if (fontes.includes('instagram')) {
    for (let tentativa = 1; tentativa <= 2; tentativa += 1) {
      if (tentativa > 1) await esperar(pausa * 5);
      try {
        const perfis = await buscarPerfisInstagram(pedido, buscar, ws.relogio);
        candidatos.push(...perfis);
        fontesInfo.instagram = { perfis: perfis.length, tentativa };
        break;
      } catch (e) {
        if (e.bloqueio && tentativa === 1) continue;
        fontesInfo.instagram = { perfis: 0, erro: e.message, bloqueio: Boolean(e.bloqueio) };
        erros.push(`Instagram (busca): ${e.message}`);
        break;
      }
    }
  }
  if (fontes.includes('duckduckgo')) {
    for (const [i, consulta] of consultasDe(pedido).entries()) {
      if (i || fontesInfo.instagram) await esperar(pausa);
      // Bloqueio temporário (página sem resultados): espera e tenta de novo uma vez.
      for (let tentativa = 1; tentativa <= 2; tentativa += 1) {
        try {
          const lista = await buscarDuckDuckGo(consulta, buscar, { pais: pedido.pais });
          candidatos.push(...lista);
          fontesInfo.consultas.push({ consulta, resultados: lista.length, tentativa });
          break;
        } catch (e) {
          if (e.bloqueio && tentativa === 1) { await esperar(pausa * 5); continue; }
          fontesInfo.consultas.push({ consulta, resultados: 0, erro: e.message, bloqueio: Boolean(e.bloqueio) });
          erros.push(`DuckDuckGo: ${e.message}`);
          break;
        }
      }
    }
    // Diretórios e listas de clínicas entre os resultados: os sites listados neles viram candidatos, com a fonte.
    const listas = candidatos.filter((c) => c.fonte === 'duckduckgo' && pareceLista({ titulo: c.titulo, dominio: dominioDe(c.url) || '' })).slice(0, 3);
    for (const l of listas) {
      try {
        const achados = await buscarDiretorio(l.url, buscar, pedido.pais, { pausa: pausa ? 1500 : 0 });
        candidatos.push(...achados);
        fontesInfo.diretorios.push({ url: l.url, encontrados: achados.length });
      } catch (e) { fontesInfo.diretorios.push({ url: l.url, encontrados: 0, erro: e.message }); }
    }
  }
  if (fontes.includes('expertise')) {
    const urls = pedido.expertiseUrl ? [pedido.expertiseUrl] : pedido.regiao ? urlsExpertise(pedido.regiao, pedido.cidade, pedido.nicho) : [];
    const falhas = [];
    let achou = false;
    for (const url of urls) {
      try {
        const lista = await buscarExpertise(url, buscar);
        if (lista.length) { candidatos.push(...lista); achou = true; break; }
        falhas.push(`${url} (sem empresas na página)`);
      } catch (e) { falhas.push(`${url} (${e.message.replace(/^[^:]+:\s*/, '')})`); }
    }
    if (!urls.length) erros.push('Expertise.com: pulada (informe o estado ou cole o link da lista).');
    else if (!achou) erros.push(`Expertise.com: nenhuma lista encontrada para ${pedido.cidade}. Tentado: ${falhas.join('; ')}. Cole o link da lista, se existir.`);
  }
  candidatos.push(...lerUrlsColadas(pedido.urls));
  // Anúncios colados (Biblioteca do Meta / Central do Google): vêm primeiro, são o sinal mais forte.
  if (fontes.includes('anuncios') || (pedido.anuncios || '').trim()) {
    const { itens, erros: errosColagem } = lerColagemAnuncios(pedido.anuncios);
    erros.push(...errosColagem.map((e) => `Anúncios colados: ${e}`));
    candidatos.unshift(...candidatosDeAnuncios(itens));
    fontesInfo.anuncios = { colados: itens.length, invalidos: errosColagem.length, anexados: 0, perfisAchados: 0 };
    // Anúncio que leva ao Instagram: vira um perfil para conferir à mão. Sem o @ (a Biblioteca mostra só
    // "INSTAGRAM.COM"), o perfil é achado pelo nome da página no resultado do buscador; nada do Meta é aberto.
    const paraInstagram = candidatos.filter((c) => c.anuncio && (c.anuncio.instagramSemPerfil || usuarioInstagram(c.url || '')));
    let consultas = 0;
    // Com a chave da Tavily (Configurações), o perfil é procurado pela API; se ela falhar, o DuckDuckGo fica de reserva.
    let tavily = paraInstagram.some((c) => c.anuncio.instagramSemPerfil) ? ws.privado().tavilyChave || null : null;
    fontesInfo.anuncios.motor = tavily ? 'tavily' : 'duckduckgo';
    for (const c of paraInstagram) {
      const usuario = usuarioInstagram(c.url || '');
      if (usuario) {
        Object.assign(c, { titulo: c.anuncio.pagina || usuario, url: `https://www.instagram.com/${usuario}/`, chave: chaveInstagram(usuario), instagram: { usuario, consultadoEm: new Date(ws.relogio()).toISOString() } });
        continue;
      }
      if (nomeGenerico(c.anuncio.pagina)) { c.semPerfil = 'generico'; continue; }
      if (soPrenome(c.anuncio.pagina)) { c.semPerfil = 'prenome'; continue; }
      // Buscador bloqueado duas vezes seguidas: não insiste nos outros (só gastaria tempo e prolongaria o bloqueio).
      if (fontesInfo.anuncios.bloqueado) { c.semPerfil = 'bloqueio'; continue; }
      progresso({ etapa: 'fontes', texto: `Procurando o Instagram de "${c.anuncio.pagina}"` });
      let perfil = null;
      let bloqueio = false;
      for (let tentativa = 1; tentativa <= 2 && !perfil; tentativa += 1) {
        if (!tavily && (consultas || tentativa > 1)) await esperar(tentativa > 1 ? pausa * 5 : pausa);
        consultas += 1;
        try {
          perfil = await buscarPerfilPorNome(c.anuncio.pagina, buscar, { relogio: ws.relogio, pais: pedido.pais, tavily });
          bloqueio = false;
          break;
        } catch (e) {
          if (e.tavily) {
            // Chave recusada ou cota acabada: avisa uma vez e segue pelo DuckDuckGo.
            erros.push(`Tavily: ${e.message}; o resto foi procurado pelo DuckDuckGo.`);
            tavily = null;
            fontesInfo.anuncios.motor = 'duckduckgo';
            tentativa -= 1;
            continue;
          }
          bloqueio = Boolean(e.bloqueio);
          if (!e.bloqueio) break;
        }
      }
      if (perfil) {
        Object.assign(c, { titulo: perfil.titulo, url: perfil.url, chave: perfil.chave, instagram: perfil.instagram, fonte: `${c.fonte}; perfil achado pelo nome da página ${fontesInfo.anuncios.motor === 'tavily' ? 'na Tavily' : 'no buscador'}` });
        fontesInfo.anuncios.perfisAchados += 1;
      } else if (bloqueio) {
        c.semPerfil = 'bloqueio';
        fontesInfo.anuncios.bloqueado = true;
      } else c.semPerfil = true;
    }
  }
  if (fontes.includes('maps')) { erros.push(MAPS_PENDENTE); fontesInfo.maps = { pendente: true }; }

  const supr = new Supressao(ws.pasta, ws.relogio);
  const vistos = new Set();
  const fila = [];
  const anunciosDeConhecidos = [];
  // Marcas já vistas como rede: a unidade cuja bio não cita as irmãs (@marcaoficial, @marcacidade) também sai.
  // "dr…" fica de fora: a raiz pegaria outras doutoras com o mesmo começo de nome.
  const raizesDeRede = new Set();
  const anotarRede = (texto) => {
    const m = /a bio cita outras unidades \(([^)]*)\)/.exec(texto || '');
    for (const h of m ? m[1].match(/@[a-z0-9._]+/g) || [] : []) { const r = raizDaMarca(h.slice(1)); if (r.length === 6 && !r.startsWith('dr')) raizesDeRede.add(r); }
  };
  for (const l of ws.leads.todos()) anotarRede(l.descarte?.motivo);
  for (const b of ws.buscas.todos()) for (const d of b.descartados || []) anotarRede(d.motivo);
  for (const c of candidatos) for (const h of c.instagram?.rede || []) { const r = raizDaMarca(h); if (r.length === 6 && !r.startsWith('dr')) raizesDeRede.add(r); }
  for (const c of candidatos) {
    // Link na bio (Linktree etc.), wa.me e perfil do Instagram: cada um é um lead "sem site"; o domínio sozinho juntaria todos.
    const dominio = c.chave || chaveDoEndereco(c.url);
    const registro = { titulo: c.titulo, dominio: dominio || `anúncio ${c.anuncio?.anuncioId || c.anuncio?.paginaId || ''}`.trim(), fonte: c.fonte };
    if (c.semPerfil) {
      descartados.push({ ...registro, motivo: c.semPerfil === 'generico'
        ? `o anúncio leva ao Instagram e o nome da página ("${c.anuncio.pagina}") é genérico demais para achar o perfil certo: abra o anúncio, veja o @ e cole a linha com o @ no destino (ex.: @usuario no lugar de instagram)`
        : c.semPerfil === 'prenome'
          ? `a página "${c.anuncio.pagina}" tem só o primeiro nome, sem sobrenome: o buscador traria qualquer pessoa com esse nome. Na Biblioteca, digite o nome na busca (sem Enter), leia o @ na sugestão e cole a linha com o @ no destino (ex.: @usuario no lugar de instagram)`
        : c.semPerfil === 'bloqueio'
          ? `o anúncio leva ao Instagram, mas o buscador bloqueou as consultas automáticas por agora: cole esta linha de novo mais tarde (algumas horas) ou com o @ no destino (ex.: @usuario no lugar de instagram)`
          : `o anúncio leva ao Instagram, mas não achei o perfil de "${c.anuncio.pagina}" no buscador: cole a linha de novo com o @ no destino (ex.: @usuario no lugar de instagram)` });
      continue;
    }
    if (c.anuncio?.formulario) { descartados.push({ ...registro, motivo: 'o anúncio abre um formulário do Meta: sem página nem número para medir (cole o site ou o WhatsApp da página, se houver)' }); continue; }
    if (!dominio || vistos.has(dominio)) continue;
    vistos.add(dominio);
    if (!c.anuncio && !c.instagram && DIRETORIOS.test(dominio)) { descartados.push({ ...registro, motivo: 'diretório ou rede social, não é o site da empresa' }); continue; }
    if (c.instagram?.rede?.length) { descartados.push({ ...registro, motivo: `rede ou franquia: a bio cita outras unidades (${c.instagram.rede.slice(0, 3).map((h) => `@${h}`).join(', ')})` }); continue; }
    if (c.instagram?.usuario && raizesDeRede.has(raizDaMarca(c.instagram.usuario))) { descartados.push({ ...registro, motivo: `rede ou franquia: @${c.instagram.usuario} é da mesma marca de unidades já descartadas como rede` }); continue; }
    const marca = marcaFranquia({ titulo: c.titulo, dominio });
    if (marca) { descartados.push({ ...registro, motivo: `franquia (${marca})` }); continue; }
    // Mesmo negócio achado por outro caminho (site, Instagram, anúncio, mesmo WhatsApp): une, não duplica.
    const existente = acharExistente(ws, { dominio, url: c.url, usuario: c.instagram?.usuario });
    if (existente) {
      if (c.anuncio) anunciosDeConhecidos.push({ c, registro, existente });
      else if (c.instagram && !existente.instagram) {
        ws.leads.atualizar(existente.id, { instagram: c.instagram });
        descartados.push({ ...registro, motivo: `já conhecido: perfil do Instagram unido ao lead ${existente.empresa}`, leadExistente: existente.id });
      } else descartados.push({ ...registro, motivo: 'já analisado antes' });
      continue;
    }
    if (supr.conferir(`x@${dominio}`).suprimido) { descartados.push({ ...registro, motivo: 'na lista de recusa' }); continue; }
    fila.push({ ...c, dominio });
  }
  // Anúncios colados entram todos (o Gabriel escolheu cada um); sites e perfis do Instagram: o máximo vale para cada fonte.
  const maximo = pedido.maximo || 12;
  // Do buscador, quem não tem site próprio (perfil de diretório só com WhatsApp, link na bio) entra antes dos sites.
  const doBuscador = fila.filter((c) => !c.anuncio && !c.instagram).sort((a, b) => Number(Boolean(plataformaSemSite(b.url || ''))) - Number(Boolean(plataformaSemSite(a.url || ''))));
  const doInstagram = fila.filter((c) => c.instagram && !c.anuncio);
  const lote = [...fila.filter((c) => c.anuncio), ...doBuscador.slice(0, maximo), ...doInstagram.slice(0, maximo)];
  for (const c of [...doBuscador.slice(maximo), ...doInstagram.slice(maximo)]) descartados.push({ titulo: c.titulo, dominio: c.dominio, fonte: c.fonte, motivo: 'acima do máximo desta busca' });

  const leadIds = [];
  const perfis = lote.filter((c) => c.instagram);
  const sites = lote.filter((c) => !c.instagram);
  // Perfis do Instagram: viram leads "conferir à mão" (sem abrir o perfil).
  for (const c of perfis) {
    const lead = criarLeadInstagram(ws, c, { ...pedido, idioma, canal });
    if (c.anuncio) anexarAnuncio(ws, lead.id, c.anuncio);
    leadIds.push(lead.id);
  }

  const precisaAbrir = [...sites, ...anunciosDeConhecidos.map((x) => x.c)].some((c) => !plataformaMeta(c.url));
  const nav = precisaAbrir ? navegador || (await abrirNavegador()) : navegador;
  try {
    // Anúncio de um negócio que já está na ferramenta: mede a página de destino do anúncio (não o site inteiro de novo)
    // e une o anúncio ao lead. Vários anúncios do mesmo lead: fica o de destino mais fraco.
    const desta = new Map();
    for (const { c, registro, existente } of anunciosDeConhecidos) {
      let destinoAnalise = null;
      if (!destinoPeloLink(c.anuncio)) {
        destinoAnalise = await analisar(c.url, { navegador: nav, pastaCapturas: path.join(ws.pastaCapturas, existente.id), prefixo: `anuncio-${c.anuncio.anuncioId || 'pagina'}`, relogio: ws.relogio, canal });
        const tela = destinoAnalise.capturas?.find((x) => x.tela === 'celular' && x.tipo === 'primeira-tela');
        ws.provas.inserir({ leadId: existente.id, codigo: 'anuncio-destino', tipo: tela ? 'captura' : 'sinal', url: c.url, data: destinoAnalise.data, rotulo: `Página de destino do anúncio no celular: ${c.url}`, valor: { achados: destinoAnalise.achados.map((a) => a.codigo) }, captura: tela?.arquivo || null });
      }
      const novo = { ...c.anuncio, destino: destinoPeloLink(c.anuncio) || destinoPelaAnalise(destinoAnalise) };
      const antes = desta.get(existente.id);
      if (antes && (anuncioFraco(antes) || !anuncioFraco(novo))) {
        descartados.push({ ...registro, motivo: `outro anúncio do lead ${existente.empresa}: mantido o de destino mais fraco`, leadExistente: existente.id });
        continue;
      }
      desta.set(existente.id, { plataforma: novo.plataforma, destino: novo.destino });
      salvarAnuncio(ws, existente.id, { plataforma: novo.plataforma, destino: novo.destino, fonte: novo.link, extras: { anuncioId: novo.anuncioId || null, paginaId: novo.paginaId || null, pagina: novo.pagina || null, ativoDesde: novo.ativoDesde || null, destinoUrl: novo.destinoUrl || null, origem: 'colado' } });
      fontesInfo.anuncios.anexados += 1;
      descartados.push({ ...registro, motivo: `já conhecido: anúncio unido ao lead ${existente.empresa}`, leadExistente: existente.id });
    }
    for (const [i, c] of sites.entries()) {
      progresso({ etapa: 'analise', texto: `Analisando ${c.dominio}`, atual: i + 1, total: sites.length });
      const lead = ws.leads.inserir({
        empresa: nomeEmpresa(c.titulo, c.dominio), site: c.url, dominio: c.dominio,
        ...cidadeDoPedido(pedido), pais: pedido.pais, idioma, nicho: pedido.nicho,
        fonte: c.fonte, emails: [], canal, estado: 'analisando', sinais: { anunciaGoogle: 'nao-conferido' },
      });
      // Número do wa.me do anúncio: a prova diz que veio do anúncio.
      const zap = c.anuncio && /wa\.me|whatsapp\.com/.test(c.url) ? { bruto: (/(\d{10,13})/.exec(c.url) || [])[1], onde: 'anúncio', ondeTexto: c.anuncio.plataforma === 'google' ? 'Central de Transparência de Anúncios do Google' : 'Biblioteca de Anúncios do Meta', fonteNumero: 'anuncio', href: c.url } : null;
      // Um erro num lead não derruba a busca inteira: o lead fica descartado com o erro e a busca segue.
      let final;
      try {
        const analise = await analisar(c.url, { navegador: nav, pastaCapturas: path.join(ws.pastaCapturas, lead.id), prefixo: c.dominio.replace(/[^a-z0-9]/g, '-'), relogio: ws.relogio, canal, whatsapp: zap });
        final = gravarAnalise(ws, lead.id, analise, { titulo: c.titulo, nomeDiretorio: c.fonte === 'expertise' ? c.titulo : null });
        if (c.anuncio) anexarAnuncio(ws, final.unidoA || lead.id, c.anuncio, analise);
      } catch (e) {
        ws.leads.atualizar(lead.id, { estado: 'descartado', descarte: { motivo: `erro ao analisar (${e.message}): use "Medir de novo" na página do lead` } });
        erros.push(`${c.dominio}: ${e.message}`);
        final = { veredito: { motivo: e.message } };
      }
      const depois = ws.leads.obter(lead.id);
      if (depois.estado === 'descartado') descartados.push({ titulo: c.titulo, dominio: c.dominio, fonte: c.fonte, motivo: depois.descarte?.motivo || final.veredito.motivo, leadId: lead.id });
      leadIds.push(lead.id);
    }
  } finally {
    if (nav && !navegador) await nav.close();
  }

  const aproveitados = leadIds.length - descartados.filter((d) => d.leadId).length;
  const diagnostico = diagnosticar({ candidatos: candidatos.length, analisados: lote.length, aproveitados, paraConferir: perfis.length, erros, fontesInfo, descartados });
  const busca = ws.buscas.inserir({ ...pedido, idioma, fontes, encontrados: candidatos.length, leadIds, descartados, erros, fontesInfo, diagnostico });
  ws.registro.anotar({ acao: 'busca', regra: 'fontes-publicas', ator: 'usuario', alvo: busca.id, detalhe: { nicho: pedido.nicho, cidade: pedido.cidade, analisados: leadIds.length, descartados: descartados.length, erros } });
  progresso({ etapa: 'fim', texto: 'Busca concluída', buscaId: busca.id });
  return busca;
}
