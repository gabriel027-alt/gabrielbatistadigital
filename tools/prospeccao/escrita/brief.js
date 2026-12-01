import { carregarOuro } from '../qualidade/ouro.js';
import { preferencias } from '../qualidade/aprendizado.js';
import { varianteDe } from './escritor-modelo.js';
import { situacaoPais } from '../regras/paises.js';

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
  return {
    versao: 1,
    variante: varianteDe(lead.id),
    lead: { empresa: lead.empresa, dominio: lead.dominio, cidade: lead.cidade, regiao: lead.regiao, pais: lead.pais, idioma: lead.idioma, nicho: lead.nicho, contatoNome: lead.contatoNome || null },
    remetente: { nome: config.remetente.nome, apresentacao: config.remetente.apresentacao[lead.idioma], servico: config.remetente.servico[lead.idioma] },
    provas,
    regras: [
      'Cada frase factual (tipo "fato" ou "forca") leva em "provaIds" o id da prova que a sustenta. Sem prova, não escreva a frase.',
      'Cite só o que está nas provas. Números só se aparecerem na prova.',
      'Sem preço, desconto, grátis, prazo, garantia ou promessa de clientes, ranking, velocidade ou resultado.',
      'Sem SEO, Google Ads ou velocidade: não foram verificados.',
      'Uma pergunta só, no fim, pedindo permissão para mandar um plano curto por escrito.',
      'Assinatura: use exatamente as linhas "{{remetente_email}}" e "{{endereco_postal}}" (tipo "assinatura"); a ferramenta preenche.',
      'Última frase: a linha de recusa do idioma (tipo "recusa").',
      situacaoPais(lead.pais, config.regras.paisesLiberados).liberado ? 'País liberado.' : 'Atenção: país bloqueado; o rascunho não poderá ser aprovado.',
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
