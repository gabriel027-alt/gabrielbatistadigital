/**
 * Nota 2 (02/12/2026): dor forte primeiro. Nota de 0 a 100, sempre com o motivo e o peso de cada ponto.
 *
 * Níveis (o que qualifica um lead para abordagem):
 *   muito alto: anuncia e o anúncio leva para um destino fraco; não tem site (só Instagram, link na bio, WhatsApp).
 *   alto: site quebrado (fora do ar, certificado inválido, link de agendamento quebrado, abandonado,
 *         montado para computador e reduzido no celular, rola para o lado); reputação forte ao lado de site fraco.
 *   médio: sem botão de pedido, menu cortado, texto pequeno. Ajudam, não qualificam sozinhos.
 *   cosmético: botão mais abaixo, telefone em texto etc. Podem apoiar uma mensagem, nunca qualificam sozinhos.
 * Valor do nicho: ticket alto (clínicas, estética, odontologia, cirurgia plástica, med spa) sobe; ticket baixo desce.
 * Redes e franquias, e sites bons, são descartados antes (achados.js).
 */
export const NIVEL_ACHADO = {
  'sem-site': 'muito-alto',
  'site-fora-do-ar': 'alto',
  'ssl-invalido': 'alto',
  'link-pedido-quebrado': 'alto',
  'site-abandonado': 'alto',
  'sem-viewport': 'alto',
  'overflow-horizontal': 'alto',
  'pagina-construtor': 'alto',
  'tela-bloqueada': 'alto',
  'sem-cta': 'medio',
  'menu-cortado': 'medio',
  'texto-pequeno': 'medio',
  'cta-abaixo-da-dobra': 'cosmetico',
  'cta-outra-pagina': 'cosmetico',
  'cta-so-no-menu': 'cosmetico',
  'sem-telefone-clicavel': 'cosmetico',
  'overflow-leve': 'cosmetico',
  sobreposicao: 'cosmetico',
  'copyright-antigo': 'cosmetico',
};

export const PESOS_ACHADO = {
  'sem-site': 40,
  'site-fora-do-ar': 30,
  'ssl-invalido': 30,
  'link-pedido-quebrado': 30,
  'sem-viewport': 30,
  'overflow-horizontal': 25,
  'site-abandonado': 25,
  'pagina-construtor': 30,
  'tela-bloqueada': 25,
  'sem-cta': 12,
  'menu-cortado': 8,
  'texto-pequeno': 8,
};
/** Cada detalhe cosmético vale pouco e a soma tem teto: nunca chega perto de um problema real. */
export const PESO_COSMETICO = 3;
export const TETO_COSMETICO = 9;
export const PESO_ANUNCIO_FRACO = 45;
export const PESO_ANUNCIO_BOM = 5;
export const PESO_REPUTACAO = 20;
/** Muitas avaliações no Google (Maps) e nenhum site: tem gente procurando e nenhuma página para receber. */
export const MUITAS_AVALIACOES_GOOGLE = 30;

export const NIVEIS_QUALIFICAM = new Set(['muito-alto', 'alto']);

/** Destinos de anúncio (conferidos à mão na Biblioteca de Anúncios do Meta ou na Central de Transparência do Google). */
export const DESTINOS_ANUNCIO = {
  'whatsapp-direto': { fraco: true, texto: 'leva direto para o WhatsApp, sem página' },
  instagram: { fraco: true, texto: 'leva para o Instagram, sem página própria' },
  'pagina-sem-agendar': { fraco: true, texto: 'leva para uma página sem botão de agendar' },
  'pagina-quebrada': { fraco: true, texto: 'leva para uma página quebrada ou que não abre' },
  'pagina-ruim-celular': { fraco: true, texto: 'leva para uma página que não se ajusta ao celular' },
  'agendamento-quebrado': { fraco: true, texto: 'leva para uma página cujo link de agendar dá erro' },
  facebook: { fraco: true, texto: 'leva para a página do Facebook, sem site próprio' },
  'link-na-bio': { fraco: true, texto: 'leva para uma página de link na bio, sem site próprio' },
  formulario: { fraco: false, texto: 'abre um formulário do próprio Meta (sem página)' },
  'pagina-boa': { fraco: false, texto: 'leva para uma página com agendamento' },
};
export const PLATAFORMAS_ANUNCIO = { meta: 'Meta (Facebook/Instagram)', google: 'Google Ads' };

