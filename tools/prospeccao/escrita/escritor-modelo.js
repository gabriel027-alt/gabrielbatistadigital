import crypto from 'node:crypto';
import { SEVERIDADE, textoBotao } from '../analise/achados.js';
import { pareceTitulo } from '../busca/nome.js';
import { MARCADORES } from '../qualidade/texto.js';
import { anuncioFraco, NICHOS_TICKET_ALTO, NICHOS_TICKET_MEDIO } from '../busca/pontuacao.js';
import { preferencias, aplicarPreferencias } from '../qualidade/aprendizado.js';

/** Variante A/B estável por lead (o mesmo lead sempre cai na mesma). */
export function varianteDe(leadId) {
  return crypto.createHash('sha1').update(leadId).digest()[0] % 2 === 0 ? 'A' : 'B';
}

export function nomeEquipe(empresa) {
  return empresa
    .replace(/[,.]?\s*\b(LLC|L\.L\.C\.|Inc\.?|Co\.?|Company|Corp\.?|Ltda\.?|Lda\.?|S\.?L\.?)\s*$/i, '')
    .replace(/\s+(Services?|Solutions|Cleaning Services|Maid Service)\s*$/i, '')
    .trim();
}

/** Nome confiável para a saudação: não parece título e veio de fonte forte ou foi conferido. */
export function nomeConfiavel(lead) {
  if (!lead.empresa || pareceTitulo(lead.empresa, lead)) return false;
  return lead.empresaConferida === true || lead.empresaConfianca === 'alta' || lead.empresaConfianca === undefined;
}

/** Opções de elogio do idioma do lead (o que dá para ver num perfil ou num site), ou null. */
export function opcoesElogio(textos, lead) {
  return textos[lead.idioma]?.whatsapp?.sequencia?.elogio || null;
}

/**
 * Frase do elogio a partir do que o Gabriel marcou (até 3 opções), sem IA. Cada opção é um trecho
 * no mesmo formato ("o consultório lindo"), juntado com vírgulas e "e" no último:
 * "Gostei muito do seu perfil: os procedimentos bem organizados, o consultório lindo e o jeito próximo como você fala com os pacientes."
 * Não repete a origem do número ("Vi seu WhatsApp no link da bio do Instagram").
 */
export function montarElogio(textos, lead, chaves = []) {
  const e = opcoesElogio(textos, lead);
  if (!e) return '';
  const publico = /est[eé]tic|odont|dent|harmoniza|cirurg|psic|cl[ií]nica|spa/i.test(lead.nicho || '') ? 'pacientes' : 'clientes';
  const partes = [...new Set(chaves)].filter((k) => e.opcoes[k]).slice(0, 3).map((k) => e.opcoes[k].texto.replace('{publico}', publico));
  if (!partes.length) return '';
  const lista = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
  return `${lead.instagram ? e.abertura.instagram : e.abertura.site} ${lista}.`;
}

/** "Dra. Patrícia Lima Odontologia" → "Dra. Patrícia"; nome de clínica ("Clínica Sorriso") → null. */
export function nomeDePessoa(nome) {
  const m = /^\s*(Dra?\.?)\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)/.exec(String(nome || ''));
  if (!m) return null;
  return `${m[1].replace(/\.?$/, '.')} ${m[2]}`;
}

/** Botão citado sem caixa alta; texto longo, com números ou de formulário vira descrição genérica. */
export function descreverBotao(t, valor = {}) {
  const b = t.botao || { comTexto: 'the "{texto}" button', semTexto: 'the quote button', formulario: 'the quote form' };
  if (valor?.tipo === 'formulário') return b.formulario;
  const texto = textoBotao(valor?.ctaTexto || '');
  if (!texto || texto.length > 28 || /\d/.test(texto)) return b.semTexto;
  return b.comTexto.replace('{texto}', texto);
}

function preencher(modelo, dados) {
  return modelo.replace(/\{(\w+)\}/g, (_, k) => (dados[k] ?? `{${k}}`));
}

