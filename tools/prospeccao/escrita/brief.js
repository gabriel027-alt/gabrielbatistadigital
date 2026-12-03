import { carregarOuro } from '../qualidade/ouro.js';
import { preferencias } from '../qualidade/aprendizado.js';
import { varianteDe } from './escritor-modelo.js';
import { situacaoPais, liberadosDoCanal } from '../regras/paises.js';
import { NICHOS_TICKET_ALTO, NICHOS_TICKET_MEDIO } from '../busca/pontuacao.js';

/**
 * Brief por lead: só o necessário para escrever (fatos do site público, idioma, modelo).
 * Nunca leva tokens, senhas, endereço postal, e-mail do remetente nem histórico completo.
 */
export function montarBrief(ws, leadId) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('lead não encontrado');
  const config = ws.config();
  const provas = ws.provas.filtrar((p) => p.leadId === leadId && !p.obsoleta).map(({ id, codigo, tipo, rotulo, valor }) => ({ id, codigo, tipo, rotulo, valor }));
  const ouro = carregarOuro().filter((e) => e.rascunho.idioma === lead.idioma);
  const canal = lead.canal || 'email';
  const clinica = NICHOS_TICKET_ALTO.test(lead.nicho || '') || NICHOS_TICKET_MEDIO.test(lead.nicho || '');
  const regrasCanal = canal === 'whatsapp'
    ? [
      'Canal WhatsApp: mensagem curta (até 80 palavras), sem assunto ("assunto": ""), sem endereço postal nem e-mail.',
      'Assinatura: uma linha só com o nome do remetente (tipo "assinatura"). A identificação pelo nome é exigência da regra do Brasil.',
      'Tom de conversa, mas sem gíria, sem emoji e sem exclamação. Tratar a empresa, não uma pessoa, salvo se o nome do contato estiver no pedido.',
      'Última frase: a linha de recusa do idioma (tipo "recusa"). Quem responder "não" nunca mais recebe nada.',
      'Diga de onde veio o número, com a prova "whatsapp-publico" (ex.: "Encontrei este número na página de vocês (link do WhatsApp no topo)").',
    ]
    : ['Assinatura: use exatamente as linhas "{{remetente_email}}" e "{{endereco_postal}}" (tipo "assinatura"); a ferramenta preenche.'];
  return {
    versao: 3,
    canal,
    variante: varianteDe(lead.id),
    lead: { empresa: lead.empresa, dominio: lead.dominio, cidade: lead.cidade, regiao: lead.regiao, pais: lead.pais, idioma: lead.idioma, nicho: lead.nicho, contatoNome: lead.contatoNome || null },
    remetente: { nome: config.remetente.nome, apresentacao: config.remetente.apresentacao[lead.idioma], servico: config.remetente.servico[lead.idioma] },
    provas,
    regras: [
      'Cada frase factual (tipo "fato" ou "forca") leva em "provaIds" o id da prova que a sustenta. Sem prova, não escreva a frase.',
      'Cite só o que está nas provas. Números só se aparecerem na prova.',
      'Sem preço, desconto, grátis, prazo, garantia ou promessa de clientes, ranking, velocidade ou resultado.',
      'Ângulo: a perda concreta que a prova mostra, a mais forte primeiro (ex.: "o anúncio leva para uma página sem botão de agendar", "quem procura no Google não encontra um site", "o link de agendamento está quebrado"). Detalhe cosmético só apoia, nunca abre a mensagem.',
      'Anúncio só com a prova "anuncio-ativo" (conferida à mão, com o link da biblioteca). SEO e velocidade não foram verificados: não citar.',
      ...(clinica ? ['Clínica (saúde e estética): sem promessa de resultado, sem antes e depois, sem citar paciente, tratamento feito, CRM/CRO/RQE ou registro profissional. Falar de agendar, não de vender. Linguagem informativa e respeitosa (regras do CFM e do CFO).'] : []),
      'Uma pergunta só, no fim, pedindo permissão para mandar um plano curto por escrito.',
      ...regrasCanal,
      'Última frase: a linha de recusa do idioma (tipo "recusa").',
      situacaoPais(lead.pais, liberadosDoCanal(config, canal), canal).liberado ? 'País liberado neste canal.' : 'Atenção: país bloqueado neste canal; o rascunho não poderá ser aprovado até você liberar.',
    ],
    guiaDeEstilo: 'tools/prospeccao/escrita/GUIA-DE-ESTILO.md',
    exemplosDeOuro: ouro.map((e) => ({ assunto: e.rascunho.assunto, frases: e.rascunho.frases, provas: e.provas.map(({ id, codigo, rotulo }) => ({ id, codigo, rotulo })) })),
    preferenciasDoUsuario: preferencias(ws.aprendizado(), lead.idioma).map(({ de, para, vezes }) => ({ de, para, vezes })),
    formatoDaResposta: {
      assunto: 'texto, até 60 caracteres, sem travessão nem exclamação',
      frases: [{ paragrafo: 0, tipo: 'saudacao|apresentacao|fato|forca|sugestao|oferta|pergunta|despedida|assinatura|recusa', texto: '...', provaIds: ['id da prova'] }],
    },
  };
}
