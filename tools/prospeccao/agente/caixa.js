// Caixa de entrada do número da Meta (o chip do agente, que não fica em nenhum app): junta as conversas dos leads,
// as da demonstração e as de quem escreveu fora da prospecção, e manda a resposta do Gabriel pelo número,
// sempre dentro das 24 horas da última mensagem da pessoa (regra da Meta). Só texto.
// Serve à tela /conversas da ferramenta e à resposta pelo Telegram: os dois gravam no mesmo lugar.
import { Colecao } from '../nucleo/armazenamento.js';
import * as wa from './whatsapp.js';
import * as cad from '../atendente/cadastro.js';

export const JANELA_MS = 24 * 3600_000;
/** Porta do agente (127.0.0.1). Fica aqui para a tela e o agente usarem a mesma. */
export const PORTA_AGENTE = 4320;
export const LIMITE_TEXTO = 4096;

const digitos = (s) => String(s || '').replace(/\D/g, '');
const chaveNum = (n) => { let d = digitos(n); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); return d.length >= 10 ? `${d.slice(0, 2)}${d.slice(-8)}` : d; };
const mesmo = (a, b) => Boolean(digitos(a)) && chaveNum(a) === chaveNum(b);

/** As três fontes do número: leads (agente), demonstração e quem não é lead ("outros"). */
export function colecoes(ws) {
  return {
    agente: new Colecao(ws.pasta, 'agente-conversas', 'conv', ws.relogio),
    demo: new Colecao(cad.pastaDoCliente(ws, 'demo'), 'conversas', 'conv', ws.relogio),
    outros: new Colecao(ws.pasta, 'agente-outros', 'conv', ws.relogio),
  };
}

// Quem falou, nas palavras de cada fonte → pessoa, robô ou você.
const QUEM = {
  agente: { ela: 'pessoa', agente: 'robo', gabriel: 'voce' },
  demo: { cliente: 'pessoa', atendente: 'robo', dono: 'voce', gabriel: 'voce' },
  outros: { pessoa: 'pessoa', voce: 'voce' },
};
// Como a resposta do Gabriel é gravada em cada fonte.
const DE_VOCE = { agente: 'gabriel', demo: 'gabriel', outros: 'voce' };

function situacao(fonte, c) {
  if (fonte === 'agente') return c.etapa === 'encerrada' ? { rotulo: 'encerrada', tipo: 'neutro' } : c.etapa === 'com-gabriel' ? { rotulo: 'com você', tipo: 'atencao' } : { rotulo: 'agente atendendo', tipo: 'automatico' };
  if (fonte === 'demo') return c.etapa === 'encerrada' ? { rotulo: 'saiu da demonstração', tipo: 'neutro' } : c.etapa === 'com-dono' ? { rotulo: 'demonstração · com você', tipo: 'atencao' } : { rotulo: 'demonstração', tipo: 'automatico' };
  return { rotulo: c.motivo === 'fora-da-sequencia' ? 'lead parado: só você responde' : 'fora da prospecção: só você responde', tipo: 'atencao' };
}

function normalizar(ws, fonte, c) {
  const lead = c.leadId ? ws.leads.obter(c.leadId) : null;
  const historico = (c.historico || []).map((h) => ({ quem: QUEM[fonte][h.de] || 'robo', texto: String(h.texto || ''), em: h.em }));
  const daPessoa = [...historico].reverse().find((h) => h.quem === 'pessoa');
  const ultimaPessoaMs = daPessoa ? Date.parse(daPessoa.em) || 0 : 0;
  const nomeLead = lead ? lead.contatoNome || lead.nome || lead.empresa || '' : '';
  const nome = c.teste ? 'Teste (o seu número)' : nomeLead || c.nome || `+${digitos(c.numero)}`;
  return {
    chave: `${fonte}:${c.id}`,
    fonte,
    id: c.id,
    numero: digitos(c.numero),
    nome,
    cidade: lead?.cidade ? String(lead.cidade).split(/[-,/]/)[0].trim() : '',
    nicho: lead?.nicho || '',
    leadId: c.leadId || null,
    teste: Boolean(c.teste),
    etapa: c.etapa || '',
    situacao: situacao(fonte, c),
    historico,
    ultimaEm: historico.at(-1)?.em || c.atualizadoEm || c.criadoEm || '',
    janelaAte: ultimaPessoaMs ? ultimaPessoaMs + JANELA_MS : 0,
  };
}

/** Todas as conversas do número, da mais recente para a mais antiga. */
export function listar(ws) {
  const cols = colecoes(ws);
  const todas = [];
  for (const fonte of ['agente', 'demo', 'outros']) {
    for (const c of cols[fonte].todos()) if ((c.historico || []).length) todas.push(normalizar(ws, fonte, c));
  }
  return todas.sort((a, b) => String(b.ultimaEm).localeCompare(String(a.ultimaEm)));
}

export function obter(ws, chave) {
  const [fonte, id] = String(chave || '').split(':');
  const col = colecoes(ws)[fonte];
  const c = col ? col.obter(id) : null;
  return c ? normalizar(ws, fonte, c) : null;
}

/** A conversa daquele número (leads primeiro, depois quem não é lead). */
export function acharPorNumero(ws, numero, fontes = ['agente', 'outros']) {
  const cols = colecoes(ws);
  for (const fonte of fontes) {
    const c = cols[fonte].todos().find((x) => mesmo(x.numero, numero));
    if (c) return normalizar(ws, fonte, c);
  }
  return null;
}

