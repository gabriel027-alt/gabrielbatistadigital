import crypto from 'node:crypto';
import { SEVERIDADE } from '../analise/achados.js';
import { MARCADORES } from '../qualidade/texto.js';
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
  const doLead = provas.filter((p) => p.leadId === lead.id);
  const porCodigo = (c) => doLead.find((p) => p.codigo === c);
  const captura = porCodigo('captura-celular');
  const achados = doLead
    .filter((p) => t.achados[p.codigo] && SEVERIDADE[p.codigo] >= 1)
    .sort((a, b) => SEVERIDADE[b.codigo] - SEVERIDADE[a.codigo]);
  if (!achados.length) throw new Error('lead sem achado com prova: não há o que dizer com honestidade');
  if (!captura) throw new Error('falta a captura no celular (prova da visita)');

  const dados = {
    site: lead.dominio,
    nome: lead.contatoNome,
    equipe: nomeEquipe(lead.empresa),
    primeiroNome: config.remetente.nome.split(' ')[0],
    apresentacao: config.remetente.apresentacao[lead.idioma],
    cidade: lead.cidade,
  };
  const frases = [];
  frases.push({ paragrafo: 0, tipo: 'saudacao', texto: preencher(lead.contatoNome ? t.saudacao.comNome : t.saudacao.semNome, dados) });
  frases.push({ paragrafo: 1, tipo: 'apresentacao', texto: preencher(t.apresentacao, dados) });

  const anos = porCodigo('anos-no-mercado');
  const aval = porCodigo('avaliacoes');
  if (anos?.valor?.ano) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.ano, { ...dados, ano: anos.valor.ano }), provaIds: [anos.id] });
  else if (anos?.valor?.anos) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.anos, { ...dados, anos: anos.valor.anos }), provaIds: [anos.id] });
  else if (aval?.valor?.nota >= 4.5 && aval.valor.total >= 10) frases.push({ paragrafo: 2, tipo: 'forca', texto: preencher(t.forca.avaliacoes, { ...dados, ...aval.valor }), provaIds: [aval.id] });

  frases.push({ paragrafo: 2, tipo: 'fato', texto: preencher(t.abertura[variante], dados), provaIds: [captura.id] });
  const escolhidos = achados.slice(0, 2);
  // Menu cortado acompanha a largura, quando os dois existem.
  const menu = achados.find((a) => a.codigo === 'menu-cortado');
  if (menu && escolhidos.some((a) => a.codigo === 'overflow-horizontal') && !escolhidos.includes(menu)) escolhidos.push(menu);
  for (const a of escolhidos) {
    frases.push({ paragrafo: 2, tipo: 'fato', texto: preencher(t.achados[a.codigo].fato, { ...dados, ctaTexto: a.valor?.ctaTexto }), provaIds: [a.id] });
  }
  const comSugestao = escolhidos.find((a) => t.achados[a.codigo].sugestao);
  if (comSugestao) frases.push({ paragrafo: 2, tipo: 'sugestao', texto: t.achados[comSugestao.codigo].sugestao });

  frases.push({ paragrafo: 3, tipo: 'oferta', texto: config.remetente.servico[lead.idioma] });
  frases.push({ paragrafo: 3, tipo: 'pergunta', texto: t.pergunta[variante] });
  frases.push({ paragrafo: 4, tipo: 'despedida', texto: t.despedida });
  frases.push(...assinatura(config, 4));
  frases.push({ paragrafo: 5, tipo: 'recusa', texto: t.recusa });

  const prefs = preferencias(aprendizado, lead.idioma);
  for (const f of frases) if (f.tipo !== 'assinatura') f.texto = aplicarPreferencias(f.texto, prefs);
  return { idioma: lead.idioma, variante, escritor: 'modelo', assunto: preencher(t.assunto[variante], dados), frases };
}
