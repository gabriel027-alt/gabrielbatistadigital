import { listaDeVerificacao } from '../regras/checklist.js';
import { porPrioridade } from '../nucleo/prioridade.js';

/**
 * Funil: em que etapa cada lead está, há quantos dias, e qual a próxima ação.
 * Cartões só mudam de etapa pelas ações da tela do lead (aprovar, "Já enviei", registrar resposta),
 * com as mesmas conferências. Aqui nada muda estado: só lê.
 */
export const ETAPAS = [
  { id: 'conferir', rotulo: 'Conferir à mão' },
  { id: 'analisado', rotulo: 'Analisado' },
  { id: 'aprovado', rotulo: 'Aprovado' },
  { id: 'enviado', rotulo: 'Enviado' },
  { id: 'respondeu', rotulo: 'Respondeu' },
  { id: 'lembrete', rotulo: 'Lembrete devido' },
  { id: 'encerrado', rotulo: 'Encerrado' },
  { id: 'proposta', rotulo: 'Proposta', emBreve: true },
  { id: 'fechado', rotulo: 'Fechado', emBreve: true },
  { id: 'cliente', rotulo: 'Cliente', emBreve: true },
];

export const DIA = 86400000;
export const DIAS_LEMBRETE = 7;

const ROTULO_FALTA = {
  nome: 'conferir o nome da empresa',
  conferido: 'conferir captura',
  prova: 'corrigir frase sem prova',
  vicios: 'revisar o texto',
  idioma: 'revisar o idioma',
  recusa: 'pôr a linha de recusa',
  elogio: 'escrever o elogio',
  endereco: 'preencher endereço em Configurações',
  pais: 'país bloqueado',
  limite: 'limite do dia: amanhã',
  supressao: 'na lista de recusa',
  contato: 'sem e-mail',
  nivel: 'só você (preço/contrato)',
  pausa: 'ferramenta pausada',
};

/** Etapa do lead (ou null quando ele não entra no funil, como os descartados). */
export function etapaDe(lead, agora) {
  switch (lead.estado) {
    case 'conferir':
      return 'conferir';
    case 'analisado':
    case 'rascunho':
      return 'analisado';
    case 'aprovado':
      return 'aprovado';
    case 'enviado':
      return lead.enviadoEm && agora - Date.parse(lead.enviadoEm) >= DIAS_LEMBRETE * DIA ? 'lembrete' : 'enviado';
    case 'yes':
      return 'respondeu';
    case 'respondeu':
      return lead.resultado?.tipo === 'devolvido' ? 'encerrado' : 'respondeu';
    case 'recusou':
      return 'encerrado';
    default:
      return null;
  }
}

function desde(lead, etapa, ws) {
  if (etapa === 'aprovado') return ws.fila.filtrar((f) => f.leadId === lead.id && f.estado === 'agendado').at(-1)?.aprovadoEm;
  if (etapa === 'enviado') return lead.enviadoEm;
  if (etapa === 'lembrete') return lead.enviadoEm && new Date(Date.parse(lead.enviadoEm) + DIAS_LEMBRETE * DIA).toISOString();
  if (etapa === 'respondeu' || etapa === 'encerrado') return lead.resultado?.data;
  const r = lead.rascunhoId ? ws.rascunhos.obter(lead.rascunhoId) : null;
  return r?.estado === 'pronto' ? r.criadoEm : lead.criadoEm;
}

/**
 * Próxima ação do cartão. `acao` só é 'aprovar' quando a lista de verificação inteira passa
 * (o servidor confere de novo no clique); fora isso, o cartão só leva à tela do lead.
 * @returns {{texto:string, precisaDeMim:boolean, acao:null|{tipo:'aprovar', rascunhoId:string}, ancora?:string}}
 */
