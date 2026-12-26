import { Colecao, lerLinhas } from '../nucleo/armazenamento.js';
import path from 'node:path';
import { dataLocal, partesLocais } from '../regras/agenda.js';
import { limiteEfetivo } from '../regras/limite.js';
import { etapaDe, DIA } from '../funil/funil.js';
import { toqueDevido, conversaPendente } from '../nucleo/sequencia.js';
import { painelRetornos, trilhaDe, diaDe } from '../nucleo/retorno.js';
import { calcularMetricas } from '../metricas/metricas.js';
import { configRodada, situacaoRotacao } from '../rodada/rodada.js';

/**
 * Pulso: a consciência da operação inteira, num lugar só.
 * Lê tudo (leads, fila, rascunhos, rodadas, registro) e devolve:
 *   metas      o que era para fazer hoje e quanto já foi feito;
 *   alertas    o que precisa de você, por prioridade de dor:
 *                1 agora   dinheiro na mesa (lead respondeu, lembrete vencido, envio atrasado, rodada que falhou);
 *                2 hoje    trabalho parado (aprovar, conferir, escrever, rotação, rodada que não rodou);
 *                3 melhoria o que os números dizem para mudar (descarte alto, resposta baixa, textos muito editados);
 *   operacao   o rendimento (funil, envios, respostas, rodadas, qualificação).
 * Só lê: nada muda de estado aqui.
 */

export const METAS_PADRAO = { enviosWhatsapp: 3, perfisConferidos: 10, aprovacaoZerada: true };
export const AVISOS_PADRAO = { manha: '08:30', fimDoDia: '18:00', diasUteis: true, urgencias: true, canais: { windows: true, email: false, telegram: false } };

export function configPulso(config = {}) {
  return {
    metas: { ...METAS_PADRAO, ...(config.metas || {}) },
    avisos: { ...AVISOS_PADRAO, ...(config.avisos || {}), canais: { ...AVISOS_PADRAO.canais, ...(config.avisos?.canais || {}) } },
  };
}

const horas = (ms) => Math.max(0, Math.floor(ms / 3600000));
const diasDe = (ms) => Math.max(0, Math.floor(ms / DIA));
const pct = (x) => `${Math.round(x * 100)}%`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Motivo de descarte dominante → o que mudar (a regra continua honesta: só muda a fonte ou a rotação). */
const MELHORIA_DESCARTE = [
  { re: /site bom/, texto: 'A rotação está achando clínicas com site bom. Dê prioridade às fontes de dor forte: perfis do Instagram sem site (Conferir à mão) e anúncios colados da Biblioteca.' },
  { re: /sem e-mail público/, texto: 'Muitos sites dos EUA não mostram e-mail. Vale trocar esses nichos/cidades por med spa e odontologia com formulário, ou reduzir o peso dos EUA na rotação até o e-mail render.' },
  { re: /sem WhatsApp público/, texto: 'Vários sites do Brasil sem WhatsApp à vista: esses podem virar leads pelo Instagram (o número costuma estar na bio).' },
  { re: /sem dor forte/, texto: 'Leads só com detalhes de aparência. Um anúncio conferido à mão com destino fraco transforma esses em leads quentes.' },
  { re: /site não abriu|bloqueou/, texto: 'Sites que não abriram ou bloquearam a visita: confira à mão os de nota alta antes de descartar de vez.' },
];

/**
 * @param {import('../nucleo/workspace.js').Workspace} ws
 * @param {number} [agora]
 */
