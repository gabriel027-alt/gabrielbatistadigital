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

  frases.push({ paragrafo: 3, tipo: 'oferta', texto: whats ? m.oferta : config.remetente.servico[lead.idioma] });
  frases.push({ paragrafo: 3, tipo: 'pergunta', texto: m.pergunta[variante] });
  frases.push({ paragrafo: 4, tipo: 'despedida', texto: m.despedida });
  frases.push(...(whats ? [{ paragrafo: 4, tipo: 'assinatura', texto: config.remetente.nome }] : assinatura(config, 4)));
  frases.push({ paragrafo: 5, tipo: 'recusa', texto: m.recusa });

  const prefs = preferencias(aprendizado, lead.idioma);
  for (const f of frases) if (f.tipo !== 'assinatura') f.texto = aplicarPreferencias(f.texto, prefs);
  return { idioma: lead.idioma, variante, escritor: 'modelo', canal: whats ? 'whatsapp' : 'email', assunto: whats ? '' : preencher(t.assunto[variante], dados), frases };
}