/** Valor do nicho pelo ticket médio. Regra simples e visível; o nome do nicho decide. */
export const NICHOS_TICKET_ALTO = /cl[íi]nica|est[ée]tic|esteta|biom[ée]dic|odonto|dentist|dental|harmoniza|cirurgi|pl[áa]stic|med ?spa|cosmetic|dermat|implante|ortodont|aesthetic|plastic surg|papada|preenchimento|bioestimulador|toxina|botox|lipo\b|lipoaspira|rinomodela|skinbooster/i;
export const NICHOS_TICKET_MEDIO = /psic[óo]log|terap|therap|counsel|fisioter|nutri|fonoaudi/i;
export const NICHOS_TICKET_BAIXO = /cleaning|limpeza|faxina|landscap|lawn|jardinag|pressure wash|handyman|pet groom|banho e tosa|car wash|lava.?jato|maid/i;

export function valorDoNicho(nicho = '') {
  if (NICHOS_TICKET_ALTO.test(nicho)) return { pontos: 15, motivo: `nicho de ticket alto (${nicho})` };
  if (NICHOS_TICKET_MEDIO.test(nicho)) return { pontos: 8, motivo: `nicho de ticket médio (${nicho})` };
  if (NICHOS_TICKET_BAIXO.test(nicho)) return { pontos: -15, motivo: `nicho de ticket baixo (${nicho})` };
  return null;
}

/**
 * Acesso ao dono (09/12/2026): quem atende o próprio WhatsApp conversa; com secretária no meio, a equipe
 * recusa pelo médico (3 de 3 cirurgiões em 09/12). Não descarta ninguém: só ordena a fila.
 */
export const NICHOS_COM_SECRETARIA = /dentist|odonto|cirurgi|pl[áa]stic|dermatolog/i;
const BIO_DONO = /agende comigo|fale comigo|me chama|me mande|direto comigo|eu atendo|atendo pessoalmente/i;
const BIO_EQUIPE = /secret[áa]ri|nossa equipe|minha equipe|equipe de (agendamento|atendimento)|recep[çc][ãa]o|central de (agendamento|atendimento)|agendamento com a equipe/i;
export function acessoAoDono({ nicho = '', sinais = {} }) {
  const bio = sinais.instagram?.bioTexto || '';
  if (sinais.secretaria) return { pontos: -12, motivo: 'quem atende é secretária ou equipe (marcado por você): o dono é mais difícil de alcançar' };
  if (BIO_DONO.test(bio)) return { pontos: 8, motivo: `fala direto com o profissional (bio: "${BIO_DONO.exec(bio)[0]}")` };
  if (BIO_EQUIPE.test(bio)) return { pontos: -10, motivo: `contato provável pela equipe (bio: "${BIO_EQUIPE.exec(bio)[0]}")` };
  if (NICHOS_COM_SECRETARIA.test(nicho)) return { pontos: -6, motivo: 'nicho que costuma ter secretária no WhatsApp: fica atrás de quem fala direto com o dono' };
  return null;
}

/**
 * Filtro de perfil (09/12/2026, lote de prints do Gabriel): perfil pequeno ou que só vende serviço barato
 * não paga um site. Descarta com o motivo à vista. Publicações não descartam: médico com 80 posts e
 * 15 mil seguidores é bom lead; poucas publicações só baixam a nota.
 */
export const PERFIL_MINIMO = { seguidores: 1000, publicacoes: 100 };
/** Seguidores a partir dos quais o perfil é "grande" e a nota cai (pedido do Gabriel, 10/12/2026). */
export const PERFIL_GRANDE = 100000;
const BIO_TICKET_BAIXO = /sobrancelh|c[íi]lios|\blash|depila[çc]|unhas?\b|manicure|nail|alongamento|massag|drenagem|limpeza de pele|design de|brow|spa dos p[ée]s|podolog|maquiag|penteado|cabel|escova|tran[çc]as/i;
const BIO_TICKET_ALTO = /fotodepila|est[ée]tica (facial|corporal|avan[çc]ada)|harmoniza|botox|toxina|preench|bioestimul|lipo|laser|implante|lentes?\b|ortodon|cirurg|\bfios\b|skinbooster|microagulh|criol|emagrec|ultraformer|hifu|micropigment|dermat|odonto|dentist|psic[óo]log|fisioter|nutri|m[ée]dic|biom[ée]dic|\bdra?\.? /i;
/** Perfil sem publicação há mais de 1 ano quase não responde (caso de 10/12/2026: link quebrado, parado desde 10/2024). */
export const DIAS_PERFIL_ABANDONADO = 365;
export function filtroDePerfil(ig = {}, agoraMs = null) {
  if (ig.seguidores != null && ig.seguidores < PERFIL_MINIMO.seguidores) {
    return { codigo: 'perfil-pequeno', motivo: `perfil pequeno: ${ig.seguidores.toLocaleString('pt-BR')} seguidores, menos de ${PERFIL_MINIMO.seguidores.toLocaleString('pt-BR')} (${ig.fonteNumeros || 'fonte não anotada'})` };
  }
  const ultima = ig.ultimaPublicacao ? Date.parse(ig.ultimaPublicacao) : NaN;
  if (agoraMs != null && Number.isFinite(ultima) && agoraMs - ultima > DIAS_PERFIL_ABANDONADO * 86400000) {
    return { codigo: 'perfil-abandonado', motivo: `perfil abandonado: sem publicação desde ${ig.ultimaPublicacao.split('-').reverse().join('/')}, há mais de 1 ano (quase não responde)` };
  }
  const bio = ig.bioTexto || '';
  if (bio && BIO_TICKET_BAIXO.test(bio) && !BIO_TICKET_ALTO.test(bio)) {
    return { codigo: 'ticket-baixo', motivo: `ticket baixo: a bio só oferece serviço de valor baixo ("${BIO_TICKET_BAIXO.exec(bio)[0]}"), sem procedimento que pague um site` };
  }
  return null;
}

