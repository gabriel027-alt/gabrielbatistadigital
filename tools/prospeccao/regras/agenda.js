/** Utilidades de fuso sem dependências (Intl). */

export function partesLocais(ms, fuso) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour, minuto: +p.minute, diaSemana: p.weekday };
}

export function dataLocal(ms, fuso) {
  const p = partesLocais(ms, fuso);
  return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`;
}

function deslocamentoMin(fuso, ms) {
  const p = partesLocais(ms, fuso);
  const comoUTC = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto);
  return Math.round((comoUTC - Math.floor(ms / 60000) * 60000) / 60000);
}

/** Converte data/hora local de um fuso para milissegundos UTC. */
export function utcDeLocal(ano, mes, dia, hora, minuto, fuso) {
  const palpite = Date.UTC(ano, mes - 1, dia, hora, minuto);
  let t = palpite - deslocamentoMin(fuso, palpite) * 60000;
  t = palpite - deslocamentoMin(fuso, t) * 60000;
  return t;
}

const minutos = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Próximo horário da manhã do destinatário dentro da janela (padrão 08:30–10:30, dias úteis).
 * Se agora já está dentro da janela, devolve agora.
 */
export function proximaManha(agoraMs, fusoDestino, janela = { inicio: '08:30', fim: '10:30', diasUteis: true }) {
  const ini = minutos(janela.inicio);
  const fim = minutos(janela.fim);
  for (let d = 0; d < 10; d += 1) {
    const ref = partesLocais(agoraMs + d * 86400000, fusoDestino);
    if (janela.diasUteis && (ref.diaSemana === 'Sat' || ref.diaSemana === 'Sun')) continue;
    const inicio = utcDeLocal(ref.ano, ref.mes, ref.dia, Math.floor(ini / 60), ini % 60, fusoDestino);
    const final = utcDeLocal(ref.ano, ref.mes, ref.dia, Math.floor(fim / 60), fim % 60, fusoDestino);
    if (agoraMs < inicio) return inicio;
    if (agoraMs < final) return agoraMs;
  }
  throw new Error('sem janela de envio nos próximos dias');
}

/** Está dentro do horário de silêncio do usuário (ex.: 21:00–08:00 no fuso do workspace)? */
export function emSilencio(ms, fuso, silencio = { inicio: '21:00', fim: '08:00' }) {
  const p = partesLocais(ms, fuso);
  const m = p.hora * 60 + p.minuto;
  const ini = minutos(silencio.inicio);
  const fim = minutos(silencio.fim);
  return ini > fim ? m >= ini || m < fim : m >= ini && m < fim;
}

export function formatarHora(ms, fuso, idioma = 'pt-BR') {
  return new Intl.DateTimeFormat(idioma, {
    timeZone: fuso, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ms));
}
