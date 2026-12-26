// Cadência de retorno (26/12/2026, pedido do Gabriel): ninguém que recebeu mensagem fica esquecido.
// Placar de 26/12: ~60 abordados, 20 responderam, nenhuma venda; 41 enviados sem retorno e 15 conversas paradas.
// Duas trilhas, contadas em DIAS ÚTEIS (feriado e fim de semana não gastam a cadência):
//   sem-resposta: mandou a 1ª mensagem e não teve resposta → prova do Google, áudio, encerramento.
//   parado: a pessoa respondeu e a conversa parou → o passo depende da etapa (repassar, google, prévia, preço).
// Calendário das festas: nada em 24/12, 25/12, 31/12 e 01/01. No recesso (26/12 a 03/01) só vão retornos de quem
// já conversou; quem nunca respondeu volta no primeiro dia útil depois do recesso, com "feliz ano novo".
// Um retorno por lead por dia. Nada sai sozinho: a ferramenta lembra e deixa o texto pronto.

const DIA = 24 * 60 * 60 * 1000;
const FUSO = 3 * 60 * 60 * 1000;

/** Feriados nacionais e vésperas de fim de ano (sem retorno). Conferir a lista do ano seguinte em dezembro. */
export const FERIADOS = new Set([
  '2026-12-24', '2026-12-25', '2026-12-31',
  '2027-01-01', '2027-02-08', '2027-02-09', '2027-03-26', '2027-04-21', '2027-05-01', '2027-05-27',
  '2027-09-07', '2027-10-12', '2027-11-02', '2027-11-15', '2027-11-20', '2027-12-24', '2027-12-25', '2027-12-31',
  '2028-01-01',
]);

/** Recesso de fim de ano: só retornos de conversa quente. */
export function noRecesso(dia) {
  const md = dia.slice(5);
  return md >= '12-26' || md <= '01-03';
}

/** Data de Brasília (AAAA-MM-DD) de um instante. */
export const diaDe = (ms) => new Date(ms - FUSO).toISOString().slice(0, 10);
const somarDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);

export function diaUtil(dia, { frio = false } = {}) {
  const sem = new Date(`${dia}T12:00:00Z`).getUTCDay();
  if (sem === 0 || sem === 6 || FERIADOS.has(dia)) return false;
  return !(frio && noRecesso(dia));
}

/** O n-ésimo dia útil depois de `dia` (n = 0: o próprio dia, se útil, ou o próximo útil). */
export function somarUteis(dia, n, opcoes = {}) {
  let d = dia;
  if (n === 0) { while (!diaUtil(d, opcoes)) d = somarDias(d, 1); return d; }
  let faltam = n;
  while (faltam > 0) { d = somarDias(d, 1); if (diaUtil(d, opcoes)) faltam -= 1; }
  return d;
}

/** Dias úteis entre dois dias (sem contar o primeiro). */
export function uteisEntre(de, ate) {
  let n = 0;
  for (let d = somarDias(de, 1); d <= ate; d = somarDias(d, 1)) if (diaUtil(d)) n += 1;
  return n;
}

export const ETAPAS = {
  repassar: 'A recepção ou o agente ia repassar',
  google: 'Perguntei se ela já pesquisou no Google',
  previa: 'Mandei a prévia',
  preco: 'Mandei o valor ou a proposta',
};

/** Passos de cada trilha: em quantos dias úteis depois da base e o que fazer. */
export const PASSOS = {
  'sem-resposta': [
    { id: 'google', uteis: 2, titulo: 'Mandar a prova do Google' },
    { id: 'audio', uteis: 5, titulo: 'Gravar um áudio de 30 segundos' },
    { id: 'fim', uteis: 9, titulo: 'Encerrar com a porta aberta' },
  ],
  retomada: [{ id: 'retomada', uteis: 0, titulo: 'Retomar depois das festas (uma vez só)' }],
  repassar: [
    { id: 'cobrar', uteis: 2, titulo: 'Perguntar se conseguiu repassar' },
    { id: 'ligar', uteis: 4, titulo: 'Ligar para marcar 10 minutos com quem decide' },
    { id: 'fim', uteis: 8, titulo: 'Encerrar com a porta aberta' },
  ],
  google: [
    { id: 'prova', uteis: 1, titulo: 'Mandar o print da busca' },
    { id: 'fim', uteis: 5, titulo: 'Encerrar com a porta aberta' },
  ],
  previa: [
    { id: 'viu', uteis: 2, titulo: 'Perguntar o que achou da prévia' },
    { id: 'decidir', uteis: 5, titulo: 'Pedir a decisão sobre a prévia' },
    { id: 'fim', uteis: 9, titulo: 'Encerrar com a porta aberta' },
  ],
  preco: [
    { id: 'decidir', uteis: 2, titulo: 'Pedir a decisão (Pix ou cartão)' },
    { id: 'objecao', uteis: 5, titulo: 'Perguntar o que está pesando' },
    { id: 'fim', uteis: 9, titulo: 'Encerrar lembrando o prazo da condição' },
  ],
};