/** Avaliações no Google anotadas à mão (lead.google), sem site próprio. */
export function googleSemSite(sinais = {}, achados = []) {
  const g = sinais.google;
  return Boolean(g?.avaliacoes >= MUITAS_AVALIACOES_GOOGLE && achados.some((a) => a.codigo === 'sem-site'));
}

/** Reputação forte: avaliações que o visitante vê na página, com a fonte. */
export function reputacaoForte(sinais = {}) {
  const a = sinais.avaliacoes;
  return Boolean(a?.visivel && a.total >= 40 && a.nota >= 4.5);
}

export function anuncioFraco(anuncio) {
  return Boolean(anuncio?.plataforma && DESTINOS_ANUNCIO[anuncio.destino]?.fraco);
}

/**
 * Qualificação: o lead só entra para abordagem com uma dor forte (muito alta ou alta).
 * Detalhe cosmético ou médio, sozinho, nunca qualifica.
 * @returns {{qualifica:boolean, motivo:string, dores:string[]}}
 */
export function qualificar({ achados = [], sinais = {}, anuncio = null }) {
  const dores = [];
  if (anuncioFraco(anuncio)) dores.push('anuncio-destino-fraco');
  for (const a of achados) if (NIVEIS_QUALIFICAM.has(NIVEL_ACHADO[a.codigo]) && !dores.includes(a.codigo)) dores.push(a.codigo);
  const fraco = achados.some((a) => ['alto', 'medio', 'muito-alto'].includes(NIVEL_ACHADO[a.codigo]));
  if (reputacaoForte(sinais) && fraco) dores.push('reputacao-forte-site-fraco');
  if (googleSemSite(sinais, achados)) dores.push('google-avaliacoes-sem-site');
  if (dores.length) return { qualifica: true, motivo: dores.join(', '), dores };
  const detalhes = achados.filter((a) => NIVEL_ACHADO[a.codigo]).map((a) => a.codigo);
  return {
    qualifica: false,
    dores,
    motivo: detalhes.length
      ? `sem dor forte: só detalhes (${detalhes.join(', ')}). Um anúncio conferido à mão com destino fraco pode qualificar`
      : 'site bom no celular: sem problema claro para uma abordagem honesta',
  };
}

/**
 * @param {{achados:Array<{codigo:string, rotulo?:string}>, sinais:object, emails?:string[], dominio?:string,
 *   anunciaGoogle?:'sim'|'nao'|'nao-conferido', nicho?:string, anuncio?:{plataforma:string, destino:string, fonte?:string}|null}} entrada
 * @returns {{nota:number, motivos:Array<{pontos:number, motivo:string, nivel:string}>, qualifica:boolean}}
 */