export function proximaAcao(ws, lead, etapa, agora) {
  if (etapa === 'conferir') return { texto: 'abrir o perfil no Instagram e anotar bio e link', precisaDeMim: true, acao: null, ancora: 'instagram' };
  if (etapa === 'analisado') {
    const r = lead.rascunhoId ? ws.rascunhos.obter(lead.rascunhoId) : null;
    if (!r || r.estado !== 'pronto') return { texto: 'escrever o rascunho', precisaDeMim: true, acao: null };
    let lista;
    try { lista = listaDeVerificacao(ws, r.id, agora); } catch { return { texto: 'abrir o lead', precisaDeMim: true, acao: null }; }
    if (lista.liberado) return { texto: lista.ensaio ? 'aprovar (ensaio)' : 'aprovar', precisaDeMim: true, acao: { tipo: 'aprovar', rascunhoId: r.id } };
    const falta = lista.itens.filter((i) => !i.ok).map((i) => ROTULO_FALTA[i.id] || i.rotulo);
    return { texto: falta[0], precisaDeMim: true, acao: null, faltam: falta };
  }
  if (etapa === 'aprovado') {
    const f = ws.fila.filtrar((x) => x.leadId === lead.id && x.estado === 'agendado').at(-1);
    const quando = f ? Date.parse(f.agendadoPara) : agora;
    const meio = (lead.canal || 'email') === 'whatsapp' ? 'pelo WhatsApp do chip' : 'pelo Gmail';
    return { texto: quando > agora ? 'enviar no horário de lá' : `enviar agora ${meio}`, precisaDeMim: quando <= agora, acao: null, ancora: 'enviar' };
  }
  if (etapa === 'enviado') {
    const faltam = Math.max(1, Math.ceil((Date.parse(lead.enviadoEm) + DIAS_LEMBRETE * DIA - agora) / DIA));
    return { texto: `lembrete em ${faltam} dia${faltam > 1 ? 's' : ''}, se não responder`, precisaDeMim: false, acao: null };
  }
  if (etapa === 'lembrete') return { texto: 'um lembrete curto (no máximo um)', precisaDeMim: true, acao: null };
  if (etapa === 'respondeu') {
    return lead.resultado?.tipo === 'yes'
      ? { texto: 'preparar o plano por escrito', precisaDeMim: true, acao: null }
      : { texto: 'responder a pergunta', precisaDeMim: true, acao: null };
  }
  return { texto: lead.resultado?.tipo === 'devolvido' ? 'e-mail devolvido' : 'recusou: nunca mais', precisaDeMim: false, acao: null };
}

export function filtrarLeads(leads, filtros = {}) {
  return leads.filter((l) => (!filtros.canal || (l.canal || 'email') === filtros.canal)
    && (!filtros.nicho || l.nicho === filtros.nicho)
    && (!filtros.cidade || l.cidade === filtros.cidade)
    && (!filtros.idioma || l.idioma === filtros.idioma));
}

/** Monta as colunas, os cartões, as contagens e a conversão enviado → respondeu → "yes". */
export function montarFunil(ws, filtros = {}, agora = ws.relogio()) {
  const todos = ws.leads.todos();
  const noFunil = todos.filter((l) => etapaDe(l, agora));
  const opcoes = {
    canal: [...new Set(noFunil.map((l) => l.canal || 'email'))].sort(),
    nicho: [...new Set(noFunil.map((l) => l.nicho).filter(Boolean))].sort(),
    cidade: [...new Set(noFunil.map((l) => l.cidade).filter(Boolean))].sort(),
    idioma: [...new Set(noFunil.map((l) => l.idioma).filter(Boolean))].sort(),
  };
  const colunas = Object.fromEntries(ETAPAS.map((e) => [e.id, []]));
  for (const lead of filtrarLeads(noFunil, filtros)) {
    const etapa = etapaDe(lead, agora);
    const inicio = desde(lead, etapa, ws);
    const proxima = proximaAcao(ws, lead, etapa, agora);
    if (filtros.precisa && !proxima.precisaDeMim) continue;
    colunas[etapa].push({ lead, etapa, dias: inicio ? Math.max(0, Math.floor((agora - Date.parse(inicio)) / DIA)) : 0, proxima, canal: lead.canal || 'email' });
  }
  for (const c of Object.values(colunas)) c.sort((a, b) => Number(b.proxima.precisaDeMim) - Number(a.proxima.precisaDeMim) || b.dias - a.dias);
  // Colunas de prospectar: anúncio do Meta primeiro, depois a nota (nucleo/prioridade.js).
  for (const id of ['conferir', 'analisado', 'aprovado']) colunas[id]?.sort((a, b) => porPrioridade(a.lead, b.lead) || b.dias - a.dias);
  const filtrados = filtrarLeads(noFunil, filtros);
  const enviados = filtrados.filter((l) => l.enviadoEm).length;
  const responderam = filtrados.filter((l) => ['yes', 'outra', 'no'].includes(l.resultado?.tipo)).length;
  const sim = filtrados.filter((l) => l.resultado?.tipo === 'yes').length;
  return { colunas, opcoes, conversao: { enviados, responderam, sim } };
}
