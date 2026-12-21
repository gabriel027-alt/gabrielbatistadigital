// Modelo de página para clínica: um HTML sozinho (sem fonte externa nem script),
// usado para a prévia que vai ao lead e como ponto de partida da entrega.
// Regras do CFM e do CFO: nada de "o melhor", promessa de resultado ou antes e depois.

const AREAS = {
  estetica: {
    rotulo: 'Harmonização facial',
    publico: 'pacientes',
    procedimentos: [
      ['lipo de papada', 'Lipo de papada', 'Tratamento para reduzir a gordura sob o queixo e definir o contorno do rosto.'],
      ['preenchimento', 'Preenchimento com ácido hialurônico', 'Repõe volume e contorno em lábios, olheiras e mandíbula, com resultado natural.'],
      ['toxina', 'Toxina botulínica', 'Suaviza as linhas de expressão da testa e ao redor dos olhos.'],
      ['bioestimulador', 'Bioestimulador de colágeno', 'Estimula o colágeno da própria pele, para mais firmeza ao longo dos meses.'],
      ['skinbooster', 'Skinbooster', 'Hidratação profunda, para uma pele com mais viço.'],
      ['rinomodela', 'Rinomodelação', 'Ajuste do contorno do nariz sem cirurgia.'],
    ],
  },
  odonto: {
    rotulo: 'Odontologia estética',
    publico: 'pacientes',
    procedimentos: [
      ['lente', 'Lentes de contato dental', 'Facetas finas que corrigem cor, forma e pequenos espaços entre os dentes.'],
      ['clareamento', 'Clareamento dental', 'Dentes mais claros, com acompanhamento para proteger o esmalte.'],
      ['implante', 'Implantes dentários', 'Reposição de dentes perdidos, com planejamento individual.'],
      ['alinhador', 'Alinhadores transparentes', 'Correção do sorriso com placas quase invisíveis.'],
    ],
  },
  cirurgia: {
    rotulo: 'Cirurgia plástica',
    publico: 'pacientes',
    procedimentos: [
      ['rinoplastia', 'Rinoplastia', 'Cirurgia do nariz, planejada com você desde a primeira consulta.'],
      ['mama', 'Cirurgia das mamas', 'Prótese, redução ou elevação, de acordo com a avaliação.'],
      ['lipo', 'Lipoaspiração', 'Contorno corporal, com indicação feita em consulta.'],
      ['blefaro', 'Blefaroplastia', 'Cirurgia das pálpebras, para um olhar mais descansado.'],
    ],
  },
};

