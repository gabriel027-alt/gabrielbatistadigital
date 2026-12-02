/**
 * Função executada dentro da página (page.evaluate). Não pode usar nada de fora.
 * Devolve medições cruas; a interpretação fica em achados.js (testável sem navegador).
 * Marca elementos com `data-prosp` para a captura recortada de cada achado.
 */
export function medirPagina() {
  const CTA = /\b(free quote|get (?:a |my |your )?(?:free |instant )?quote|request (?:a )?quote|quote|estimate|book(?: now| online| a cleaning| my)?|schedule|get started|contact us|call now|text us|request|appointment|orçamento|agendar|fale conosco|contato|presupuesto|cotizaci[oó]n|reservar|cita|contacto)\b/i;
  const CAMPO = /(name|nome|nombre|e-?mail|correo|phone|tel|telefone|tel[eé]fono|zip|cep|address|bed|bath)/i;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dw = screen.width;
  const dh = screen.height;
  const escala = window.visualViewport ? window.visualViewport.scale : 1;
  const doc = document.documentElement;
  document.querySelectorAll('[data-prosp]').forEach((el) => el.removeAttribute('data-prosp'));

  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (typeof el.checkVisibility === 'function') return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true });
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0;
  };
  const fixo = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const p = getComputedStyle(e).position;
      if (p === 'fixed' || p === 'sticky') return true;
    }
    return false;
  };
  const topoAbs = (el) => Math.round(el.getBoundingClientRect().top + (fixo(el) ? 0 : window.scrollY));
  const texto = (el) => (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  const marcar = (el, nome) => { if (el && !el.hasAttribute('data-prosp')) el.setAttribute('data-prosp', nome); };

  // Viewport: ausente, largura fixa ou device-width (lido do DOM final, depois dos scripts).
  const metaVp = document.querySelector('meta[name="viewport" i]');
  const vpConteudo = metaVp ? metaVp.getAttribute('content') : null;
  const tipoViewport = !vpConteudo ? 'ausente' : /width\s*=\s*device-width/i.test(vpConteudo) ? 'device-width' : /width\s*=\s*\d+/i.test(vpConteudo) ? 'largura-fixa' : 'outro';

  const h1 = [...document.querySelectorAll('h1')].find(visivel);
  const clicaveis = [...document.querySelectorAll('a, button, input[type=submit], input[type=button], [role=button]')].filter(visivel);
  const ctasEl = clicaveis
    .map((el) => ({ el, t: texto(el) }))
    .filter(({ t }) => t && t.length <= 60 && CTA.test(t));
  const ctas = ctasEl
    .map(({ el, t }) => {
      const href = el.getAttribute('href') || '';
      let outraPagina = false;
      try {
        if (href && !/^(#|tel:|sms:|mailto:|javascript)/i.test(href)) {
          const u = new URL(href, location.href);
          outraPagina = u.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '') || u.host !== location.host;
        }
      } catch { /* ignora href inválido */ }
      return { el, texto: t.slice(0, 60), href: href.slice(0, 200), topo: topoAbs(el), fixo: fixo(el), outraPagina };
    })
    .sort((a, b) => a.topo - b.topo);
  if (ctas[0]) marcar(ctas[0].el, 'cta');

  // Campos de pedido (nome, e-mail, telefone) visíveis, dentro ou fora de <form>.
  const campos = [...document.querySelectorAll('input, textarea, select')]
    .filter((c) => !['hidden', 'submit', 'button', 'checkbox', 'radio', 'search'].includes((c.type || '').toLowerCase()) && visivel(c))
    .filter((c) => {
      if (CAMPO.test(`${c.name} ${c.id} ${c.placeholder || ''} ${c.getAttribute('aria-label') || ''} ${c.autocomplete || ''} ${c.type}`)) return true;
      // Calculadora de orçamento (controle deslizante, número ou lista de quartos/banheiros) também é pedido.
      if (!/^(range|number|select-one)$/i.test(c.type)) return false;
      let ctx = c;
      for (let i = 0; i < 3 && ctx.parentElement; i += 1) ctx = ctx.parentElement;
      return /bed|bath|quarto|banheiro|habitaci|baño|quote|price|estimate|orçamento|presupuesto|sq\.? ?ft/i.test(ctx.innerText || '');
    })
    .map((c) => ({ el: c, topo: topoAbs(c), rotulo: (c.placeholder || c.getAttribute('aria-label') || c.name || c.type || '').slice(0, 40) }))
    .sort((a, b) => a.topo - b.topo);
  // Widgets de orçamento em iframe: conteúdo legível com campos, ou fornecedor conhecido de agendamento/formulário.
  const WIDGET = /book|quote|estimate|calculat|pricing|schedul|form|launch27|bookingkoala|maidcentral|jobber|housecall|jotform|typeform|hubspot|leadconnector|gohighlevel|calendly|acuity/i;
  for (const f of document.querySelectorAll('iframe')) {
    if (!visivel(f)) continue;
    const r = f.getBoundingClientRect();
    if (r.width < 200 || r.height < 120) continue;
    let comCampos = false;
    try { comCampos = Boolean(f.contentDocument && f.contentDocument.querySelector('input:not([type=hidden]), select, textarea, [role=slider]')); } catch { /* outra origem */ }
    if (comCampos || WIDGET.test(f.src || '')) campos.push({ el: f, topo: topoAbs(f), rotulo: comCampos ? 'widget de orçamento (iframe)' : `widget (${new URL(f.src, location.href).hostname})` });
  }
  campos.sort((a, b) => a.topo - b.topo);
  if (campos[0]) marcar(campos[0].el.tagName === 'IFRAME' ? campos[0].el : campos[0].el.closest('form') || campos[0].el.parentElement, 'form');

  const tels = [...document.querySelectorAll('a[href^="tel:"]')].filter(visivel).map((a) => ({ texto: texto(a).slice(0, 40), topo: topoAbs(a) }));
  const corpo = document.body ? document.body.innerText : '';
  const telefoneNoTexto = (corpo.match(/\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/) || [null])[0];
  const digitos = (s) => (s || '').replace(/\D/g, '');
  const telefoneEmSms = Boolean(telefoneNoTexto) && [...document.querySelectorAll('a[href^="sms:"]')].some((a) => digitos(a.getAttribute('href')).endsWith(digitos(telefoneNoTexto)));
  if (telefoneNoTexto && !tels.length) {
    // Recorte: de preferência o número solto no texto (fora de link e botão).
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let reserva = null;
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const pai = n.parentElement;
      if (!n.textContent.includes(telefoneNoTexto) || !pai || !visivel(pai)) continue;
      if (!pai.closest('a, button')) { reserva = pai; break; }
      reserva ??= pai;
    }
    marcar(reserva, 'tel');
  }

  const nav = document.querySelector('nav, header [role=navigation], header ul, .menu, #menu');
  if (nav) marcar(nav, 'nav');
  const navLinks = nav
    ? [...nav.querySelectorAll('a')].filter(visivel).map((a) => {
      const r = a.getBoundingClientRect();
      return { texto: texto(a).slice(0, 30), esquerda: Math.round(r.left + window.scrollX), direita: Math.round(r.right + window.scrollX) };
    }).slice(0, 12)
    : [];

  // Janelas sobrepostas (popups, banners fixos) e botão de chat.
  const sobrepostos = [];
  let chat = null;
  for (const el of document.querySelectorAll('body *')) {
    const st = getComputedStyle(el);
    if (st.position !== 'fixed' || !visivel(el)) continue;
    const r = el.getBoundingClientRect();
    const area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const fracao = area / (vw * vh);
    const ehTopo = r.top <= 2 && r.height < vh * 0.2;
    const ehChat = /chat|messenger|widget|leadconnector|intercom|tawk|drift|hubspot|crisp/i.test(`${el.id} ${el.className} ${el.tagName === 'IFRAME' ? el.src : ''}`);
    if (ehChat && r.width < 160 && r.height < 160 && !chat) chat = { largura: Math.round(r.width), altura: Math.round(r.height) };
    // Camada transparente sem texto (contêiner vazio) não cobre nada.
    const opaco = el.tagName === 'IFRAME' || (st.backgroundColor && !/rgba\(.*,\s*0\)|transparent/.test(st.backgroundColor)) || texto(el).length > 0;
    if (!ehTopo && fracao >= 0.2 && opaco && texto(el).length + (el.tagName === 'IFRAME' ? 1 : 0) > 0 && !sobrepostos.some((s) => s.el.contains(el))) {
      sobrepostos.push({ el, fracao: Math.round(fracao * 100), texto: texto(el).slice(0, 80), chat: ehChat });
    }
  }
  if (sobrepostos[0]) marcar(sobrepostos[0].el, 'sobreposicao');

  // WhatsApp público: links wa.me / api.whatsapp.com / whatsapp:// e número escrito perto da palavra "WhatsApp".
  const ondeEsta = (el) => (fixo(el) && !el.closest('header') ? 'botão flutuante' : el.closest('header, [class*="header" i], [class*="topbar" i]') ? 'cabeçalho' : el.closest('footer, [class*="footer" i], [class*="rodape" i]') ? 'rodapé' : 'corpo da página');
  const whatsapps = [];
  for (const a of document.querySelectorAll('a[href*="wa.me/" i], a[href*="api.whatsapp.com/send" i], a[href^="whatsapp://" i], a[href*="web.whatsapp.com/send" i]')) {
    const href = a.getAttribute('href') || '';
    const m = href.match(/wa\.me\/\+?(\d{10,15})/i) || href.match(/[?&]phone=\+?(\d{10,15})/i);
    if (!m) continue;
    whatsapps.push({ tipo: 'link', bruto: m[1], href: href.slice(0, 160), texto: texto(a).slice(0, 60), onde: ondeEsta(a), visivel: visivel(a), topo: visivel(a) ? topoAbs(a) : null });
    if (visivel(a)) marcar(a, 'whatsapp');
  }
  if (!whatsapps.length) {
    const re = /whats\s?app[^\d(+]{0,20}(\+?55\s?)?\(?(\d{2})\)?\s?(9?\d{4})[\s.-]?(\d{4})/i;
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const pai = n.parentElement;
      const trecho = (pai?.innerText || n.textContent || '').replace(/\s+/g, ' ');
      const m = trecho.match(re);
      if (m && pai && visivel(pai)) {
        whatsapps.push({ tipo: 'texto', bruto: `55${m[2]}${m[3]}${m[4]}`, texto: m[0].slice(0, 60), onde: ondeEsta(pai), visivel: true, topo: topoAbs(pai) });
        marcar(pai, 'whatsapp');
        break;
      }
    }
  }

  const emails = new Set();
  document.querySelectorAll('a[href^="mailto:"]').forEach((a) => emails.add(decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]).trim().toLowerCase()));
  (corpo.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).forEach((e) => emails.add(e.toLowerCase()));

  const linksContato = [...document.querySelectorAll('a[href]')]
    .filter((a) => /contact|contato|contacto|get-in-touch|about/i.test(`${a.getAttribute('href')} ${texto(a)}`))
    .map((a) => { try { return new URL(a.getAttribute('href'), location.href).href; } catch { return null; } })
    .filter((h) => h && h.startsWith(location.origin));

  const anos = [];
  for (const m of corpo.matchAll(/\b(?:since|est\.?|established(?: in)?|founded(?: in)?|serving [\w ,]{0,30} since|desde)\s+(19\d{2}|20\d{2})\b/gi)) anos.push({ trecho: m[0].slice(0, 80), ano: Number(m[1]) });
  for (const m of corpo.matchAll(/\b(?:over|more than|\+)?\s?(\d{1,2})\+?\s+years? (?:of experience|in business|serving|experience)\b/gi)) anos.push({ trecho: m[0].trim().slice(0, 80), anos: Number(m[1]) });
  const copyright = [...corpo.matchAll(/(?:©|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => Number(m[1])).sort().at(-1) || null;

  // Nome da empresa e avaliações declaradas nos dados estruturados.
  let avaliacoes = null;
  let schemaNome = null;
  document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const procurar = (o) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) return o.forEach(procurar);
        const tipo = [].concat(o['@type'] || []).join(' ');
        if (!schemaNome && o.name && /Organization|LocalBusiness|HouseCleaning|ProfessionalService|HomeAndConstructionBusiness|Dentist|MedicalBusiness/i.test(tipo)) schemaNome = String(o.name).slice(0, 80);
        if (o.aggregateRating && !avaliacoes) {
          avaliacoes = { nota: Number(o.aggregateRating.ratingValue), total: Number(o.aggregateRating.reviewCount || o.aggregateRating.ratingCount), fonte: 'JSON-LD aggregateRating', item: [tipo, o.name].filter(Boolean).join(': ').slice(0, 80) };
        }
        Object.values(o).forEach(procurar);
      };
      procurar(JSON.parse(s.textContent));
    } catch { /* JSON-LD inválido */ }
  });
  if (avaliacoes && avaliacoes.total) {
    const n = String(avaliacoes.total);
    const comVirgula = n.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const achado = corpo.match(new RegExp(`(?:${n}|${comVirgula})\\+?\\s*(?:\\S+\\s+){0,3}?(?:reviews|avaliações|reseñas|ratings)`, 'i'));
    avaliacoes.visivel = Boolean(achado);
    avaliacoes.trecho = achado ? achado[0].slice(0, 80) : null;
  }
  const og = document.querySelector('meta[property="og:site_name" i]');
  const logo = [...document.querySelectorAll('header img[alt], [class*="logo" i] img[alt], img[alt*="logo" i], a[class*="logo" i] img[alt]')].find((i) => visivel(i) && i.alt.trim().length > 2);

  const contratando = /\b(we'?re hiring|now hiring|join our team|careers|work with us|trabalhe conosco|estamos contratando|únete a nuestro equipo|empleo)\b/i.exec(corpo);
  const franquia = /\b(independently owned and operated|franchise(?:e|s)?|find a location|locations nationwide|franquia|franquicia)\b/i.exec(corpo);
  const p = [...document.querySelectorAll('main p, article p, p')].find((x) => visivel(x) && texto(x).length > 40);
  const fonteBase = p ? parseFloat(getComputedStyle(p).fontSize) : null;

  return {
    url: location.href,
    titulo: document.title.slice(0, 120),
    viewportMeta: vpConteudo,
    tipoViewport,
    larguraTela: vw,
    alturaTela: vh,
    // No celular emulado, conteúdo largo faz o Chrome afastar o zoom; a tela real continua com a largura do aparelho.
    larguraDispositivo: dw,
    alturaDispositivo: dh,
    escala: Math.round(escala * 1000) / 1000,
    larguraPagina: Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0),
    alturaPagina: Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0),
    h1: h1 ? { texto: texto(h1).slice(0, 120), topo: topoAbs(h1) } : null,
    ctas: ctas.slice(0, 8).map(({ el, ...resto }) => resto),
    formularioNaPagina: campos.length > 0,
    campos: campos.slice(0, 4).map(({ el, ...resto }) => resto),
    telefones: tels.slice(0, 3),
    telefoneNoTexto,
    telefoneEmSms,
    navLinks,
    sobreposicoes: sobrepostos.slice(0, 2).map(({ el, ...resto }) => resto),
    chat,
    emails: [...emails].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/i.test(e) && !/example|sentry|wixpress|domain\.com/i.test(e)).slice(0, 5),
    linksContato: [...new Set(linksContato)].slice(0, 3),
    whatsapps: whatsapps.slice(0, 4),
    anos: anos.slice(0, 3),
    copyright,
    avaliacoes,
    nomes: { ogSiteName: og ? og.getAttribute('content').slice(0, 80) : null, schemaNome, logoAlt: logo ? logo.alt.trim().slice(0, 80) : null },
    contratando: contratando ? contratando[0] : null,
    franquia: franquia ? franquia[0] : null,
    caracteres: corpo.length,
    fonteBase,
  };
}

/** Executada depois de abrir o menu de celular: botões de pedido que só aparecem dentro dele. */
export function ctasNoMenu() {
  // Só item de pedido conta; "Contact Us" é navegação comum, presente em quase todo menu.
  const CTA = /\b(free quote|quote|estimate|book(?: now| online)?|schedule|get started|request|appointment|orçamento|agendar|presupuesto|cotizaci[oó]n|reservar|cita)\b/i;
  return [...document.querySelectorAll('nav a, [class*="menu" i] a, [role="dialog"] a, [aria-modal] a, [class*="menu" i] button')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const ok = typeof el.checkVisibility === 'function' ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true;
      return ok && r.width > 2 && r.height > 2 && r.top < window.innerHeight && r.bottom > 0;
    })
    .map((el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((t) => t && t.length <= 60 && CTA.test(t))
    .slice(0, 3);
}
