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
  const procedimentos = [...citados, ...lista.filter((p) => !citados.includes(p))].slice(0, 4).map(([, titulo, descricao]) => ({ titulo, descricao }));
  return {
    nome,
    pessoa: /^dra?\.?\s/i.test(nome),
    cidade,
    uf: lead.regiao || '',
    area,
    rotulo: AREAS[area].rotulo,
    publico: AREAS[area].publico,
    procedimentos,
    whatsapp: lead.whatsapp?.numero || '',
    instagram: lead.instagram?.usuario || '',
    registro: lead.registroConselho || '',
    recepcao: Boolean(lead.secretaria),
    frase: limparFrase(lead.previaFrase) || fraseDaBio(lead.instagram?.bioTexto),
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

/** HTML completo da página. `previa: true` mostra a faixa avisando que é uma prévia. */
export function montarPaginaClinica(d, { previa = false } = {}) {
  const wa = d.whatsapp ? `https://wa.me/${d.whatsapp}?text=${encodeURIComponent('Olá! Vi a página e gostaria de agendar uma avaliação.')}` : '#contato';
  const local = [d.cidade, d.uf].filter(Boolean).join(' · ');
  const quem = d.pessoa ? d.nome : `a equipe ${d.nome}`;
  const cards = d.procedimentos.map((p) => `<article class="card"><h3>${esc(p.titulo)}</h3><p>${esc(p.descricao)}</p></article>`).join('');
  const c = PALETAS[d.area] || PALETAS.estetica;
  // Nome em duas linhas: "Dra. Carolina" / "Centenaro" (o sobrenome em itálico).
  const palavras = d.nome.split(/\s+/);
  const titulo = d.pessoa && palavras.length >= 3
    ? `${esc(palavras.slice(0, -1).join(' '))}<br><em>${esc(palavras.at(-1))}</em>`
    : esc(d.nome);
  const frase = d.frase ? `${d.frase}.` : 'Avaliação individual, para indicar só o que faz sentido para você.';
  const retrato = d.foto
    ? `<img src="${esc(d.foto)}" alt="${esc(d.nome)}">`
    : `<div class="monograma" aria-hidden="true">${esc(iniciais(d.nome))}</div>`;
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
  .faixa { position:absolute; top:0; left:0; right:0; z-index:5; color:var(--muted); font-size:10.5px; text-align:center; padding:5px 14px; letter-spacing:.14em; text-transform:uppercase; }
  .topo { display:flex; justify-content:space-between; align-items:center; padding:28px 24px 10px; max-width:1180px; margin:0 auto; position:relative; }
  .assinatura { font-size:11.5px; letter-spacing:.24em; text-transform:uppercase; }
  .topo a.mini { font-size:13px; text-decoration:none; border:1px solid var(--fg); padding:7px 16px; border-radius:99px; letter-spacing:.02em; }
  .hero { max-width:1180px; margin:0 auto; padding:8px 24px 48px; display:grid; gap:22px; position:relative; }
  .hero::before { content:""; position:absolute; inset:auto -40% 40% 30%; height:420px; background:radial-gradient(closest-side, var(--claro), transparent); opacity:.9; z-index:-1; }
  .retrato { position:relative; margin:0; height:clamp(300px, 43vh, 420px); border-radius:999px 999px 28px 28px; overflow:hidden; background:var(--surface);
             box-shadow:0 30px 60px -34px rgba(0,0,0,.45); outline:1px solid var(--line); outline-offset:7px; }
  .retrato img { width:100%; height:100%; object-fit:cover; object-position:center 22%; display:block; }
  .retrato .arroba { position:absolute; left:14px; bottom:14px; background:rgba(255,255,255,.82); backdrop-filter:blur(6px); color:var(--fg); font-size:12px; padding:6px 12px; border-radius:99px; letter-spacing:.02em; }
  .monograma { height:100%; display:grid; place-items:center; font-family:var(--serif); font-size:96px; color:var(--claro);
               background:radial-gradient(circle at 50% 30%, var(--accent), var(--deep)); letter-spacing:.06em; }
  .rotulo { text-transform:uppercase; letter-spacing:.2em; font-size:11.5px; color:var(--accent); margin:0 0 10px; display:flex; align-items:center; gap:10px; }
  .rotulo::before { content:""; width:26px; height:1px; background:var(--accent); }
  h1 { font-family:var(--serif); font-weight:400; font-size:clamp(38px, 10.5vw, 72px); line-height:1; margin:0; letter-spacing:-.01em; }
  h1 em { color:var(--accent); }
  .sub { color:var(--muted); font-size:16.5px; line-height:1.5; max-width:30em; margin:14px 0 20px; font-family:var(--serif); font-style:italic; }
  .cta { display:inline-flex; align-items:center; gap:10px; background:var(--deep); color:#fff; text-decoration:none; padding:15px 24px; border-radius:99px; font-weight:600; font-size:15.5px; }
  .cta::after { content:"→"; font-weight:400; }
  .nota-cta { display:block; color:var(--muted); font-size:12.5px; margin-top:10px; }
  .chips { list-style:none; display:flex; flex-wrap:wrap; gap:8px; padding:0; margin:18px 0 0; }
  .chips li { font-size:12.5px; border:1px solid var(--line); background:rgba(255,255,255,.55); padding:5px 12px; border-radius:99px; color:var(--fg); }
  section { max-width:1080px; margin:0 auto; padding:44px 22px; }
  h2 { font-family:Georgia, serif; font-weight:400; font-size:clamp(26px, 5vw, 36px); margin:0 0 22px; }
  .cards { display:grid; gap:14px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:18px; padding:20px 22px; }
  .card h3 { margin:0 0 6px; font-size:17px; }
  .card p { margin:0; color:var(--muted); font-size:15px; }
  .passos { display:grid; gap:14px; counter-reset:p; }
  .passo { background:var(--surface); border-radius:18px; padding:20px 22px; }
  .passo::before { counter-increment:p; content:counter(p); font-family:Georgia, serif; font-size:28px; color:var(--accent); display:block; line-height:1; margin-bottom:8px; }
  .passo b { display:block; margin-bottom:4px; }
  .passo span { color:var(--muted); font-size:15px; }
  .local { background:var(--deep); color:#f3e7dc; border-radius:24px; padding:30px 26px; display:grid; gap:18px; }
  .local h2 { color:#fff; margin:0; }
  .local p { margin:0; color:#d9c8bb; }
  .local .cta { background:#f3e7dc; color:var(--deep); justify-self:start; }
  details { border-bottom:1px solid var(--line); padding:14px 0; }
  summary { cursor:pointer; font-weight:600; }
  details p { color:var(--muted); margin:8px 0 0; }
  footer { max-width:1080px; margin:0 auto; padding:30px 22px 90px; color:var(--muted); font-size:13px; border-top:1px solid var(--line); }
  .flutuante { position:fixed; right:18px; bottom:18px; background:#1f8f4e; color:#fff; text-decoration:none; font-weight:600; padding:13px 18px; border-radius:99px; box-shadow:0 10px 24px -10px rgba(0,0,0,.45); font-size:15px; }
  @media (min-width:860px) {
    .hero { grid-template-columns:1.1fr .9fr; gap:64px; align-items:center; padding:24px 24px 70px; min-height:calc(100vh - 80px); }
    .retrato { order:2; height:min(560px, 74vh); }
    .sub { font-size:19px; }
    .cards { grid-template-columns:1fr 1fr; }
    .passos { grid-template-columns:repeat(3, 1fr); }
    .local { grid-template-columns:1fr auto; align-items:center; padding:40px; }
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
  <figure class="retrato">${retrato}${d.instagram ? `<span class="arroba">@${esc(d.instagram)}</span>` : ''}</figure>
  <div>
    <p class="rotulo">${esc(d.rotulo)}${d.cidade ? ` · ${esc(d.cidade)}` : ''}</p>
    <h1>${titulo}</h1>
    <p class="sub">${esc(frase)}</p>
    <a class="cta" href="${esc(wa)}">Agendar avaliação</a>
    <span class="nota-cta">${d.recepcao ? 'Pelo WhatsApp, no horário de atendimento.' : `Pelo WhatsApp, direto com ${esc(quem)}.`}</span>
    <ul class="chips">${d.destaques.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  </div>
</div>

<section id="procedimentos">
  <h2>Procedimentos</h2>
  <div class="cards">${cards}</div>
</section>

<section>
  <h2>Como é a primeira consulta</h2>
  <div class="passos">
    <div class="passo"><b>Conversa</b><span>Você conta o que deseja mudar e tira as suas dúvidas.</span></div>
    <div class="passo"><b>Avaliação</b><span>Análise do rosto e da pele, para entender o que é indicado no seu caso.</span></div>
    <div class="passo"><b>Plano</b><span>Você recebe o plano de tratamento, com cada etapa explicada.</span></div>
  </div>
</section>

<section id="contato">
  <div class="local">
    <div>
      <h2>Atendimento${d.cidade ? ` em ${esc(d.cidade)}` : ''}</h2>
      <p>Horários e endereço confirmados pelo WhatsApp, na hora de agendar.</p>
    </div>
    <a class="cta" href="${esc(wa)}">Falar no WhatsApp</a>
  </div>
</section>

<section>
  <h2>Dúvidas frequentes</h2>
  <details open><summary>Preciso fazer a avaliação antes do procedimento?</summary><p>Sim. É nela que se define o que é indicado para você, com segurança.</p></details>
  <details><summary>O resultado fica natural?</summary><p>O plano é pensado para respeitar os traços do seu rosto. Cada caso é avaliado individualmente.</p></details>
  <details><summary>Como faço para agendar?</summary><p>Pelo botão do WhatsApp nesta página.</p></details>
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