// Uma paleta por área: tons de pele na estética, verde-azulado limpo na odonto, champanhe na cirurgia.
const PALETAS = {
  estetica: { bg: '#f6f0ea', surface: '#ece2d8', fg: '#2a211d', muted: '#75665c', accent: '#a0644e', deep: '#3a2923', line: '#dfd2c6', claro: '#f3dccd' },
  odonto: { bg: '#f3f6f5', surface: '#e3ebe9', fg: '#1b2928', muted: '#5f6f6d', accent: '#2f6f6a', deep: '#163634', line: '#d3dfdc', claro: '#d6ebe6' },
  cirurgia: { bg: '#f5f2ed', surface: '#e9e3d9', fg: '#1f1d1b', muted: '#6d665d', accent: '#8a7150', deep: '#24211e', line: '#ddd5c8', claro: '#efe3cc' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function areaDoNicho(nicho = '') {
  const n = nicho.toLowerCase();
  if (/dent|odonto|sorriso|implante|lente/.test(n)) return 'odonto';
  if (/cirurgi|plástic|plastic|rinoplast|mamo|blefaro/.test(n)) return 'cirurgia';
  return 'estetica';
}

/** Iniciais do nome, sem o "Dra."/"Dr." e sem preposições. */
export function iniciais(nome = '') {
  const partes = nome.replace(/^(dra?|doutora?)\.?\s+/i, '').split(/\s+/).filter((p) => p && !/^(de|da|do|das|dos|e)$/i.test(p));
  return ((partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || 'C';
}

/** Dados da página a partir do lead (só o que é público: nome, cidade, nicho, bio). */
export function dadosDoLead(lead) {
  const area = areaDoNicho(lead.nicho);
  // O contato pode ser só "Dra. Tavani" (bom para a saudação); a página usa o nome completo quando ele começa igual.
  // Nome do perfil com "•", "|" ou cidade ("DR. FULANO • ARARAQUARA, SP") não serve de título.
  const contato = (lead.contatoNome || '').trim();
  const limpo = (n) => { const s = String(n || '').trim(); return s && !/[•|·,\d]/.test(s) ? s : ''; };
  const completo = [lead.empresa, lead.instagram?.nomePerfil].map(limpo)
    .find((n) => contato && n.length > contato.length && n.toLowerCase().replace(/\./g, '').startsWith(contato.toLowerCase().replace(/\./g, '')));
  const nome = (completo || contato || limpo(lead.instagram?.nomePerfil) || lead.empresa || '').trim();
  const cidade = String(lead.cidade || '').replace(/\s*[,(-]?\s*a confirmar\)?/i, '').trim();
  const texto = `${lead.nicho || ''} ${lead.instagram?.bioTexto || ''}`.toLowerCase();
  const lista = AREAS[area].procedimentos;
  // Primeiro o que o anúncio e a bio citam; depois os demais, até 4.
  const citados = lista.filter(([chave]) => texto.includes(chave));
  // Leitura do print do perfil (lead.previaMarca, preenchida a partir do que o perfil mostra): procedimentos, cores e frase da própria pessoa.
  const marca = lead.previaMarca || {};
  const proprios = (marca.procedimentos || []).filter((p) => p && p.titulo).slice(0, 4).map((p) => ({ titulo: String(p.titulo), descricao: String(p.descricao || '') }));
  const procedimentos = proprios.length ? proprios : [...citados, ...lista.filter((p) => !citados.includes(p))].slice(0, 4).map(([, titulo, descricao]) => ({ titulo, descricao }));
  return {
    nome,
    pessoa: /^dra?\.?\s/i.test(nome),
    cidade,
    uf: lead.regiao || '',
    area,
    rotulo: marca.rotulo || AREAS[area].rotulo,
    cores: marca.cores || null,
    publico: AREAS[area].publico,
    procedimentos,
    whatsapp: lead.whatsapp?.numero || '',
    instagram: lead.instagram?.usuario || '',
    registro: marca.registro || lead.registroConselho || '',
    recepcao: Boolean(lead.secretaria),
    frase: limparFrase(marca.frase) || limparFrase(lead.previaFrase) || fraseDaBio(lead.instagram?.bioTexto),
    destaques: procedimentos.slice(0, 3).map((p) => p.titulo.replace(/ com ácido hialurônico$/, '')),
  };
}

// Nada de superlativo, prêmio ou promessa (CFM/CFO) na frase de destaque.
const PROIBIDO = /\b(melhor|top|premiad|prêmio|refer[êe]ncia|n[ºo°]\s*1|número 1|garant|100%|definitiv|sem dor|perfeit)/i;

function limparFrase(s) {
  const f = String(s || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  return f && f.length <= 90 && !PROIBIDO.test(f) ? f : '';
}

/** Uma frase da bio com cara de assinatura ("Realçando contornos, preservando sua essência"), se houver. */
export function fraseDaBio(bio = '') {
  const partes = String(bio || '').split(/\s*[·\n|]\s*/).map(limparFrase).filter(Boolean);
  const boa = partes.find((p) => p.length >= 14 && p.length <= 70 && /,/.test(p)
    && !/(wa\.me|whats|agend|consulta|cro|crm|link|bio|instagram|facebook|sa[úu]de\/|@|https?:|dentista|cirurgi|m[ée]dic)/i.test(p));
  return boa || '';
}

/** Cores lidas do perfil ({ fundo, destaque, escuro }) por cima da paleta da área; só aceita #rrggbb. */
export function coresDaMarca(cores) {
  const ok = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : null);
  if (!cores) return {};
  const r = {};
  if (ok(cores.fundo)) r.bg = cores.fundo;
  if (ok(cores.destaque)) { r.accent = cores.destaque; r.claro = cores.destaque; }
  if (ok(cores.escuro)) { r.deep = cores.escuro; r.fg = cores.escuro; }
  return r;
}

/** Ícones de traço simples (sem fonte externa). */
const ICONE = {
  agenda: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  conversa: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  selo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-2.5 5 2.5-1.5-7.5"/></svg>',
  pessoa: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5"/></svg>',
  plano: '<svg viewBox="0 0 24 24"><path d="M6 3.5h9l4 4V20.5H6z"/><path d="M9 12h7M9 16h5"/></svg>',
  local: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
};

/**
 * HTML completo da página, no esqueleto aprovado (formato dos sites de cliente da evopixel, 10/11/2026):
 * foto larga retangular, promessa com a última linha em itálico, quem atende, botão escuro e link, itens de confiança,
 * faixa de diferenciais, profissional com selo, tratamentos centralizados, faixa escura, dúvidas e rodapé. Nada de arco.
 * `previa: true` mostra a faixa avisando que é uma prévia.
 */
export function montarPaginaClinica(d, { previa = false } = {}) {
  const wa = d.whatsapp ? `https://wa.me/${d.whatsapp}?text=${encodeURIComponent('Olá! Vi a página e gostaria de agendar uma avaliação.')}` : '#contato';
  const local = [d.cidade, d.uf].filter(Boolean).join(' · ');
  const quem = d.pessoa ? d.nome : `a equipe ${d.nome}`;
  const c = { ...(PALETAS[d.area] || PALETAS.estetica), ...coresDaMarca(d.cores) };
  const principal = d.procedimentos[0]?.titulo || d.rotulo;
  const titulo = d.cidade ? `${esc(principal)}<br><em>em ${esc(d.cidade)}</em>` : esc(principal);
  const frase = d.frase ? `${d.frase}.` : 'Avaliação individual, para indicar só o que faz sentido para você.';
  const foto = d.foto ? `<img src="${esc(d.foto)}" alt="${esc(d.nome)}">` : `<div class="monograma" aria-hidden="true">${esc(iniciais(d.nome))}</div>`;
  // Topo: a foto real da pessoa quando é nítida (converte mais: ela se reconhece); senão o ambiente gerado (IA, sem pessoas).
  // Com a foto no topo, o ambiente vai para o fundo da faixa escura.
  const pessoaNoTopo = Boolean(d.foto && (d.fotoNitida || !d.ambiente));
  const topo = pessoaNoTopo ? foto : `<img src="${esc(d.ambiente)}" alt="">`;
  const fundoBanda = pessoaNoTopo && d.ambiente ? ` style="background-image:linear-gradient(rgba(0,0,0,.62), rgba(0,0,0,.62)), url('${esc(d.ambiente)}')"` : '';
  const mini = d.foto ? `<img src="${esc(d.foto)}" alt="">` : `<span class="ini">${esc(iniciais(d.nome))}</span>`;
  const atende = d.recepcao ? `A recepção responde e marca a avaliação com <b>${esc(d.nome)}</b>` : `Avaliação com <b>${esc(d.nome)}</b>`;
  const confianca = [
    d.registro ? ['selo', esc(d.registro)] : ['pessoa', 'Avaliação individual'],
    ['agenda', 'Atendimento com hora marcada'],
    ['conversa', d.recepcao ? 'Resposta pelo WhatsApp' : 'Resposta direta pelo WhatsApp'],
  ];
  const diferenciais = [
    ['pessoa', 'Avaliação individual', 'O plano parte do seu caso.'],
    ['plano', 'Plano explicado', 'Cada etapa antes de começar.'],
    ['agenda', 'Hora marcada', 'Sem espera na recepção.'],
    ['local', d.cidade ? `Em ${d.cidade}` : 'Perto de você', 'Endereço confirmado ao agendar.'],
    ['conversa', 'Pelo WhatsApp', 'Para tirar dúvidas e agendar.'],
  ];
  const cards = d.procedimentos.map((p) => `<article class="card"><h3>${esc(p.titulo)}</h3>${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}</article>`).join('');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.nome)} · ${esc(d.rotulo)}${d.cidade ? ` em ${esc(d.cidade)}` : ''}</title>
<meta name="description" content="${esc(d.rotulo)}${d.cidade ? ` em ${esc(d.cidade)}` : ''} com ${esc(d.nome)}. Agende sua avaliação pelo WhatsApp.">
<style>
  :root { --bg:${c.bg}; --surface:${c.surface}; --fg:${c.fg}; --muted:${c.muted}; --accent:${c.accent}; --deep:${c.deep}; --line:${c.line}; --claro:${c.claro};
          --serif:"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif; }
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; }
  body { margin:0; background:var(--bg); color:var(--fg); font:16px/1.6 "Segoe UI", system-ui, -apple-system, Arial, sans-serif; -webkit-font-smoothing:antialiased; }
  a { color:inherit; }
  svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; flex:none; }
  .faixa { background:var(--deep); color:var(--claro); font-size:10.5px; text-align:center; padding:5px 14px; letter-spacing:.16em; text-transform:uppercase; }
  .topo { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:14px 6%; max-width:1240px; margin:0 auto; }
  .assinatura { font-family:var(--serif); font-size:17px; letter-spacing:.01em; }
  .topo a.mini { font-size:13px; text-decoration:none; background:var(--deep); color:#fff; padding:8px 16px; border-radius:8px; white-space:nowrap; }
  .hero { position:relative; }
  .foto { margin:0; height:clamp(250px, 36vh, 340px); overflow:hidden; background:var(--surface); position:relative; }
  .foto.pessoa { height:clamp(330px, 50vh, 440px); }
  .foto img { width:100%; height:100%; object-fit:cover; object-position:center 20%; display:block; }
  .foto::after { content:""; position:absolute; inset:auto 0 0 0; height:38%; background:linear-gradient(transparent, var(--bg)); }
  .foto.pessoa + .texto { margin-top:0; padding-top:22px; }
  .foto.pessoa::after { height:14%; background:linear-gradient(transparent, color-mix(in srgb, var(--bg) 85%, transparent)); }
  .monograma { height:100%; display:grid; place-items:center; font-family:var(--serif); font-size:88px; color:var(--claro); background:linear-gradient(135deg, var(--accent), var(--deep)); }
  .texto { padding:4px 6% 34px; max-width:1240px; margin:-26px auto 0; position:relative; }
  .rotulo { text-transform:uppercase; letter-spacing:.18em; font-size:11px; color:var(--accent); margin:0 0 10px; display:flex; align-items:center; gap:10px; font-weight:600; }
  .rotulo::before { content:""; width:24px; height:1.5px; background:var(--accent); }
  h1 { font-family:var(--serif); font-weight:400; font-size:clamp(34px, 9.4vw, 64px); line-height:1.04; margin:0; letter-spacing:-.01em; }
  h1 em { color:var(--accent); }
  .sub { color:var(--muted); font-size:15.5px; line-height:1.5; max-width:32em; margin:12px 0 14px; }
  .quem { display:flex; align-items:center; gap:10px; font-size:14px; margin:0 0 16px; }
  .quem > img, .quem > .ini { width:34px; height:34px; border-radius:50%; object-fit:cover; flex:none; border:2px solid #fff; box-shadow:0 0 0 1px var(--line); }
  .quem > .ini { display:grid; place-items:center; background:var(--accent); color:#fff; font-size:12px; }
  .acoes { display:flex; align-items:center; gap:18px; flex-wrap:wrap; }
  .cta { display:inline-flex; align-items:center; gap:10px; background:var(--deep); color:#fff; text-decoration:none; padding:14px 22px; border-radius:8px; font-weight:600; font-size:15px; }
  .cta::after { content:"→"; font-weight:400; }
  .link { font-size:14.5px; text-decoration:underline; text-underline-offset:4px; color:var(--fg); }
  .confianca { list-style:none; padding:0; margin:20px 0 0; display:grid; gap:8px; }
  .confianca li { display:flex; align-items:center; gap:9px; font-size:13.5px; color:var(--muted); }
  .confianca svg { color:var(--accent); width:18px; height:18px; }
  .difs { border-top:1px solid var(--line); border-bottom:1px solid var(--line); background:#fff; }
  .difs ul { list-style:none; margin:0 auto; padding:22px 6%; max-width:1240px; display:grid; grid-template-columns:1fr 1fr; gap:18px 14px; }
  .difs li { display:grid; gap:4px; font-size:13px; color:var(--muted); }
  .difs b { color:var(--fg); font-size:14px; }
  .difs svg { color:var(--accent); width:24px; height:24px; }
  section { max-width:1140px; margin:0 auto; padding:52px 6%; }
  h2 { font-family:var(--serif); font-weight:400; font-size:clamp(28px, 6vw, 40px); line-height:1.1; margin:0 0 18px; }
  h2 em { color:var(--accent); }
  .pro { display:grid; gap:26px; align-items:center; }
  .pro .ft { position:relative; border-radius:16px; overflow:hidden; aspect-ratio:4/5; background:var(--surface); max-width:420px; }
  .pro .ft img { width:100%; height:100%; object-fit:cover; object-position:center 20%; }
  .pro .ft .monograma { font-size:72px; }
  .selo { position:absolute; right:14px; bottom:14px; width:84px; height:84px; border-radius:50%; background:var(--deep); color:var(--claro); display:grid; place-items:center; text-align:center; font-size:10px; letter-spacing:.12em; text-transform:uppercase; line-height:1.3; padding:10px; }
  .lista { list-style:none; padding:0; margin:16px 0 0; display:grid; gap:10px; }
  .lista li { display:flex; gap:10px; align-items:flex-start; }
  .lista svg { color:var(--accent); margin-top:3px; }
  .centro { text-align:center; }
  .cards { display:grid; gap:14px; text-align:left; margin-top:8px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:14px; padding:20px 22px; }
  .card h3 { margin:0 0 6px; font-size:17px; font-family:var(--serif); font-weight:400; }
  .card p { margin:0; color:var(--muted); font-size:14.5px; }
  .banda { background:var(--deep); background-size:cover; background-position:center; color:#f3ebe3; }
  .banda div { max-width:1140px; margin:0 auto; padding:44px 6%; display:grid; gap:18px; }
  .banda h2 { color:#fff; margin:0; }
  .banda p { margin:0; color:rgba(255,255,255,.72); }
  .banda .cta { background:var(--claro); color:var(--deep); justify-self:start; }
  details { border-bottom:1px solid var(--line); padding:16px 0; }
  summary { cursor:pointer; font-weight:600; }
  details p { color:var(--muted); margin:8px 0 0; }
  footer { max-width:1140px; margin:0 auto; padding:30px 6% 90px; color:var(--muted); font-size:13px; border-top:1px solid var(--line); display:grid; gap:4px; }
  .flutuante { position:fixed; right:18px; bottom:18px; background:#1f8f4e; color:#fff; text-decoration:none; font-weight:600; padding:13px 18px; border-radius:99px; box-shadow:0 10px 24px -10px rgba(0,0,0,.45); font-size:15px; }
  @media (min-width:860px) {
    .hero { min-height:calc(100vh - 90px); display:flex; align-items:center; }
    .foto { position:absolute; inset:0 0 0 44%; height:auto; }
    .foto::after { inset:0 auto 0 0; width:45%; height:auto; background:linear-gradient(90deg, var(--bg), transparent); }
  /* The person's photo keeps its mobile height and short fade only on the phone (bug seen 21/12: face cut, stray strip). */
  .foto.pessoa { height:auto; }
  .foto.pessoa::after { height:auto; width:30%; background:linear-gradient(90deg, var(--bg), transparent); }
    .texto { margin:0 auto; width:100%; padding:40px 6%; }
    .texto > * { max-width:520px; }
    .confianca { grid-auto-flow:column; justify-content:start; gap:22px; }
    .difs ul { grid-template-columns:repeat(5, 1fr); }
    .difs li + li { border-left:1px solid var(--line); padding-left:18px; }
    .pro { grid-template-columns:.9fr 1.1fr; gap:56px; }
    .cards { grid-template-columns:repeat(${Math.min(4, Math.max(2, d.procedimentos.length))}, 1fr); }
    .banda div { grid-template-columns:1fr auto; align-items:center; }
  }
</style>
</head>
<body>
${previa ? '<div class="faixa">Prévia · Gabriel Batista Digital</div>' : ''}
<header class="topo">
  <span class="assinatura">${esc(d.nome)}</span>
  <a class="mini" href="${esc(wa)}">Agendar</a>
</header>

<div class="hero">
  <figure class="foto${pessoaNoTopo ? ' pessoa' : ''}">${topo}</figure>
  <div class="texto">
    <p class="rotulo">${esc(d.rotulo)}${d.cidade ? ` · ${esc(d.cidade)}` : ''}</p>
    <h1>${titulo}</h1>
    <p class="sub">${esc(frase)}</p>
    <p class="quem">${pessoaNoTopo ? '' : mini}<span>${atende}</span></p>
    <div class="acoes">
      <a class="cta" href="${esc(wa)}">Agendar avaliação</a>
      <a class="link" href="#tratamentos">Ver tratamentos</a>
    </div>
    <ul class="confianca">${confianca.map(([ic, tx]) => `<li>${ICONE[ic]}${tx}</li>`).join('')}</ul>
  </div>
</div>

<div class="difs"><ul>${diferenciais.map(([ic, b, tx]) => `<li>${ICONE[ic]}<b>${esc(b)}</b>${esc(tx)}</li>`).join('')}</ul></div>

<section>
  <div class="pro">
    <div class="ft">${foto}<div class="selo">${d.registro ? esc(d.registro) : esc(d.rotulo)}</div></div>
    <div>
      <p class="rotulo">Quem atende</p>
      <h2>${d.pessoa ? `Conheça <em>${esc(d.nome)}</em>` : `Conheça <em>a equipe ${esc(d.nome)}</em>`}</h2>
      <p class="sub">${d.recepcao ? `A recepção responde pelo WhatsApp e marca a avaliação com ${esc(d.nome)}.` : `Pelo WhatsApp, direto com ${esc(quem)}.`}</p>
      <ul class="lista">
        <li>${ICONE.check}Avaliação antes de qualquer procedimento</li>
        <li>${ICONE.check}Plano explicado, com cada etapa</li>
        <li>${ICONE.check}Atendimento com hora marcada${d.cidade ? ` em ${esc(d.cidade)}` : ''}</li>
      </ul>
    </div>
  </div>
</section>

<section id="tratamentos" class="centro">
  <p class="rotulo" style="justify-content:center">Tratamentos</p>
  <h2>Diferentes cuidados.<br><em>Um plano para você.</em></h2>
  <div class="cards">${cards}</div>
</section>

<div class="banda" id="contato"${fundoBanda}><div>
  <div>
    <h2>Atendimento${d.cidade ? ` em ${esc(d.cidade)}` : ''}</h2>
    <p>Horários e endereço confirmados pelo WhatsApp, na hora de agendar.</p>
  </div>
  <a class="cta" href="${esc(wa)}">Falar no WhatsApp</a>
</div></div>

<section>
  <h2>Dúvidas frequentes</h2>
  <details open><summary>Preciso fazer a avaliação antes do procedimento?</summary><p>Sim. É nela que se define o que é indicado para você, com segurança.</p></details>
  <details><summary>Como é a primeira consulta?</summary><p>Você conta o que deseja, tira as dúvidas e recebe o plano, com cada etapa explicada.</p></details>
  <details><summary>Como faço para agendar?</summary><p>Pelo botão do WhatsApp nesta página${d.recepcao ? ', no horário de atendimento' : ''}.</p></details>
</section>

<footer>
  <div>${esc(d.nome)}${local ? ` · ${esc(local)}` : ''}${d.instagram ? ` · Instagram @${esc(d.instagram)}` : ''}</div>
  ${d.registro ? `<div>Responsável técnica: ${esc(d.nome)} · ${esc(d.registro)}</div>` : ''}
  <div>As informações desta página não substituem a consulta. Resultados variam de pessoa para pessoa.</div>
</footer>

<a class="flutuante" href="${esc(wa)}">WhatsApp</a>
</body>
</html>`;
}
export { AREAS, maiuscula };
