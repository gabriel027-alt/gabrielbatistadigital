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
  const contato = (lead.contatoNome || '').trim();
  const completo = [lead.instagram?.nomePerfil, lead.empresa].map((n) => String(n || '').trim())
    .find((n) => contato && n.length > contato.length && n.toLowerCase().startsWith(contato.toLowerCase()));
  const nome = (completo || contato || lead.instagram?.nomePerfil || lead.empresa || '').trim();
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
  };
}

/** HTML completo da página. `previa: true` mostra a faixa avisando que é uma prévia. */
export function montarPaginaClinica(d, { previa = false } = {}) {
  const wa = d.whatsapp ? `https://wa.me/${d.whatsapp}?text=${encodeURIComponent('Olá! Vi a página e gostaria de agendar uma avaliação.')}` : '#contato';
  const local = [d.cidade, d.uf].filter(Boolean).join(' · ');
  const quem = d.pessoa ? d.nome : `a equipe ${d.nome}`;
  const cards = d.procedimentos.map((p) => `<article class="card"><h3>${esc(p.titulo)}</h3><p>${esc(p.descricao)}</p></article>`).join('');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.nome)} · ${esc(d.rotulo)}${d.cidade ? ` em ${esc(d.cidade)}` : ''}</title>
<meta name="description" content="${esc(d.rotulo)}${d.cidade ? ` em ${esc(d.cidade)}` : ''} com ${esc(d.nome)}. Agende sua avaliação pelo WhatsApp.">
<style>
  :root { --bg:#f7f3ee; --surface:#efe8e0; --fg:#2b2622; --muted:#6f645c; --accent:#9b6b5b; --deep:#3d2f2a; --line:#e2d8cd; }
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; }
  body { margin:0; background:var(--bg); color:var(--fg); font:16px/1.6 "Segoe UI", system-ui, -apple-system, Arial, sans-serif; }
  a { color:inherit; }
  .faixa { background:var(--deep); color:#f3e7dc; font-size:12.5px; text-align:center; padding:7px 14px; letter-spacing:.02em; }
  .topo { display:flex; justify-content:space-between; align-items:center; padding:16px 22px; max-width:1080px; margin:0 auto; }
  .assinatura { font-family:Georgia, "Times New Roman", serif; font-size:18px; }
  .topo a.mini { font-size:14px; text-decoration:none; border:1px solid var(--line); padding:7px 14px; border-radius:99px; }
  .hero { max-width:1080px; margin:0 auto; padding:26px 22px 48px; display:grid; gap:30px; align-items:center; }
  .selo { width:132px; height:132px; border-radius:50%; display:grid; place-items:center; font-family:Georgia, serif; font-size:44px; color:#fff;
          background:radial-gradient(circle at 30% 25%, #c79a87, var(--accent) 55%, var(--deep)); box-shadow:0 18px 40px -18px rgba(61,47,42,.55); }
  .rotulo { text-transform:uppercase; letter-spacing:.16em; font-size:12px; color:var(--accent); margin:0 0 10px; }
  h1 { font-family:Georgia, "Times New Roman", serif; font-weight:400; font-size:clamp(34px, 8vw, 58px); line-height:1.05; margin:0; }
  .sub { color:var(--muted); font-size:17px; max-width:34em; margin:14px 0 24px; }
  .cta { display:inline-flex; align-items:center; gap:10px; background:var(--deep); color:#fff; text-decoration:none; padding:15px 24px; border-radius:99px; font-weight:600; }
  .cta::before { content:""; width:9px; height:9px; border-radius:50%; background:#7fd49a; }
  .nota-cta { display:block; color:var(--muted); font-size:13px; margin-top:10px; }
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
    .hero { grid-template-columns:1fr auto; padding:60px 22px 70px; }
    .selo { width:220px; height:220px; font-size:72px; order:2; }
    .cards { grid-template-columns:1fr 1fr; }
    .passos { grid-template-columns:repeat(3, 1fr); }
    .local { grid-template-columns:1fr auto; align-items:center; padding:40px; }
  }
</style>
</head>
<body>
${previa ? '<div class="faixa">Prévia feita por Gabriel Batista Digital com informações públicas do Instagram</div>' : ''}
<header class="topo">
  <span class="assinatura">${esc(d.nome)}</span>
  <a class="mini" href="${esc(wa)}">Agendar</a>
</header>

<div class="hero">
  <div class="selo" aria-hidden="true">${esc(iniciais(d.nome))}</div>
  <div>
    <p class="rotulo">${esc(d.rotulo)}${d.cidade ? ` em ${esc(d.cidade)}` : ''}</p>
    <h1>${esc(d.nome)}</h1>
    <p class="sub">Cada tratamento começa por uma avaliação individual, para indicar só o que faz sentido para você e manter o resultado natural.</p>
    <a class="cta" href="${esc(wa)}">Agendar avaliação pelo WhatsApp</a>
    <span class="nota-cta">${d.recepcao ? 'Resposta rápida, no horário de atendimento.' : `Você fala direto com ${esc(quem)}.`}</span>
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