/** Retornos frios (sem resposta e retomada) por dia, no máximo: o resto fica para os dias seguintes (o chip não aguenta 30 num dia). */
export const RETOMADAS_POR_DIA = 10;
const FRIA = (x) => x.r.trilha === 'sem-resposta' || x.r.trilha === 'retomada';

/** Quem nunca respondeu e já passou de 10 dias úteis sem nenhum retorno ganha uma retomada só. */
const LIMITE_FRIO = 10;

const primeiroNome = (lead) => {
  const n = (lead.contatoNome || '').trim();
  if (!n) return '';
  const [a, b] = n.split(/\s+/);
  return /^Dra?\.?$/i.test(a) && b ? `${a.replace(/\.?$/, '.')} ${b}` : a;
};
const ola = (lead) => (primeiroNome(lead) ? `Oi, ${primeiroNome(lead)}!` : 'Oi, tudo bem?');
const nichoCurto = (lead) => {
  const n = String(lead.nicho || '').replace(/\s*\(.*\)\s*/g, '').replace(/^criador:\s*/, '').trim();
  return n && !/^(clínica|negócio)$/i.test(n) ? n.split(/ e | ou /)[0].toLowerCase() : 'o seu serviço';
};
const ondeCidade = (lead) => (lead.cidade ? ` em ${lead.cidade}` : '');
const decisor = (lead) => primeiroNome(lead) || 'a responsável';

function saudacaoDoDia(dia) {
  const md = dia.slice(5);
  if (md >= '12-15' && md <= '12-30') return ' Boas festas! 🎄';
  if (md >= '01-02' && md <= '01-15') return ' Um ótimo ano pra vocês!';
  return '';
}
const anoNovo = (dia) => (dia.slice(5) >= '01-02' && dia.slice(5) <= '01-15' ? ' Feliz ano novo! 🎉' : '');

/** O texto de um passo para este lead, no dia em que vai ser mandado. */
export function textoDoPasso(lead, trilha, passo, dia) {
  const empresa = lead.empresa || 'vocês';
  const q = `"${nichoCurto(lead)}${ondeCidade(lead)}"`;
  const T = {
    'sem-resposta:google': `${ola(lead)} Pesquisei ${q} no Google e reparei que a ${empresa} não aparece, só diretórios e outros perfis. Você já tinha visto isso?`,
    'sem-resposta:audio': `(Áudio de 30 segundos, na sua voz) ${ola(lead)} Aqui é o Gabriel. Te escrevi esses dias sobre a ${empresa} no Google. Fiz um rascunho de como ela poderia aparecer pra quem procura ${nichoCurto(lead)}${ondeCidade(lead)}. Posso te mandar pra você ver?`,
    'sem-resposta:fim': `${ola(lead)} Vou parar de te escrever pra não incomodar. Se um dia quiser ver como ficaria a página da ${empresa}, é só me chamar aqui.${saudacaoDoDia(dia)}`,
    'retomada:retomada': `${ola(lead)}${anoNovo(dia)} Aqui é o Gabriel, te escrevi em dezembro sobre a ${empresa} no Google. Começando o ano, faz sentido eu te mostrar um rascunho de como ela poderia aparecer pra quem procura ${nichoCurto(lead)}${ondeCidade(lead)}?`,
    'repassar:cobrar': `${ola(lead)} Conseguiu mostrar pra ${decisor(lead)} o que eu te mandei? Se ajudar, mando um resumo curtinho pra facilitar.`,
    'repassar:ligar': `(Ligação) Ligue para a recepção da ${empresa} e peça 10 minutos com ${decisor(lead)}. O roteiro completo está no lead, em "Áudio e ligação".`,
    'repassar:fim': `${ola(lead)} Vou deixar vocês à vontade. Se ${decisor(lead)} quiser ver a ideia da página, é só me chamar aqui.${saudacaoDoDia(dia)}`,
    'google:prova': `Te mando o print do que aparece hoje na busca 👇 (anexe o print) Fiz um rascunho de como a ${empresa} poderia aparecer ali. Posso te mostrar?`,
    'google:fim': `${ola(lead)} Vou parar por aqui pra não incomodar. Se quiser ver o rascunho da página da ${empresa}, é só me chamar.${saudacaoDoDia(dia)}`,
    'previa:viu': `${ola(lead)} Conseguiu ver o rascunho da página? O que você mudaria?`,
    'previa:decidir': `Pensando aqui: prefere que eu siga com essa ideia ou ajusto alguma coisa antes?`,
    'previa:fim': `${ola(lead)} Vou deixar você à vontade. O rascunho da ${empresa} fica guardado; se quiser retomar, é só me chamar.${saudacaoDoDia(dia)}`,
    'preco:decidir': `${ola(lead)} Conseguiu pensar? Se fizer sentido, a gente começa ${dia.slice(5) >= '12-20' ? 'na primeira semana de janeiro' : 'esta semana'}. Prefere fazer o sinal no Pix ou no cartão?`,
    'preco:objecao': `Me fala com sinceridade: ficou alguma dúvida ou alguma coisa pesando? Te explico o que precisar.`,
    'preco:fim': `${ola(lead)} Vou deixar você à vontade. A condição dos primeiros clientes vale até 31/01; se quiser retomar até lá, é só me chamar.${saudacaoDoDia(dia)}`,
  };
  return T[`${trilha}:${passo}`] || '';
}