/** Assinatura padrão com marcadores (e-mail e endereço reais só entram na hora de copiar). */
export function assinatura(config, paragrafo) {
  return [
    { paragrafo, tipo: 'assinatura', texto: config.remetente.nome },
    { paragrafo, tipo: 'assinatura', texto: MARCADORES.email },
    { paragrafo, tipo: 'assinatura', texto: MARCADORES.endereco },
  ];
}

/** Na sequência do WhatsApp, parágrafo = mensagem. A partir desta, só depois que a pessoa responder. */
export const APOS_RESPOSTA = 2;
const minusculaInicial = (s) => (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * Sequência do WhatsApp (docs/SISTEMA-COMERCIAL.md): 1 elogio (anotado pelo Gabriel), 2 curiosidade e recusa,
 * agora; 3 a dor com prova e 4 como resolver, só depois que a pessoa responder.
 */
function escreverSequencia({ lead, m, textosAtuais, dados, escolhidos, achados, chave, porCodigo, numero, clinica, prefs, frasesFato }) {
  const s = m.sequencia;
  const frases = [];
  // Nome só quando confirmado: o contato anotado, ou o nome conferido por você quando é de uma pessoa ("Dra. Patrícia").
  // Nome de clínica confiável vira "pessoal da …"; nome de pessoa sem conferência ("pessoal da Dr. Fernando") ou nada confiável, "Oi, tudo bem?".
  const pessoa = lead.contatoNome || (lead.empresaConferida === true ? nomeDePessoa(lead.empresa) : null);
  const clinicaComNome = nomeConfiavel(lead) && !nomeDePessoa(lead.empresa);
  const saud = pessoa ? s.saudacao.comNome : clinicaComNome ? s.saudacao.semNome : s.saudacao.neutra;
  frases.push({ paragrafo: 0, tipo: 'saudacao', texto: preencher(saud, { ...dados, nome: pessoa || dados.nome }) });
  frases.push({ paragrafo: 0, tipo: 'apresentacao', texto: preencher(s.apresentacao, dados) });
  const fonte = numero?.valor?.fonteNumero;
  if (numero?.valor?.ondeTexto) {
    const chaveOrigem = fonte === 'instagram' && !/link/i.test(numero.valor.ondeTexto) && s.origem.instagramBio ? 'instagramBio' : fonte;
    const doNegocio = s.origem.doNegocio ? (clinica ? s.origem.doNegocio.clinica : s.origem.doNegocio.outro) : '';
    frases.push({ paragrafo: 0, tipo: 'fato', texto: preencher(s.origem[chaveOrigem] || s.origem.site, { ondeNumero: numero.valor.ondeTexto, doNegocio }), provaIds: [numero.id] });
  }
  // Elogio: o que o Gabriel anotou. Sem anotação, o ponto forte medido (anos, avaliações); sem nenhum, a lista de verificação pede.
  const elogio = porCodigo('elogio');
  const forca = frasesFato.find((f) => f.tipo === 'forca');
  // Elogio de opções marcadas é remontado com os textos atuais; frase escrita por você fica como está.
  const textoElogio = elogio?.valor?.opcoes?.length ? (montarElogio(textosAtuais, lead, elogio.valor.opcoes) || elogio.valor.texto) : elogio?.valor?.texto;
  if (textoElogio) frases.push({ paragrafo: 0, tipo: 'forca', texto: textoElogio, provaIds: [elogio.id] });
  else if (forca) frases.push({ ...forca, paragrafo: 0 });

  const doSite = escolhidos.some((a) => !['sem-site', 'anuncio-ativo'].includes(a.codigo));
  const publico = clinica ? s.publico.clinica : s.publico.outro;

  // Com secretária no meio (marcado pelo Gabriel): a 2ª mensagem já traz a dor como aviso útil, porque a
  // secretária repassa ao médico o que parece importante e recusa o que parece venda (09/12/2026: três
  // cirurgiões recusaram pela equipe depois de "trabalho com páginas"; o aviso do site com erro foi repassado).
  const dorComProva = frasesFato.filter((f) => f.tipo === 'fato');
  // As mensagens para a recepção: "não sou paciente", a dor como aviso e o pedido para repassar.
  const paraRecepcao = (p) => {
    const sec = s.secretaria;
    const titulo = /^(Dra?)\.\s/.exec(pessoa || '');
    const repasse = titulo ? preencher(sec.repassar.comNome, { nome: `${titulo[1] === 'Dra' ? 'a' : 'o'} ${pessoa}` }) : sec.repassar.semNome;
    return [
      { paragrafo: p[0], tipo: 'apresentacao', texto: sec.apresentacao },
      ...dorComProva.map((f, i) => ({ ...f, paragrafo: p[1], texto: i === 0 ? `${sec.aviso} ${minusculaInicial(f.texto)}` : f.texto })),
      { paragrafo: p[2], tipo: 'pergunta', texto: repasse },
      { paragrafo: p[2], tipo: 'recusa', texto: s.recusa },
    ];
  };
  if (lead.secretaria && s.secretaria && dorComProva.length) {
    frases.push(...paraRecepcao([1, 1, 1]));
    const sugestaoSec = frasesFato.find((f) => f.tipo === 'sugestao');
    if (sugestaoSec) frases.push({ ...sugestaoSec, paragrafo: APOS_RESPOSTA });
    frases.push({ paragrafo: APOS_RESPOSTA, tipo: 'oferta', texto: doSite ? s.oferta.comSite : s.oferta.semSite });
    frases.push({ paragrafo: APOS_RESPOSTA, tipo: 'pergunta', texto: s.pergunta });
    for (const f of frases) f.texto = aplicarPreferencias(f.texto, prefs);
    return { idioma: lead.idioma, variante: dados.variante, escritor: 'modelo', canal: 'whatsapp', sequencia: true, secretaria: true, assunto: '', frases };
  }
  // Sem site, com cidade e nicho: a pergunta do Google (11/12/2026), que não compete com a agência do Instagram.
  const curiosidade = !doSite && lead.instagram && s.curiosidade.google && dados.cidade && dados.nicho
    ? preencher(s.curiosidade.google, { ...dados, publico, voce: pessoa ? 'você' : 'vocês' })
    : preencher(doSite ? s.curiosidade.comSite : s.curiosidade.semSite, { ...dados, publico });
  frases.push({ paragrafo: 1, tipo: 'pergunta', texto: curiosidade });
  frases.push({ paragrafo: 1, tipo: 'recusa', texto: s.recusa });
  // Se quem responder for a recepção ou a equipe (como em 4 de 4 anunciantes em 11/12): mensagens prontas.
  const recepcao = s.secretaria && dorComProva.length ? paraRecepcao([0, 1, 2]) : [];

  // Depois da resposta: a dor (com a prova) e como resolver.
  const dor = frasesFato.filter((f) => f.tipo === 'fato');
  dor.forEach((f, i) => frases.push({ ...f, paragrafo: APOS_RESPOSTA, texto: i === 0 ? `${s.ponte} ${minusculaInicial(f.texto)}` : f.texto }));
  const sugestao = frasesFato.find((f) => f.tipo === 'sugestao');
  if (sugestao) frases.push({ ...sugestao, paragrafo: APOS_RESPOSTA + 1 });
  frases.push({ paragrafo: APOS_RESPOSTA + 1, tipo: 'oferta', texto: doSite ? s.oferta.comSite : s.oferta.semSite });
  frases.push({ paragrafo: APOS_RESPOSTA + 1, tipo: 'pergunta', texto: s.pergunta });
  for (const f of [...frases, ...recepcao]) f.texto = aplicarPreferencias(f.texto, prefs);
  return { idioma: lead.idioma, variante: dados.variante, escritor: 'modelo', canal: 'whatsapp', sequencia: true, assunto: '', frases, ...(recepcao.length ? { recepcao } : {}) };
}

/**
 * Escritor por lacunas: monta o e-mail só com frases cujas provas existem.
 * É o padrão (sem custo) e a reserva quando o Claude Code não for usado.
 */
export function escreverComModelo({ lead, provas, config, textos, variante = varianteDe(lead.id), aprendizado = { substituicoes: [] } }) {
  const t = textos[lead.idioma];
  if (!t) throw new Error(`sem modelos de texto para ${lead.idioma}`);
  // WhatsApp: mensagem curta, sem assunto nem endereço postal; identificação pelo nome e recusa no fim.
  const whats = lead.canal === 'whatsapp';
  if (whats && !t.whatsapp) throw new Error(`sem modelo de WhatsApp para ${lead.idioma}`);
  // Clínicas (ticket alto e médio): linguagem de agendamento, sem promessa de resultado.
  const clinica = NICHOS_TICKET_ALTO.test(lead.nicho || '') || NICHOS_TICKET_MEDIO.test(lead.nicho || '');
  const m = { ...t, ...(clinica && t.clinica?.botao ? { botao: t.clinica.botao } : {}), ...(whats ? t.whatsapp : {}) };
  m.achados = { ...t.achados, ...(clinica ? t.clinica?.achados : {}), ...(whats ? t.whatsapp?.achados : {}) };
  const doLead = provas.filter((p) => p.leadId === lead.id && !p.obsoleta);
  const porCodigo = (c) => doLead.find((p) => p.codigo === c);
  // Link do Meta (wa.me, Instagram, Facebook) nunca é aberto: a prova da visita é o próprio link do "sem site".
  const semVisita = doLead.find((p) => p.codigo === 'sem-site' && ['whatsapp', 'instagram', 'facebook'].includes(p.valor?.id));
  const captura = porCodigo('captura-celular') || semVisita;
  // Anúncio conferido à mão: o modelo depende do destino; destino bom não vira argumento.
  const chave = (p) => (p.codigo === 'anuncio-ativo' ? `anuncio:${p.valor?.destino}` : p.codigo);
  // Rodapé antigo ("site abandonado") só apoia outro fato; no WhatsApp, o © conta como emoji e fica de fora.
  const sev = (p) => (p.codigo === 'anuncio-ativo' ? (anuncioFraco(p.valor) ? 4 : 0) : p.codigo === 'site-abandonado' ? 2 : SEVERIDADE[p.codigo] ?? 0);
  const achados = doLead
    .filter((p) => m.achados[chave(p)] && sev(p) >= 1)
    .filter((p) => !(whats && p.codigo === 'site-abandonado'))
    // "Número em texto, não dá para tocar" seria impreciso quando há link de SMS.
    .filter((p) => !(p.codigo === 'sem-telefone-clicavel' && p.valor?.sms))
    .sort((a, b) => sev(b) - sev(a));
  if (!achados.length) throw new Error('lead sem achado com prova: não há o que dizer com honestidade');
  if (!captura) throw new Error('falta a captura no celular (prova da visita)');

  const dados = {
    site: lead.dominio,
    nome: lead.contatoNome,
    equipe: nomeEquipe(lead.empresa),
    primeiroNome: config.remetente.nome.split(' ')[0],
    apresentacao: config.remetente.apresentacao[lead.idioma],
    cidade: lead.cidade,
    nicho: lead.nicho,
  };
  const frases = [];
  // Nome da empresa só entra na saudação quando é confiável; senão, saudação neutra.
  const usaEquipe = nomeConfiavel(lead);
  const saudacao = lead.contatoNome ? m.saudacao.comNome : usaEquipe ? m.saudacao.semNome : (m.saudacao.neutra || m.saudacao.semNome);
  frases.push({ paragrafo: 0, tipo: 'saudacao', texto: preencher(saudacao, dados) });
  frases.push({ paragrafo: 1, tipo: 'apresentacao', texto: preencher(m.apresentacao, dados) });
  // WhatsApp: diz de onde veio o número (regra do Brasil), com a prova do lugar exato.
  const numero = porCodigo('whatsapp-publico');
  // Número do anúncio ou da bio do Instagram: a frase diz isso, não "na página de vocês".
  const origem = { anuncio: m.origemAnuncio, instagram: m.origemInstagram }[numero?.valor?.fonteNumero] || m.origem;
  if (whats && origem && numero?.valor?.ondeTexto) frases.push({ paragrafo: 1, tipo: 'fato', texto: preencher(origem, { ondeNumero: numero.valor.ondeTexto }), provaIds: [numero.id] });

  const anos = porCodigo('anos-no-mercado');
  const aval = porCodigo('avaliacoes');
  if (anos?.valor?.ano) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.ano, { ...dados, ano: anos.valor.ano }), provaIds: [anos.id] });
  else if (anos?.valor?.anos) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.anos, { ...dados, anos: anos.valor.anos }), provaIds: [anos.id] });
  else if (aval?.valor?.nota >= 4.5 && aval.valor.total >= 10) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.avaliacoes, { ...dados, ...aval.valor }), provaIds: [aval.id] });

  // Dor forte primeiro (perda concreta); detalhe só entra quando não há nenhum forte. WhatsApp: um fato só.
  const fortes = achados.filter((a) => sev(a) >= 2);
  const escolhidos = (fortes.length ? fortes : achados).slice(0, whats ? 1 : 2);
  // Menu cortado acompanha a largura, quando os dois existem (só no e-mail).
  const menu = achados.find((a) => a.codigo === 'menu-cortado');
  if (!whats && menu && escolhidos.some((a) => a.codigo === 'overflow-horizontal') && !escolhidos.includes(menu)) escolhidos.push(menu);
  // Sem site ou anúncio: "abri o site no celular" não se aplica quando nenhum fato escolhido é do site.
  const doSite = escolhidos.some((a) => !['sem-site', 'anuncio-ativo'].includes(a.codigo));
  if (doSite) frases.push({ paragrafo: 2, tipo: 'fato', texto: preencher(m.abertura[variante], dados), provaIds: [captura.id] });
  for (const a of escolhidos) {
    const botao = descreverBotao(m, a.valor);
    const texto = preencher(m.achados[chave(a)].fato, {
      ...dados, botao, Botao: botao.charAt(0).toUpperCase() + botao.slice(1), fonteNaTela: a.valor?.fonteNaTela,
      copyright: a.valor?.copyright, biblioteca: m.bibliotecas?.[a.valor?.plataforma], plataforma: m.plataformas?.[a.valor?.id] || a.valor?.plataforma,
    });
    frases.push({ paragrafo: 2, tipo: 'fato', texto, provaIds: a.codigo === 'sem-site' ? [...new Set([a.id, captura.id])] : [a.id] });
  }
  const comSugestao = escolhidos.find((a) => m.achados[chave(a)].sugestao);
  if (comSugestao) {
    const modelo = m.achados[chave(comSugestao)];
    // A sugestão fala do mesmo elemento da frase: formulário não vira "botão".
    const texto = comSugestao.valor?.tipo === 'formulário' && modelo.sugestaoForm ? modelo.sugestaoForm : modelo.sugestao;
    frases.push({ paragrafo: 2, tipo: 'sugestao', texto });
  }

  // WhatsApp em sequência (pt-BR, 04/12/2026): mensagens curtas, a dor só depois que a pessoa responde.
  if (whats && m.sequencia) {
    return escreverSequencia({ lead, m, t, textosAtuais: textos, dados: { ...dados, variante }, escolhidos, achados, chave, porCodigo, numero, origem, clinica, prefs: preferencias(aprendizado, lead.idioma), frasesFato: frases.filter((f) => f.paragrafo === 2) });
  }

  frases.push({ paragrafo: 3, tipo: 'oferta', texto: whats ? m.oferta : config.remetente.servico[lead.idioma] });
  frases.push({ paragrafo: 3, tipo: 'pergunta', texto: m.pergunta[variante] });
  frases.push({ paragrafo: 4, tipo: 'despedida', texto: m.despedida });
  frases.push(...(whats ? [{ paragrafo: 4, tipo: 'assinatura', texto: config.remetente.nome }] : assinatura(config, 4)));
  frases.push({ paragrafo: 5, tipo: 'recusa', texto: m.recusa });

  const prefs = preferencias(aprendizado, lead.idioma);
  for (const f of frases) if (f.tipo !== 'assinatura') f.texto = aplicarPreferencias(f.texto, prefs);
  return { idioma: lead.idioma, variante, escritor: 'modelo', canal: whats ? 'whatsapp' : 'email', assunto: whats ? '' : preencher(t.assunto[variante], dados), frases };
}
