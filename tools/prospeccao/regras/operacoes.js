import { Supressao } from './supressao.js';
import { comTrava } from '../nucleo/armazenamento.js';
import { filtrarLiberaveis } from './paises.js';
import { LIMITE_MAXIMO } from './limite.js';
import { LIMITE_WHATSAPP_MAXIMO } from './whatsapp.js';

export const RESULTADOS = {
  yes: 'Respondeu "yes"',
  outra: 'Respondeu outra coisa',
  no: 'Respondeu "no"',
  devolvido: 'Devolvido (bounce)',
  spam: 'Marcou como spam / reclamou',
};

export function pausar(ws, motivo, ator = 'usuario') {
  ws.alterarConfig((c) => { c.regras.pausado = true; c.regras.pausaMotivo = motivo; });
  ws.registro.anotar({ acao: 'pausado', regra: ator === 'sistema' ? 'pausa-automatica-por-risco' : 'pausar-tudo', ator, detalhe: { motivo } });
}

export function retomar(ws, ator = 'usuario') {
  ws.alterarConfig((c) => { c.regras.pausado = false; c.regras.pausaMotivo = null; });
  ws.registro.anotar({ acao: 'retomado', regra: 'pausar-tudo', ator });
}

/** Pausa automática por risco: devoluções em 7 dias acima do limite ou qualquer reclamação de spam. */
export function avaliarRiscos(ws) {
  const c = ws.config();
  if (c.regras.pausado) return null;
  const seteDias = ws.relogio() - 7 * 86400000;
  const recentes = ws.leads.filtrar((l) => l.resultado && Date.parse(l.resultado.data) >= seteDias);
  const devolvidos = recentes.filter((l) => l.resultado.tipo === 'devolvido').length;
  const spam = recentes.filter((l) => l.resultado.tipo === 'spam').length;
  let motivo = null;
  if (spam > 0) motivo = `${spam} reclamação(ões) de spam nos últimos 7 dias`;
  else if (devolvidos >= c.regras.limiteDevolucoes) motivo = `${devolvidos} devoluções nos últimos 7 dias (limite ${c.regras.limiteDevolucoes})`;
  if (motivo) pausar(ws, motivo, 'sistema');
  return motivo;
}

export function cancelarFila(ws, filaId, ator = 'usuario') {
  const item = ws.fila.obter(filaId);
  if (!item || item.estado !== 'agendado') throw new Error('item não está agendado');
  ws.fila.atualizar(filaId, { estado: 'cancelado' });
  ws.rascunhos.atualizar(item.rascunhoId, { estado: 'pronto' });
  ws.leads.atualizar(item.leadId, { estado: 'rascunho' });
  ws.registro.anotar({ acao: 'cancelado', regra: 'fila-enviando-em-breve', ator, alvo: filaId });
}

/** O usuário confirma que enviou pelo Gmail (fase 1 não envia nada sozinha). */
export function marcarEnviado(ws, filaId, ator = 'usuario') {
  const item = ws.fila.obter(filaId);
  if (!item || item.estado !== 'agendado') throw new Error('item não está agendado');
  const agora = new Date(ws.relogio()).toISOString();
  ws.fila.atualizar(filaId, { estado: 'enviado', enviadoEm: agora });
  ws.rascunhos.atualizar(item.rascunhoId, { estado: 'enviado' });
  ws.leads.atualizar(item.leadId, { estado: 'enviado', enviadoEm: agora });
  ws.registro.anotar({ acao: 'enviado-pelo-usuario', regra: 'primeiro-contato-com-aprovacao', ator, alvo: filaId, detalhe: { canal: 'gmail-manual' } });
}

/** Resultado de um lead. "no" e "spam" entram na supressão permanente na hora. */
export function registrarResultado(ws, leadId, tipo, nota = '', ator = 'usuario') {
  if (!RESULTADOS[tipo]) throw new Error(`resultado inválido: ${tipo}`);
  const lead = ws.leads.obter(leadId);
  const data = new Date(ws.relogio()).toISOString();
  ws.leads.atualizar(leadId, { resultado: { tipo, nota, data }, estado: tipo === 'yes' ? 'yes' : tipo === 'no' || tipo === 'spam' ? 'recusou' : 'respondeu' });
  ws.registro.anotar({ acao: 'resultado', regra: 'registro-manual', ator, alvo: leadId, detalhe: { tipo } });
  if (tipo === 'no' || tipo === 'spam') {
    const s = new Supressao(ws.pasta, ws.relogio);
    for (const email of lead.emails || []) s.adicionar(email, `respondeu ${tipo}`, ator);
    if (lead.whatsapp?.numero) s.adicionar(Supressao.valorTelefone(lead.whatsapp.numero), `respondeu ${tipo} (WhatsApp)`, ator);
    if (lead.dominio) s.adicionar(`@${lead.dominio}`, `respondeu ${tipo} (domínio do site)`, ator);
    ws.registro.anotar({ acao: 'suprimido', regra: 'quem-disse-no-nunca-mais', ator: 'sistema', alvo: leadId });
  }
  return avaliarRiscos(ws);
}