/** Em que trilha o lead está agora (ou null). */
export function trilhaDe(lead, hoje) {
  if (lead.retornoEncerrado || lead.canal !== 'whatsapp' || !lead.enviadoEm) return null;
  if (lead.estado === 'respondeu') return lead.aguardando?.etapa && PASSOS[lead.aguardando.etapa] ? lead.aguardando.etapa : null;
  if (lead.estado !== 'enviado' || lead.resultado) return null;
  const feitos = (lead.retornos || []).filter((r) => r.trilha === 'sem-resposta');
  if (!feitos.length && uteisEntre(diaDe(Date.parse(lead.enviadoEm)), hoje) > LIMITE_FRIO) return 'retomada';
  return 'sem-resposta';
}

/** Conversa que respondeu e parou, mas sem etapa anotada: a ferramenta pergunta em que pé está. */
export function semEtapa(lead) {
  return lead.canal === 'whatsapp' && lead.estado === 'respondeu' && !lead.retornoEncerrado && !lead.aguardando?.etapa;
}

/**
 * O retorno de hoje para o lead, ou null. Devolve também o próximo (para mostrar "próximo retorno em …").
 * A base da contagem é o envio (sem resposta) ou o momento em que você passou a aguardar (parado).
 */
export function retornoDevido(lead, agora = Date.now()) {
  const hoje = diaDe(agora);
  const trilha = trilhaDe(lead, hoje);
  if (!trilha) return null;
  // "Ia repassar" também espera o recesso: a recepção de clínica costuma estar fechada.
  const frio = trilha === 'sem-resposta' || trilha === 'retomada' || trilha === 'repassar';
  const baseIso = trilha === 'sem-resposta' || trilha === 'retomada' ? lead.enviadoEm : lead.aguardando.desde;
  const base = trilha === 'retomada' ? hoje : diaDe(Date.parse(baseIso));
  const feitos = (lead.retornos || []).filter((r) => r.trilha === trilha && (trilha === 'sem-resposta' || trilha === 'retomada' || r.desde === lead.aguardando?.desde));
  if (feitos.some((r) => diaDe(Date.parse(r.data)) === hoje)) return null;
  const passos = PASSOS[trilha];
  const ultimoFeito = Math.max(-1, ...feitos.map((r) => passos.findIndex((p) => p.id === r.passo)));
  const proximo = passos[ultimoFeito + 1];
  if (!proximo) return null;
  let quando = somarUteis(base, proximo.uteis, { frio });
  const devido = quando <= hoje && diaUtil(hoje, { frio });
  // Atrasado num dia sem envio (feriado, fim de semana, recesso): vale o próximo dia em que pode ir.
  if (!devido && quando <= hoje) quando = somarUteis(hoje, 0, { frio });
  return { trilha, passo: proximo.id, titulo: proximo.titulo, quando, devido, ultimo: !passos[ultimoFeito + 2], texto: textoDoPasso(lead, trilha, proximo.id, devido ? hoje : quando) };
}

