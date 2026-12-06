/** Números: envios, respostas e "yes" por nicho, cidade, idioma e variante; qualidade dos textos; saúde da entrega. */
import { partesLocais } from '../regras/agenda.js';

function grupo(linhas, chave) {
  const mapa = new Map();
  for (const l of linhas) {
    const k = l[chave] || '—';
    const g = mapa.get(k) || { chave: k, envios: 0, respostas: 0, yes: 0, no: 0, devolvidos: 0 };
    g.envios += 1;
    if (['yes', 'outra', 'no'].includes(l.resultado)) g.respostas += 1;
    if (l.resultado === 'yes') g.yes += 1;
    if (l.resultado === 'no') g.no += 1;
    if (l.resultado === 'devolvido') g.devolvidos += 1;
    mapa.set(k, g);
  }
  return [...mapa.values()]
    .map((g) => ({ ...g, taxaResposta: g.envios ? g.respostas / g.envios : 0, taxaYes: g.envios ? g.yes / g.envios : 0 }))
    .sort((a, b) => b.envios - a.envios);
}

/** @param {{desde?:number, ate?:number}} [periodo] */
export function calcularMetricas(ws, periodo = {}) {
  const desde = periodo.desde ?? 0;
  const ate = periodo.ate ?? Infinity;
  const leads = new Map(ws.leads.todos().map((l) => [l.id, l]));
  const rascunhos = new Map(ws.rascunhos.todos().map((r) => [r.id, r]));
  const daFila = ws.fila.filtrar((f) => f.estado === 'enviado' && !f.ensaio);
  const naFila = new Set(daFila.map((f) => f.leadId));
  const dentro = (iso) => { const t = Date.parse(iso); return t >= desde && t < ate; };
  const linha = (l, r, canal, enviadoEm) => ({ nicho: l.nicho, cidade: l.cidade, idioma: l.idioma, variante: r.variante, dominio: l.dominio, empresa: l.empresa, canal, enviadoEm, resultado: l.resultado?.tipo || null });
  const enviados = [
    ...daFila.filter((f) => dentro(f.enviadoEm)).map((f) => {
      const l = leads.get(f.leadId) || {};
      return linha(l, rascunhos.get(f.rascunhoId) || {}, f.canal || l.canal || 'email', f.enviadoEm);
    }),
    // Envios anteriores à fila (importados à mão): contam também, senão os Números mostram menos do que houve.
    ...[...leads.values()].filter((l) => l.enviadoEm && !naFila.has(l.id) && dentro(l.enviadoEm))
      .map((l) => linha(l, rascunhos.get(l.rascunhoId) || {}, l.canal || 'email', l.enviadoEm)),
  ].sort((a, b) => Date.parse(a.enviadoEm) - Date.parse(b.enviadoEm));
  const total = grupo(enviados.map((e) => ({ ...e, todos: 'total' })), 'todos')[0] || { envios: 0, respostas: 0, yes: 0, no: 0, devolvidos: 0, taxaResposta: 0, taxaYes: 0 };
  const rs = [...rascunhos.values()].filter((r) => { const t = Date.parse(r.criadoEm); return t >= desde && t < ate; });
  const edicoesMedias = rs.length ? rs.reduce((s, r) => s + (r.edicoes || 0), 0) / rs.length : 0;
  const descartados = [...leads.values()].filter((l) => l.estado === 'descartado' && Date.parse(l.criadoEm) >= desde && Date.parse(l.criadoEm) < ate);
  const motivos = {};
  for (const l of descartados) {
    const m = (l.descarte?.motivo || 'sem motivo').replace(/\s*\(.*\)$/, '');
    motivos[m] = (motivos[m] || 0) + 1;
  }
  const saude = grupo(enviados, 'dominio').filter((g) => g.devolvidos > 0);
  return {
    total,
    porNicho: grupo(enviados, 'nicho'),
    porCidade: grupo(enviados, 'cidade'),
    porIdioma: grupo(enviados, 'idioma'),
    porVariante: grupo(enviados, 'variante'),
    rascunhos: rs.length,
    edicoesMedias,
    descartados: descartados.length,
    motivosDescarte: Object.entries(motivos).sort((a, b) => b[1] - a[1]),
    saude,
    envios: enviados,
  };
}

const pct = (x) => `${Math.round(x * 100)}%`;

/** Relatório semanal em texto (tela Números e `cli.js resumo`). */
export function resumoSemanal(ws, agoraMs = ws.relogio()) {
  const m = calcularMetricas(ws, { desde: agoraMs - 7 * 86400000, ate: agoraMs + 1 });
  const melhor = (lista) => lista.filter((g) => g.envios >= 1).sort((a, b) => b.taxaResposta - a.taxaResposta || b.envios - a.envios)[0];
  const linhas = [
    `Resumo dos últimos 7 dias`,
    `Envios: ${m.total.envios} · respostas: ${m.total.respostas} (${pct(m.total.taxaResposta)}) · "yes": ${m.total.yes} · "no": ${m.total.no} · devolvidos: ${m.total.devolvidos}`,
  ];
  // Cada envio com a data (horário da configuração), para conferir o número acima.
  const fuso = ws.config().fuso;
  const RESULTADO = { yes: 'respondeu "yes"', no: 'respondeu "no"', outra: 'respondeu', devolvido: 'devolvido' };
  for (const e of m.envios) {
    const p = partesLocais(Date.parse(e.enviadoEm), fuso);
    const d = (n) => String(n).padStart(2, '0');
    linhas.push(`  ${d(p.dia)}/${d(p.mes)} ${d(p.hora)}:${d(p.minuto)} · ${e.empresa || e.dominio || '—'}${e.dominio && e.empresa ? ` (${e.dominio})` : ''} · ${e.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'} · ${RESULTADO[e.resultado] || 'sem resposta'}`);
  }
  const mn = melhor(m.porNicho);
  const mc = melhor(m.porCidade);
  const mv = melhor(m.porVariante);
  if (mn) linhas.push(`Melhor nicho: ${mn.chave} (${pct(mn.taxaResposta)} de resposta em ${mn.envios} envio(s))`);
  if (mc) linhas.push(`Melhor cidade: ${mc.chave} (${pct(mc.taxaResposta)} em ${mc.envios})`);
  if (mv) linhas.push(`Melhor variante: ${mv.chave} (${pct(mv.taxaResposta)} em ${mv.envios})`);
  linhas.push(`Rascunhos: ${m.rascunhos} · edições médias por rascunho: ${m.edicoesMedias.toFixed(1)}${m.edicoesMedias > 3 ? ' (alto: os modelos precisam de ajuste)' : ''}`);
  linhas.push(`Descartados: ${m.descartados}${m.motivosDescarte.length ? ` (${m.motivosDescarte.slice(0, 3).map(([k, v]) => `${k}: ${v}`).join('; ')})` : ''}`);
  if (m.total.envios < 10) linhas.push('Poucos envios: as taxas ainda não dizem muito.');
  return linhas.join('\n');
}
