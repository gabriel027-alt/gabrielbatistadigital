/**
 * Pedidos abertos em plataformas de freelancer (pedido do Gabriel, 29/12): gente que já está procurando o serviço.
 * Só lê listas públicas, sem login, em sites cujo robots.txt permite (99Freelas e PeoplePerHour, conferidos em 29/12).
 * Ficam de fora: GetNinjas (os termos proíbem leitura automática), Freelancer.com (robots.txt barra), Workana, Upwork, Malt e Bark (recusam).
 * Nunca envia proposta: quem escreve e envia é o Gabriel, dentro da plataforma.
 */
const HORA = 3_600_000;

export const FONTES = [
  { id: '99freelas', url: 'https://www.99freelas.com.br/projects?categoria=web-mobile-e-software' },
  { id: '99freelas', url: 'https://www.99freelas.com.br/projects?categoria=web-mobile-e-software&page=2' },
  { id: '99freelas', url: 'https://www.99freelas.com.br/projects?q=landing+page' },
  { id: '99freelas', url: 'https://www.99freelas.com.br/projects?q=site' },
  { id: '99freelas', url: 'https://www.99freelas.com.br/projects?q=google+ads' },
  { id: 'pph', url: 'https://www.peopleperhour.com/freelance-jobs/technology-programming/website-development' },
];

/** Até quantas horas e quantas propostas um pedido ainda vale a pena (em 29/12, pedido de site passava de 100 em cerca de um dia). */
export const LIMITES = { horas: 72, propostas: 100 };

const ENTIDADES = { amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ', apos: "'", ordm: 'º', ordf: 'ª', ndash: '–', mdash: '—', hellip: '…', bull: '•' };
const ACENTOS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };
export function limpar(html = '') {
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z])(acute|grave|circ|tilde|uml|cedil);/gi, (_, l, a) => (l + ACENTOS[a.toLowerCase()]).normalize('NFC'))
    .replace(/&([a-z]+);/gi, (t, n) => ENTIDADES[n.toLowerCase()] ?? t)
    .replace(/\s+/g, ' ')
    .trim();
}

export function lerFreelas(html) {
  return String(html).split(/<li class="[^"]*result-item/).slice(1).map((b) => {
    const a = b.match(/<h1 class="title">\s*<a href="(\/project\/[^"?]+)[^"]*">([\s\S]*?)<\/a>/);
    if (!a) return null;
    const ms = Number(b.match(/class="datetime"\s+cp-datetime="(\d+)"/)?.[1]);
    const n = b.match(/Propostas:\s*<b>(\d+)<\/b>/)?.[1];
    return {
      fonte: '99Freelas', id: `99f-${a[1].match(/(\d+)$/)?.[1] || a[1]}`, titulo: limpar(a[2]), url: `https://www.99freelas.com.br${a[1]}`,
      publicadoEm: ms || null, propostas: n === undefined ? null : Number(n), orcamento: null,
      exclusivoAte: limpar(b.match(/dispon[^"]*?profissionais em ([^".]+)/)?.[1] || '') || null,
      descricao: limpar(b.match(/data-content="([^"]*)"/)?.[1]?.replace(/&lt;/g, '<').replace(/&gt;/g, '>') || ''),
    };
  }).filter(Boolean);
}