export function montarPulso(ws, agora = ws.relogio()) {
  const config = ws.config();
  const fuso = config.fuso;
  const { metas } = configPulso(config);
  const hoje = dataLocal(agora, fuso);
  const ehHoje = (iso) => iso && dataLocal(Date.parse(iso), fuso) === hoje;
  const leads = ws.leads.todos();
  const fila = ws.fila.todos();
  const rascunhos = ws.rascunhos.todos();
  const registro = ws.registro.ler();
  const rodadas = new Colecao(ws.pasta, 'rodadas', 'rod', ws.relogio).todos();

  // ---------- metas do dia ----------
  const limWhats = limiteEfetivo(config, 'whatsapp');
  const whatsLiberado = (config.regras?.paisesLiberadosWhatsapp || []).length > 0 && limWhats > 0;
  const enviadosWhatsHoje = fila.filter((f) => !f.ensaio && f.estado === 'enviado' && (f.canal || 'email') === 'whatsapp' && ehHoje(f.enviadoEm)).length;
  const conferidosHoje = new Set(registro.filter((r) => r.acao === 'instagram-conferido' && ehHoje(r.data)).map((r) => r.alvo)).size;
  const prontos = rascunhos.filter((r) => r.estado === 'pronto' && leads.some((l) => l.id === r.leadId && l.estado !== 'descartado'));
  const aConferir = leads.filter((l) => l.estado === 'conferir');
  const metaEnvios = whatsLiberado ? Math.min(metas.enviosWhatsapp, limWhats) : 0;
  const metaConferir = Math.min(metas.perfisConferidos, conferidosHoje + aConferir.length);
  const lista = [
    {
      id: 'envios', rotulo: 'Envios pelo chip', feito: enviadosWhatsHoje, meta: metaEnvios,
      nota: whatsLiberado ? `limite de hoje: ${limWhats}` : 'WhatsApp ainda não liberado para o Brasil em Configurações',
    },
    { id: 'conferir', rotulo: 'Perfis do Instagram conferidos', feito: conferidosHoje, meta: metaConferir, nota: aConferir.length ? `${aConferir.length} na fila` : 'fila vazia' },
  ];
  if (metas.aprovacaoZerada) lista.push({ id: 'aprovar', rotulo: 'Fila de aprovação zerada', feito: prontos.length ? 0 : 1, meta: 1, nota: prontos.length ? `${plural(prontos.length, 'mensagem pronta', 'mensagens prontas')} esperando` : 'nada esperando' });
  for (const m of lista) m.ok = m.feito >= m.meta;
  const metasCumpridas = lista.filter((m) => m.meta > 0 && m.ok).length;
  const metasValidas = lista.filter((m) => m.meta > 0).length;

  // ---------- alertas ----------
  const alertas = [];
  const add = (prioridade, chave, titulo, detalhe, link = '/') => alertas.push({ prioridade, chave, titulo, detalhe, link });

  // Cadência de retorno (26/12): um alerta só com todos os de hoje, para não encher o Telegram.
  const ret = painelRetornos(ws, agora);
  if (ret.hoje.length) add(1, `retornos:${diaDe(agora)}`, `Retornos de hoje: ${ret.hoje.length}`, `Quem já recebeu mensagem e espera o próximo passo: ${ret.hoje.slice(0, 4).map((x) => x.lead.empresa).join(', ')}${ret.hoje.length > 4 ? '…' : ''}. Os textos estão prontos na Fila do dia.`, '/fila-do-dia#t-fd-ret');
  if (ret.semEtapa.length) add(2, `sem-etapa:${diaDe(agora)}`, `${ret.semEtapa.length} conversa${ret.semEtapa.length > 1 ? 's' : ''} parada${ret.semEtapa.length > 1 ? 's' : ''} sem etapa`, 'Responderam e pararam. Diga na Fila do dia qual foi a sua última mensagem, que a ferramenta marca o retorno.', '/fila-do-dia#t-fd-etapa');
  const hojeDia = diaDe(agora);
  for (const l of leads) {
    const etapa = etapaDe(l, agora);
    const naCadencia = Boolean(trilhaDe(l, hojeDia));
    if (etapa === 'respondeu' && l.resultado?.data) {
      const h = horas(agora - Date.parse(l.resultado.data));
      add(1, `resposta:${l.id}:${l.resultado.data}`, `${l.empresa} respondeu${l.resultado.tipo === 'yes' ? ' que quer' : ''}`, `Registrado há ${h ? `${h}h` : 'menos de 1h'}. ${l.resultado.tipo === 'yes' ? 'Prepare o plano por escrito.' : 'Responda a pergunta.'}`, `/lead/${l.id}`);
    }
    const toque = naCadencia ? null : toqueDevido(l, agora);
    if (toque) add(1, `toque:${l.id}:${toque.tipo}`, `Hoje: ${toque.titulo.toLowerCase()} · ${l.empresa}`, toque.recepcao ? 'A recepção disse que ia repassar e a doutora não voltou. O roteiro está pronto no lead.' : `Dia ${toque.dias} sem resposta. O texto está pronto no lead.`, `/lead/${l.id}#toque`);
    if (conversaPendente(l)) add(1, `conversa:${l.id}`, `Conversa marcada: ${l.empresa}`, `Combinado: ${l.conversaMarcada.quando}. Abra o Diagnóstico antes de ligar.`, `/lead/${l.id}`);
    if (etapa === 'lembrete' && !naCadencia) add(1, `lembrete:${l.id}`, `Lembrete vencido: ${l.empresa}`, `Enviado há ${diasDe(agora - Date.parse(l.enviadoEm))} dias, sem resposta. Um lembrete curto (no máximo um).`, `/lead/${l.id}`);
  }
  for (const f of fila.filter((x) => x.estado === 'agendado' && Date.parse(x.agendadoPara) <= agora)) {
    const l = leads.find((x) => x.id === f.leadId);
    if (l) add(1, `enviar:${f.id}`, `Pronto para enviar: ${l.empresa}`, `Aprovado e no horário. Envie ${(f.canal || 'email') === 'whatsapp' ? 'pelo WhatsApp do chip' : 'pelo Gmail'} e marque "Já enviei".`, '/fila-do-dia');
  }
  for (const r of rodadas.filter((x) => x.estado === 'falhou' && agora - Date.parse(x.fim || x.inicio) < 2 * DIA)) {
    add(1, `rodada:${r.id}`, 'Uma rodada automática falhou', `${r.chave}: ${String(r.erro || 'erro sem detalhe').slice(0, 140)}. Veja rodadas.log.`, '/registro');
  }

  if (prontos.length) {
    const velha = Math.max(...prontos.map((r) => agora - Date.parse(r.criadoEm)));
    add(2, `aprovar:${hoje}`, `${plural(prontos.length, 'mensagem pronta', 'mensagens prontas')} para aprovar`, `A mais antiga espera há ${diasDe(velha)} dia(s). Cada uma parada é um lead esfriando.`, '/fila-do-dia');
  }
  if (aConferir.length) add(2, `conferir:${hoje}`, `${plural(aConferir.length, 'perfil', 'perfis')} do Instagram para conferir`, 'Quem não tem site vira lead forte. Cole o texto do perfil (Ctrl+A, Ctrl+C) no lead.', '/fila-do-dia');
  const semRascunho = leads.filter((l) => l.estado === 'analisado');
  if (semRascunho.length) add(2, `escrever:${hoje}`, `${plural(semRascunho.length, 'lead bom', 'leads bons')} sem mensagem`, 'O modelo escreve na hora, sem gastar tokens.', '/fila-do-dia');
  const rot = situacaoRotacao(configRodada(config), fuso);
  if (rot.estado === 'aguardando') add(2, `rotacao:${hoje}`, 'Rotação nova aguardando sua aprovação', 'Até aprovar, a rodada só mede de novo a fila.', '/configuracoes#rodada');
  if (config.regras?.pausado) add(2, `pausa:${hoje}`, 'A ferramenta está pausada', config.regras.pausaMotivo || 'Pausada por você.', '/');
  const p = partesLocais(agora, fuso);
  const diaUtil = !['Sat', 'Sun'].includes(p.diaSemana);
  if (diaUtil && p.hora >= 10 && !rodadas.some((r) => r.estado === 'ok' && ehHoje(r.fim || r.inicio))) {
    add(2, `sem-rodada:${hoje}`, 'Nenhuma rodada automática rodou hoje', 'O agente agendado (9h, 13h, 17h) depende do app Claude aberto. Rode à mão: npm.cmd run prospeccao:rodada', '/registro');
  }

  // ---------- rendimento e melhorias (últimos 7 e 14 dias) ----------
  const m7 = calcularMetricas(ws, { desde: agora - 7 * DIA, ate: agora + 1 });
  const mTudo = calcularMetricas(ws, {});
  const resumos = lerLinhas(path.join(ws.pasta, 'rodadas-resumo.jsonl')).filter((r) => agora - Date.parse(r.data) < 14 * DIA);
  const novos14 = resumos.reduce((s, r) => s + (r.novos?.length || 0), 0);
  const descartados14 = resumos.reduce((s, r) => s + (r.descartados?.length || 0), 0);
  const rascunhos14 = resumos.reduce((s, r) => s + (r.rascunhos?.length || 0), 0);
  const recentes = leads.filter((l) => agora - Date.parse(l.criadoEm) < 14 * DIA);
  const descRecentes = recentes.filter((l) => l.estado === 'descartado');
  const contagem = {};
  for (const l of descRecentes) {
    const k = (l.descarte?.motivo || 'sem motivo').replace(/^medido de novo:\s*/, '').replace(/\s*\(.*$/, '').replace(/:.*$/, '');
    contagem[k] = (contagem[k] || 0) + 1;
  }
  const motivos = Object.entries(contagem).sort((a, b) => b[1] - a[1]);
  if (recentes.length >= 15 && descRecentes.length / recentes.length >= 0.7) {
    const [motivo, n] = motivos[0];
    const dica = MELHORIA_DESCARTE.find((d) => d.re.test(motivo));
    add(3, 'melhoria:descarte', `${pct(descRecentes.length / recentes.length)} dos leads das últimas 2 semanas foram descartados`, `Motivo mais comum: "${motivo}" (${n}). ${dica ? dica.texto : ''}`.trim(), '/numeros');
  }
  if (mTudo.total.envios >= 10 && mTudo.total.respostas === 0) {
    add(3, 'melhoria:resposta', `${mTudo.total.envios} envios e nenhuma resposta`, 'Teste a outra variante da mensagem, troque o nicho ou a cidade, ou comece pelos leads com anúncio de destino fraco.', '/numeros');
  }
  if (m7.edicoesMedias > 3) add(3, 'melhoria:edicoes', 'Você está reescrevendo muito as mensagens', `Média de ${m7.edicoesMedias.toFixed(1)} edições por rascunho na semana: vale ajustar os modelos de texto.`, '/numeros');
  if (!m7.total.envios && prontos.length >= 3) add(3, 'melhoria:gargalo', 'O gargalo está na aprovação, não na busca', `Nenhum envio em 7 dias com ${prontos.length} mensagens prontas. Reserve 15 minutos fixos por dia para a Fila do dia.`, '/fila-do-dia');

  alertas.sort((a, b) => a.prioridade - b.prioridade);

  // ---------- funil ----------
  const etapas = {};
  for (const l of leads) { const e = etapaDe(l, agora); if (e) etapas[e] = (etapas[e] || 0) + 1; }
  const operacao = {
    leads: leads.length,
    ativos: leads.filter((l) => l.estado !== 'descartado').length,
    descartados: leads.filter((l) => l.estado === 'descartado').length,
    etapas,
    semana: { envios: m7.total.envios, respostas: m7.total.respostas, sim: m7.total.yes, taxaResposta: m7.total.taxaResposta },
    total: { envios: mTudo.total.envios, respostas: mTudo.total.respostas, sim: mTudo.total.yes },
    rodadas14: { feitas: resumos.length, novos: novos14, descartados: descartados14, rascunhos: rascunhos14, qualificacao: novos14 + descartados14 ? novos14 / (novos14 + descartados14) : null },
    motivosDescarte: motivos.slice(0, 4),
  };

  // Para o aviso da manhã: quem ligar e para quem gravar áudio hoje, pelo nome.
  const toques = leads.map((l) => ({ l, t: toqueDevido(l, agora) })).filter((x) => x.t)
    .map(({ l, t }) => ({ tipo: t.tipo, nome: l.contatoNome || l.empresa, recepcao: Boolean(t.recepcao) }));
  return { data: new Date(agora).toISOString(), hoje, metas: lista, metasCumpridas, metasValidas, alertas, operacao, toques };
}
