/**
 * Textos dos avisos (iguais no Windows, no e-mail e no Telegram), em texto simples.
 * O Windows mostra só o título e as 2 primeiras linhas; o e-mail e o Telegram levam tudo.
 */
export const ENDERECO = 'http://127.0.0.1:4317/pulso';
const ROTULO = { 1: 'AGORA', 2: 'HOJE', 3: 'MELHORAR' };
const pct = (x) => `${Math.round(x * 100)}%`;

function linhaMeta(m) {
  if (!m.meta) return `- ${m.rotulo}: ${m.nota}`;
  if (m.id === 'aprovar') return `- ${m.ok ? '[ok]' : '[  ]'} ${m.rotulo}: ${m.ok ? 'feito' : `pendente (${m.nota})`}`;
  return `- ${m.ok ? '[ok]' : '[  ]'} ${m.rotulo}: ${m.feito}/${m.meta}${m.nota ? ` (${m.nota})` : ''}`;
}

function blocoAlertas(alertas, prioridades) {
  const linhas = [];
  for (const p of prioridades) {
    const doNivel = alertas.filter((a) => a.prioridade === p);
    if (!doNivel.length) continue;
    linhas.push('', `${ROTULO[p]}`);
    for (const a of doNivel) linhas.push(`- ${a.titulo}. ${a.detalhe}`);
  }
  return linhas;
}

function blocoOperacao(o) {
  const e = o.etapas;
  const linhas = [
    '',
    'OPERAÇÃO',
    `- Funil: ${e.conferir || 0} a conferir · ${e.analisado || 0} analisados · ${e.aprovado || 0} aprovados · ${(e.enviado || 0) + (e.lembrete || 0)} enviados · ${e.respondeu || 0} responderam`,
    `- Semana: ${o.semana.envios} envios · ${o.semana.respostas} respostas${o.semana.envios ? ` (${pct(o.semana.taxaResposta)})` : ''} · ${o.semana.sim} "sim"`,
    `- Desde o início: ${o.total.envios} envios · ${o.total.respostas} respostas · ${o.total.sim} "sim"`,
  ];
  const r = o.rodadas14;
  if (r.feitas) linhas.push(`- Rodadas (14 dias): ${r.feitas} · ${r.novos} leads aproveitados de ${r.novos + r.descartados} analisados${r.qualificacao != null ? ` (${pct(r.qualificacao)})` : ''} · ${r.rascunhos} mensagens escritas`);
  return linhas;
}

/** A lista do dia pelo nome (16/12/2026): quem ligar, para quem gravar áudio; o resto está na folha do Drive. */
export function blocoToques(toques = []) {
  if (!toques.length) return [];
  const nomes = (tipo) => toques.filter((t) => t.tipo === tipo).map((t) => `${t.nome}${t.recepcao ? ' (recepção)' : ''}`);
  const linhas = [];
  const lig = nomes('ligacao');
  const aud = nomes('audio');
  const prev = nomes('previa');
  if (lig.length) linhas.push(`LIGAR HOJE (${lig.length}): ${lig.join(', ')}`);
  if (aud.length) linhas.push(`ÁUDIO HOJE (${aud.length}): ${aud.join(', ')}`);
  if (prev.length) linhas.push(`PROJETO DE EXEMPLO (${prev.length}): ${prev.join(', ')}`);
  linhas.push('Folha com botão de ligar, roteiro e copiloto: Google Drive > Copiloto de vendas > folha-do-dia.html', '');
  return linhas;
}

/** 8h30: o plano do dia, por prioridade. */
export function textoManha(p) {
  const agora = p.alertas.filter((a) => a.prioridade === 1).length;
  const titulo = agora ? `Bom dia: ${agora} coisa(s) urgente(s) e o plano de hoje` : 'Bom dia: o plano de hoje';
  const corpo = [
    ...blocoToques(p.toques),
    'METAS DE HOJE',
    ...p.metas.map(linhaMeta),
    ...blocoAlertas(p.alertas, [1, 2]),
    ...blocoOperacao(p.operacao),
    ...blocoAlertas(p.alertas, [3]),
    '',
    `Abrir: ${ENDERECO}`,
  ];
  return { titulo, curto: resumoCurto(p), corpo: corpo.join('\n') };
}

/** 18h: como foi o dia, rendimento e o que melhorar. */
export function textoFimDoDia(p) {
  const titulo = p.metasValidas
    ? `Fim do dia: ${p.metasCumpridas} de ${p.metasValidas} metas batidas`
    : 'Fim do dia: resumo da operação';
  const pendentes = p.alertas.filter((a) => a.prioridade <= 2);
  const corpo = [
    'METAS DE HOJE',
    ...p.metas.map(linhaMeta),
    ...blocoOperacao(p.operacao),
    ...(pendentes.length ? ['', 'FICOU PARA AMANHÃ', ...pendentes.map((a) => `- ${a.titulo}`)] : []),
    ...blocoAlertas(p.alertas, [3]),
    '',
    `Abrir: ${ENDERECO}`,
  ];
  return { titulo, curto: resumoCurto(p), corpo: corpo.join('\n') };
}

/** Na hora: só o que é novo e urgente. */
export function textoUrgente(novos) {
  const titulo = novos.length === 1 ? novos[0].titulo : `${novos.length} coisas precisam de você agora`;
  const corpo = [...novos.map((a) => `- ${a.titulo}. ${a.detalhe}`), '', `Abrir: ${ENDERECO}`];
  return { titulo, curto: novos.length === 1 ? novos[0].detalhe : novos.map((a) => a.titulo).join(' · '), corpo: corpo.join('\n') };
}

function resumoCurto(p) {
  const pend = p.metas.filter((m) => m.meta && !m.ok).map((m) => `${m.rotulo.toLowerCase()} ${m.feito}/${m.meta}`);
  const urg = p.alertas.filter((a) => a.prioridade === 1).length;
  return [urg ? `${urg} urgente(s)` : null, pend.length ? `falta: ${pend.join(', ')}` : 'metas em dia'].filter(Boolean).join(' · ');
}