/**
 * Guarda a mensagem de quem o agente não responde (não é lead, ou o lead recusou/foi descartado),
 * para ela aparecer na caixa e o Gabriel responder. `motivo`: fora-da-prospeccao | fora-da-sequencia.
 */
export function registrarOutro(ws, m, { motivo = 'fora-da-prospeccao', leadId = null } = {}) {
  const col = colecoes(ws).outros;
  const em = new Date(ws.relogio()).toISOString();
  const recebida = { de: 'pessoa', texto: m.texto || `(${m.tipo || 'mensagem'})`, em };
  const c = col.todos().find((x) => mesmo(x.numero, m.de));
  if (c) {
    if ((c.vistos || []).includes(m.id)) return c;
    return col.atualizar(c.id, (x) => ({ ...x, motivo, leadId: leadId || x.leadId || null, nome: m.nome || x.nome || '', vistos: [...(x.vistos || []), m.id].filter(Boolean).slice(-50), historico: [...(x.historico || []), recebida] }));
  }
  return col.inserir({ numero: digitos(m.de), nome: m.nome || '', motivo, leadId, vistos: [m.id].filter(Boolean), historico: [recebida] });
}

/** Erro com um código, para quem chama escolher a frase (tela ou Telegram). */
function falha(codigo, mensagem) { const e = new Error(mensagem); e.codigo = codigo; return e; }

/**
 * Manda a resposta do Gabriel pelo número da Meta e grava na conversa.
 * Na conversa de lead, o agente para (etapa "com-gabriel"); na demonstração, o atendente fica quieto por 12 horas.
 * enviar(para, texto): o agente passa o canal dele. Sem enviar, no canal do aparelho conectado (agenteCanal 'web'),
 * a tela pede ao processo do agente, que é quem está conectado ao WhatsApp; na API da Meta, manda direto.
 * @param {{buscar?:Function, origem?:'caixa'|'telegram', enviar?:Function}} opcoes
 */
export async function responder(ws, chave, texto, { buscar = fetch, origem = 'caixa', enviar = null } = {}) {
  const t = String(texto || '').trim();
  if (!t) throw falha('vazio', 'Escreva a mensagem antes de enviar.');
  if (t.length > LIMITE_TEXTO) throw falha('longo', `A mensagem passou de ${LIMITE_TEXTO} caracteres, o limite do WhatsApp.`);
  const conv = obter(ws, chave);
  if (!conv) throw falha('sem-conversa', 'Conversa não encontrada.');
  if (!conv.janelaAte) throw falha('sem-mensagem', 'A pessoa ainda não escreveu: pela API, só dá para responder quem escreveu antes.');
  if (ws.relogio() > conv.janelaAte) throw falha('fora-da-janela', 'Já passaram 24 horas da última mensagem da pessoa: a Meta só deixa responder dentro desse prazo (fora dele, só com modelo aprovado e pago). Não enviei.');
  const p = ws.privado();
  if (!enviar && p.agenteCanal === 'web') return pedirAoAgente(p, chave, t, buscar);
  if (!enviar && (!p.agenteToken || !p.agenteNumeroId)) throw falha('sem-token', 'Falta o token ou o ID do número em Configurações → Agente que responde.');
  const para = conv.teste ? p.agenteTesteNumero : conv.numero;
  try {
    if (enviar) await enviar(para, t);
    else await wa.enviarTexto({ token: p.agenteToken, numeroId: p.agenteNumeroId, para, texto: t }, { buscar });
  } catch (e) { throw falha('envio', e.message); }

  const em = new Date(ws.relogio()).toISOString();
  const linha = { de: DE_VOCE[conv.fonte], texto: t, em };
  const col = colecoes(ws)[conv.fonte];
  col.atualizar(conv.id, (x) => {
    const base = { ...x, historico: [...(x.historico || []), linha] };
    if (conv.fonte === 'agente') return { ...base, etapa: x.etapa === 'encerrada' ? 'encerrada' : 'com-gabriel' };
    if (conv.fonte === 'demo') return { ...base, etapa: x.etapa === 'encerrada' ? 'encerrada' : 'com-dono', passouEm: x.passouEm || em, ultimaDoDono: em };
    return base;
  });
  ws.registro.anotar({ acao: `gabriel-respondeu-pel${origem === 'telegram' ? 'o-telegram' : 'a-caixa'}`, regra: 'nada-sai-sem-o-gabriel', ator: 'gabriel', alvo: conv.leadId || conv.fonte, detalhe: { caracteres: t.length } });
  return { ok: true, para, chave: conv.chave };
}

/** No canal do aparelho conectado, quem fala com o WhatsApp é o processo do agente: a tela pede a ele (só local). */
async function pedirAoAgente(p, chave, texto, buscar) {
  let r;
  try {
    r = await buscar(`http://127.0.0.1:${PORTA_AGENTE}/interno/enviar`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gb-interno': String(p.agenteVerifyToken || '') }, body: JSON.stringify({ chave, texto }) });
  } catch { throw falha('agente-desligado', 'O agente não está rodando, então não há como mandar pelo número dele. Ligue o agente (a tarefa do Windows religa em até 15 minutos) ou responda pelo celular.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw falha(j.codigo || 'envio', j.erro || `O agente recusou o envio (HTTP ${r.status}).`);
  return j;
}