/** Você passou a aguardar a pessoa numa etapa (mandou a prévia, o preço…): a contagem recomeça. */
export function marcarAguardando(ws, leadId, etapa, { ator = 'usuario', desde = null } = {}) {
  if (!ETAPAS[etapa]) throw new Error('Etapa desconhecida.');
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const quando = desde || new Date(ws.relogio()).toISOString();
  ws.leads.atualizar(leadId, { aguardando: { etapa, desde: quando }, retornoEncerrado: false });
  ws.registro.anotar({ acao: 'aguardando', regra: 'cadencia-de-retorno', ator, alvo: leadId, detalhe: { etapa } });
}

/** Marca o retorno de hoje como mandado (ou pulado). O último passo encerra a cadência. */
export function marcarRetorno(ws, leadId, { pulado = false, ator = 'usuario' } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const agora = ws.relogio();
  const r = retornoDevido(lead, agora);
  if (!r) throw new Error('Nenhum retorno devido para este lead.');
  const novo = { trilha: r.trilha, passo: r.passo, data: new Date(agora).toISOString(), ...(lead.aguardando?.desde && !['sem-resposta', 'retomada'].includes(r.trilha) ? { desde: lead.aguardando.desde } : {}), ...(pulado ? { pulado: true } : {}) };
  const ultimo = PASSOS[r.trilha].at(-1).id === r.passo;
  ws.leads.atualizar(leadId, { retornos: [...(lead.retornos || []), novo], ...(ultimo ? { retornoEncerrado: true } : {}) });
  ws.registro.anotar({ acao: pulado ? 'retorno-pulado' : 'retorno-feito', regra: 'cadencia-de-retorno', ator, alvo: leadId, detalhe: { trilha: r.trilha, passo: r.passo } });
  return { ...r, encerrou: ultimo };
}

/** Encerra a cadência deste lead (respondeu de vez, fechou, recusou ou não vale insistir). */
export function encerrarRetorno(ws, leadId, { ator = 'usuario', motivo = '' } = {}) {
  if (!ws.leads.obter(leadId)) throw new Error('Lead não encontrado.');
  ws.leads.atualizar(leadId, { retornoEncerrado: true });
  ws.registro.anotar({ acao: 'retorno-encerrado', regra: 'cadencia-de-retorno', ator, alvo: leadId, detalhe: { motivo: String(motivo).slice(0, 120) } });
}

/** Todos os retornos de hoje e os próximos, para a Fila, o Pulso e o resumo do Telegram. */
export function painelRetornos(ws, agora = ws.relogio()) {
  const hoje = [];
  const proximos = [];
  for (const l of ws.leads.todos()) {
    const r = retornoDevido(l, agora);
    if (!r) continue;
    (r.devido ? hoje : proximos).push({ lead: l, r });
  }
  const ordem = { preco: 0, previa: 1, google: 2, repassar: 3, 'sem-resposta': 4, retomada: 5 };
  hoje.sort((a, b) => ordem[a.r.trilha] - ordem[b.r.trilha] || String(a.lead.enviadoEm).localeCompare(String(b.lead.enviadoEm)));
  // Teto dos frios: primeiro quem recebeu há menos tempo (sem resposta), depois as retomadas; o resto vai para os próximos dias úteis.
  const retomadas = hoje.filter(FRIA);
  const adiadas = new Set(retomadas.slice(RETOMADAS_POR_DIA));
  const doDia = hoje.filter((x) => !adiadas.has(x));
  const porDiaInicial = {};
  for (const x of adiadas) proximos.push({ lead: x.lead, r: { ...x.r, devido: false, quando: somarUteis(diaDe(agora), 1, { frio: true }) } });
  // Antes do recesso acabar, as retomadas futuras também respeitam o teto por dia.
  const futuras = proximos.filter((x) => FRIA(x) && !adiadas.has(x)).sort((a, b) => a.r.quando.localeCompare(b.r.quando) || ordem[a.r.trilha] - ordem[b.r.trilha] || String(a.lead.enviadoEm).localeCompare(String(b.lead.enviadoEm)));
  for (const x of doDia.filter(FRIA)) porDiaInicial[x.r.quando] = (porDiaInicial[x.r.quando] || 0) + 1;
  const porDia = porDiaInicial;
  for (const x of futuras) {
    let q = x.r.quando;
    while ((porDia[q] || 0) >= RETOMADAS_POR_DIA) q = somarUteis(q, 1, { frio: true });
    porDia[q] = (porDia[q] || 0) + 1;
    x.r = { ...x.r, quando: q };
  }
  proximos.sort((a, b) => a.r.quando.localeCompare(b.r.quando));
  return { hoje: doDia, proximos, semEtapa: ws.leads.filtrar(semEtapa) };
}
