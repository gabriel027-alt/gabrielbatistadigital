// Sequência de toques depois do primeiro WhatsApp (dia 0):
//   dia 2: um projeto pronto do portfólio (o mais parecido com a área); dia 4: ligação de 2 minutos
//   para a recepção; dia 7: o lembrete único (já existente). Qualquer resposta para a sequência.
// Nada é enviado sozinho: a ferramenta só lembra e deixa o texto pronto.
// 14/12/2026: o Gabriel preferiu mandar um projeto dele, no padrão do design system, à prévia gerada.
import { areaDoNicho } from '../previa/modelo-clinica.js';

const DIA = 24 * 60 * 60 * 1000;

/**
 * O projeto público do portfólio mais parecido com a área do lead. Só os de lib/public-brand-sites.json estão no ar
 * (os demais modelos voltam para a home em produção): Aura (estética) e Cerne (implantes). Cirurgia usa a Aura.
 */
export const EXEMPLOS = {
  estetica: { url: 'https://www.gabrielbatistadigital.com.br/propostas/aura', area: 'clínica de estética' },
  odonto: { url: 'https://www.gabrielbatistadigital.com.br/modelos/implantes', area: 'clínica odontológica' },
  cirurgia: { url: 'https://www.gabrielbatistadigital.com.br/propostas/aura', area: 'clínica de estética' },
};

export const TOQUES = [
  {
    // O tipo continua 'previa' para valer o que já foi marcado como feito.
    tipo: 'previa', dia: 2, titulo: 'Mandar um projeto de exemplo',
    // 14/12/2026, regra do Gabriel: o exemplo mostra o nível, não é um molde. Cada clínica recebe um design novo,
    // criado do zero; nunca dizer que a página dela "segue esse padrão" nem chamar o modelo de cliente.
    texto: 'Para você ter uma ideia do nível, separei um projeto que eu criei para {area}: {exemplo} A sua não seria uma cópia: eu crio a página do zero, com a identidade, o nome e os procedimentos da sua clínica. O que achou?',
    textoRecepcao: 'Para facilitar, separei um projeto que eu criei para {area}: {exemplo} É para mostrar o nível do trabalho: a da {nome} seria criada do zero, com a identidade e os procedimentos dela. Consegue mostrar para ela?',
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
  const ex = EXEMPLOS[areaDoNicho(lead.nicho)] || EXEMPLOS.estetica;
  const preencher = (s) => s && s.replaceAll('{nome}', nome).replaceAll('{exemplo}', ex.url).replaceAll('{area}', ex.area);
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