/**
 * Conferência humana de um achado: o usuário olhou o recorte da captura e confirma que é verdade.
 * O portão de prova garante que a frase bate com a prova; só um humano garante que a prova está certa.
 */
export function conferirProva(ws, provaId, conferida = true, ator = 'usuario') {
  const p = ws.provas.obter(provaId);
  if (!p) throw new Error('prova não encontrada');
  ws.provas.atualizar(provaId, { conferida: Boolean(conferida), conferidaEm: conferida ? new Date(ws.relogio()).toISOString() : null });
  ws.registro.anotar({ acao: conferida ? 'prova-conferida' : 'prova-contestada', regra: 'conferencia-na-captura', ator, alvo: p.leadId, detalhe: { provaId, codigo: p.codigo } });
}

/** O usuário confirma (ou corrige) o nome da empresa. */
export function confirmarNome(ws, leadId, nome, ator = 'usuario') {
  const limpo = String(nome || '').replace(/\s+/g, ' ').trim();
  if (limpo.length < 2 || limpo.length > 80) throw new Error('Nome da empresa precisa ter de 2 a 80 caracteres.');
  const antes = ws.leads.obter(leadId).empresa;
  ws.leads.atualizar(leadId, { empresa: limpo, empresaFonte: 'conferido por você', empresaConfianca: 'alta', empresaConferida: true });
  ws.registro.anotar({ acao: 'nome-conferido', regra: 'nome-da-empresa', ator, alvo: leadId, detalhe: { antes, depois: limpo } });
}

/** Mudanças de configuração com limites e registro. */
export function salvarRegras(ws, mudancas, ator = 'usuario') {
  return comTrava(ws.pasta, () => salvarRegrasSemTrava(ws, mudancas, ator));
}

function salvarRegrasSemTrava(ws, mudancas, ator) {
  const c = ws.config();
  const antes = structuredClone(c.regras);
  if (mudancas.limiteDiario !== undefined) {
    const n = Math.floor(Number(mudancas.limiteDiario));
    if (!Number.isFinite(n) || n < 0 || n > LIMITE_MAXIMO) throw new Error(`Limite diário precisa ficar entre 0 e ${LIMITE_MAXIMO}.`);
    c.regras.limiteDiario = n;
  }
  if (mudancas.ensaio !== undefined) c.regras.ensaio = Boolean(mudancas.ensaio);
  if (mudancas.paisesLiberados) {
    const novos = filtrarLiberaveis(mudancas.paisesLiberados);
    // Regra nova volta ao modo de ensaio: primeiro mostra o que faria.
    if (novos.some((p) => !antes.paisesLiberados.includes(p))) c.regras.ensaio = true;
    c.regras.paisesLiberados = novos;
  }
  if (mudancas.limiteDiarioWhatsapp !== undefined) {
    const n = Math.floor(Number(mudancas.limiteDiarioWhatsapp));
    if (!Number.isFinite(n) || n < 0 || n > LIMITE_WHATSAPP_MAXIMO) throw new Error(`Limite diário do WhatsApp precisa ficar entre 0 e ${LIMITE_WHATSAPP_MAXIMO}. Comece com 5 e suba aos poucos.`);
    c.regras.limiteDiarioWhatsapp = n;
  }
  if (mudancas.paisesLiberadosWhatsapp) {
    const novos = filtrarLiberaveis(mudancas.paisesLiberadosWhatsapp, 'whatsapp');
    if (novos.some((p) => !(antes.paisesLiberadosWhatsapp || []).includes(p))) c.regras.ensaio = true;
    c.regras.paisesLiberadosWhatsapp = novos;
  }
  for (const campo of ['janelaEnvio', 'horarioSilencio']) {
    if (mudancas[campo]) {
      for (const k of ['inicio', 'fim']) {
        if (mudancas[campo][k] && !/^\d{2}:\d{2}$/.test(mudancas[campo][k])) throw new Error('Horário no formato HH:MM.');
      }
      c.regras[campo] = { ...c.regras[campo], ...mudancas[campo] };
    }
  }
  ws.salvarConfig(c);
  ws.registro.anotar({ acao: 'regras-alteradas', regra: 'configuracoes', ator, detalhe: { antes, depois: c.regras } });
  return c;
}
