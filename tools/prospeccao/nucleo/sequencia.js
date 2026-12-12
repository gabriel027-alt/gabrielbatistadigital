// Sequência de toques depois do primeiro WhatsApp (dia 0):
//   dia 2: a prévia da página; dia 4: ligação de 2 minutos para a recepção;
//   dia 7: o lembrete único (já existente). Qualquer resposta para a sequência.
// Nada é enviado sozinho: a ferramenta só lembra e deixa o texto pronto.

const DIA = 24 * 60 * 60 * 1000;

export const TOQUES = [
  {
    tipo: 'previa', dia: 2, titulo: 'Mandar a prévia da página',
    texto: 'Montei uma prévia de como ficaria uma página sua, com o que já está no seu Instagram. É assim que ela apareceria para quem pesquisa no Google. O que achou?',
    textoRecepcao: 'Para facilitar, montei uma prévia de como ficaria a página da {nome}. Consegue mostrar para ela?',
  },
  {
    tipo: 'ligacao', dia: 4, titulo: 'Ligar para a recepção (2 minutos)',
    texto: 'Oi, tudo bem? Aqui é o Gabriel, eu mandei uma mensagem no WhatsApp de vocês esta semana, sobre a página da {nome} no Google. Só queria confirmar se chegou até ela. Qual o melhor horário para eu falar dois minutinhos com ela?',
  },
];

/** Lead que está na sequência: WhatsApp enviado e sem resposta registrada. */
export function naSequencia(lead) {
  return lead.canal === 'whatsapp' && lead.estado === 'enviado' && !lead.resultado && Boolean(lead.enviadoEm);
}

/** O toque que está devido agora (o mais antigo ainda não feito), ou null. */
export function toqueDevido(lead, agora = Date.now()) {
  if (!naSequencia(lead)) return null;
  const dias = Math.floor((agora - Date.parse(lead.enviadoEm)) / DIA);
  const feitos = new Set((lead.toques || []).map((t) => t.tipo));
  const t = TOQUES.find((x) => dias >= x.dia && !feitos.has(x.tipo));
  if (!t) return null;
  const nome = lead.contatoNome || lead.empresa || 'doutora';
  const preencher = (s) => s && s.replaceAll('{nome}', nome);
  return { ...t, dias, texto: preencher(t.texto), textoRecepcao: preencher(t.textoRecepcao) };
}

/** Marca um toque como feito (ou pulado). */
export function marcarToque(ws, leadId, tipo, { pulado = false, ator = 'usuario' } = {}) {
  if (!TOQUES.some((t) => t.tipo === tipo)) throw new Error('Toque desconhecido.');
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const toques = [...(lead.toques || []).filter((t) => t.tipo !== tipo), { tipo, data: new Date(ws.relogio()).toISOString(), ...(pulado ? { pulado: true } : {}) }];
  ws.leads.atualizar(leadId, { toques });
  ws.registro.anotar({ acao: pulado ? 'toque-pulado' : 'toque-feito', regra: 'sequencia-de-toques', ator, alvo: leadId, detalhe: { tipo } });
  return toques;
}