const IDADE = { minute: HORA / 60, hour: HORA, day: 24 * HORA, week: 168 * HORA, month: 720 * HORA };
export function lerPph(html, agora = Date.now()) {
  return String(html).split(/<li class="list__item/).slice(1).map((b) => {
    const a = b.match(/class="item__url[^"]*" href="([^"]+)">([\s\S]*?)<\/a>/);
    if (!a) return null;
    const texto = limpar(b);
    const i = texto.match(/(\d+|an?)\s+(minute|hour|day|week|month)s?\s+ago/i);
    const n = texto.match(/(\d+)\s+proposals?/i)?.[1];
    return {
      fonte: 'PeoplePerHour', id: `pph-${a[1].match(/(\d+)$/)?.[1] || a[1]}`, titulo: limpar(a[2]), url: a[1],
      publicadoEm: i ? agora - (Number(i[1]) || 1) * IDADE[i[2].toLowerCase()] : null, propostas: n === undefined ? null : Number(n),
      orcamento: texto.match(/[$£€]\s?[\d.,]+K?/)?.[0] || null, exclusivoAte: null,
      descricao: limpar(b.match(/class="item__desc[^"]*">([\s\S]*?)<\/p>/)?.[1] || ''),
    };
  }).filter(Boolean);
}

// O que o Gabriel entrega. O título pesa mais, porque a descrição costuma citar de tudo.
const SERVE = /landing\s*page|p[áa]gina de (vendas?|captura)|one\s*page|1 page|\bsites?\b|web\s*sites?|web ?design|wordpress|elementor|google (ads|meu neg[óo]cio)|tr[áa]fego pago|atend\w+ (no|de|via) whatsapp|chatbot|agente de ia/i;
// Título vago só passa se a descrição pedir mesmo um site ou uma página.
const PEDE = /(cri(ar|a[çc][ãa]o)|fazer|desenvolver|preciso de|need|build|create)[^.]{0,40}(\bsites?\b|landing|website|p[áa]gina de)/i;
// Projeto de equipe de programação, vaga de emprego ou coisa que não é o serviço dele.
const FORA = /\bsaas\b|full[\s-]?stack|laravel|\bphp\b|django|\breact\b|angular|\bapp\b|aplicativo|\berp\b|\bcrm\b|plataforma|marketplace|back[\s-]?end|\bapi\b|sistema|scrap|extens[ãa]o|plugin|migra[çc][ãa]o|migration|\bbugs?\b|corre[çc][ãa]o|afiliad|aposta|\bbet\b|cassino|casino|hacke|vaga|\bclt\b|\bseo\b|e-?commerce|loja virtual|shopify|gateway|pagamentos?\b|\brifas?\b/i;

/** Serve para o Gabriel? Devolve { ok, motivo, pontos }: menos propostas e mais recente valem mais. */
export function avaliarPedido(p, agora = Date.now()) {
  const nao = (motivo) => ({ ok: false, motivo, pontos: 0 });
  if (!SERVE.test(p.titulo) && !PEDE.test(p.descricao.slice(0, 300))) return nao('outro serviço');
  if (FORA.test(p.titulo)) return nao('projeto de programação ou fora do serviço');
  if (!p.publicadoEm) return nao('sem data');
  const horas = (agora - p.publicadoEm) / HORA;
  if (horas > LIMITES.horas) return nao('antigo');
  if (p.propostas === null) return nao('sem número de propostas');
  if (p.propostas > LIMITES.propostas) return nao(`${p.propostas} propostas`);
  const pontos = Math.round(100 - p.propostas - horas / 2 + (SERVE.test(p.titulo) ? 20 : 0));
  return { ok: true, motivo: '', pontos };
}

export async function buscarPedidos({ buscar = fetch, agora = Date.now(), pausaMs = 1500, fontes = FONTES } = {}) {
  const vistos = new Map();
  const falhas = [];
  for (const [i, f] of fontes.entries()) {
    if (i && pausaMs) await new Promise((r) => setTimeout(r, pausaMs));
    try {
      const r = await buscar(f.url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const html = await r.text();
      const lidos = f.id === 'pph' ? lerPph(html, agora) : lerFreelas(html);
      // Página que abriu e não trouxe nada é mudança de layout, não falta de pedidos.
      if (!lidos.length) throw new Error('nenhum pedido lido (a página pode ter mudado)');
      for (const p of lidos) if (!vistos.has(p.id)) vistos.set(p.id, p);
    } catch (e) { falhas.push({ url: f.url, erro: e.message }); }
  }
  const pedidos = [...vistos.values()].map((p) => ({ ...p, ...avaliarPedido(p, agora) })).sort((a, b) => b.pontos - a.pontos);
  return { pedidos, falhas };
}

export function linhaDoPedido(p, agora = Date.now()) {
  const h = p.publicadoEm ? Math.max(0, Math.round((agora - p.publicadoEm) / HORA)) : null;
  const idade = h === null ? 'sem data' : h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
  return `${p.titulo} (${p.fonte}, ${idade}, ${p.propostas ?? '?'} propostas${p.orcamento ? `, ${p.orcamento}` : ''}${p.exclusivoAte ? `; só assinante por mais ${p.exclusivoAte}` : ''})\n${p.url}`;
}