export function pontuar({ achados = [], sinais = {}, emails = [], dominio = '', anunciaGoogle = 'nao-conferido', nicho = '', anuncio = null }) {
  const motivos = [];
  const add = (pontos, motivo, nivel) => motivos.push({ pontos, motivo, nivel });

  if (anuncio?.plataforma && DESTINOS_ANUNCIO[anuncio.destino]) {
    const d = DESTINOS_ANUNCIO[anuncio.destino];
    const onde = PLATAFORMAS_ANUNCIO[anuncio.plataforma] || anuncio.plataforma;
    if (d.fraco) add(PESO_ANUNCIO_FRACO, `anuncia (${onde}) e o anúncio ${d.texto}: o clique pago se perde`, 'muito-alto');
    else add(PESO_ANUNCIO_BOM, `anuncia (${onde}); o anúncio ${d.texto}`, 'sinal');
  } else if (anunciaGoogle === 'sim') add(10, 'anuncia no Google (destino do anúncio não conferido)', 'sinal');

  const vistos = new Set();
  let cosmetico = 0;
  for (const a of achados) {
    if (vistos.has(a.codigo)) continue;
    vistos.add(a.codigo);
    const nivel = NIVEL_ACHADO[a.codigo];
    if (!nivel) continue;
    if (nivel === 'cosmetico') {
      const p = Math.min(PESO_COSMETICO, TETO_COSMETICO - cosmetico);
      cosmetico += p;
      add(p, `${a.rotulo || a.codigo} (detalhe: não qualifica sozinho)`, nivel);
    } else add(PESOS_ACHADO[a.codigo], a.rotulo || a.codigo, nivel);
  }
  const fraco = achados.some((a) => ['alto', 'medio', 'muito-alto'].includes(NIVEL_ACHADO[a.codigo]));
  if (reputacaoForte(sinais) && fraco) {
    add(PESO_REPUTACAO, `reputação forte com site fraco: nota ${sinais.avaliacoes.nota}, ${sinais.avaliacoes.total} avaliações visíveis ("${sinais.avaliacoes.trecho}")`, 'alto');
  } else if (sinais.avaliacoes?.visivel && sinais.avaliacoes.total >= 20) {
    add(5, `${sinais.avaliacoes.total} avaliações visíveis na página inicial ("${sinais.avaliacoes.trecho}")`, 'sinal');
  }
  if (googleSemSite(sinais, achados)) {
    const g = sinais.google;
    add(PESO_REPUTACAO, `muitas avaliações no Google e nenhum site: ${g.avaliacoes} avaliações${g.nota ? `, nota ${g.nota}` : ''} (anotado à mão)`, 'alto');
  }
  // Instagram: seguidores como reputação (com a fonte do número), perfil parado e bio sem agendar. Só sinais.
  const ig = sinais.instagram;
  // Perfil grande (100 mil ou mais) já costuma ter equipe, site e funil próprio: 3 de 3 anunciantes assim em 10/12.
  if (ig?.seguidores >= PERFIL_GRANDE) add(-20, `perfil grande: ${ig.seguidores.toLocaleString('pt-BR')} seguidores (${PERFIL_GRANDE.toLocaleString('pt-BR')} ou mais costuma ter equipe e estrutura própria)`, 'sinal');
  else if (ig?.seguidores >= 1000) add(fraco ? 10 : 3, `${ig.seguidores.toLocaleString('pt-BR')} seguidores no Instagram (${ig.fonteNumeros || 'fonte não anotada'})`, 'sinal');
  if (ig?.publicacoes != null && ig.publicacoes < PERFIL_MINIMO.publicacoes) add(-8, `perfil recente ou pouco usado: ${ig.publicacoes} publicações (menos de ${PERFIL_MINIMO.publicacoes})`, 'sinal');
  // Parado há 6 meses ou mais: a pessoa tende a não responder (10/12/2026). Antes somava +3, como se fosse dor.
  if (ig?.parado) add(-8, `perfil do Instagram parado: sem publicação desde ${ig.ultimaPublicacao.split('-').reverse().join('/')} (tende a não responder)`, 'sinal');
  if (ig?.bioTemAgendar === 'nao') add(3, 'bio do Instagram sem chamada para agendar', 'sinal');
  const nichoValor = valorDoNicho(nicho);
  if (nichoValor) add(nichoValor.pontos, nichoValor.motivo, 'nicho');
  const dono = acessoAoDono({ nicho, sinais });
  if (dono) add(dono.pontos, dono.motivo, 'sinal');
  if (sinais.anosNoMercado >= 10) add(5, `${sinais.anosNoMercado} anos no mercado: negócio estabelecido`, 'sinal');
  else if (sinais.anosNoMercado >= 3) add(2, `${sinais.anosNoMercado} anos no mercado`, 'sinal');
  if (sinais.contratando) add(5, `está contratando ("${sinais.contratando}")`, 'sinal');
  if (emails.some((e) => dominio && e.endsWith(`@${dominio}`))) add(2, 'e-mail no domínio da empresa', 'sinal');

  const nota = Math.max(0, Math.min(100, motivos.reduce((s, m) => s + m.pontos, 0)));
  // Ordem de leitura: dor forte primeiro.
  const ordem = { 'muito-alto': 0, alto: 1, medio: 2, nicho: 3, sinal: 4, cosmetico: 5 };
  motivos.sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || b.pontos - a.pontos);
  return { nota, motivos, qualifica: qualificar({ achados, sinais, anuncio }).qualifica };
}

export const ROTULO_NIVEL = { 'muito-alto': 'Dor muito alta', alto: 'Dor alta', medio: 'Médio', cosmetico: 'Detalhe', nicho: 'Nicho', sinal: 'Sinal' };
