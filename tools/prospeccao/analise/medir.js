/**
 * Função executada dentro da página (page.evaluate). Não pode usar nada de fora.
 * Devolve medições cruas; a interpretação fica em achados.js (testável sem navegador).
 */
export function medirPagina() {
  const CTA = /\b(free quote|get (?:a )?quote|request (?:a )?quote|quote|estimate|book(?: now| online)?|schedule|get started|contact us|call now|request|appointment|orçamento|agendar|fale conosco|contato|presupuesto|cotizaci[oó]n|reservar|cita|contacto)\b/i;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const doc = document.documentElement;
  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0;
  };
  const topoAbs = (el) => Math.round(el.getBoundingClientRect().top + window.scrollY);
  const texto = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();

  const metaVp = document.querySelector('meta[name="viewport" i]');
  const h1 = [...document.querySelectorAll('h1')].find(visivel);
  const clicaveis = [...document.querySelectorAll('a, button, input[type=submit], [role=button]')].filter(visivel);
  const ctas = clicaveis
    .map((el) => ({ el, t: texto(el) }))
    .filter(({ t }) => t && t.length <= 60 && CTA.test(t))
    .map(({ el, t }) => {
      const href = el.getAttribute('href') || '';
      let outraPagina = false;
      try {
        if (href && !href.startsWith('#') && !href.startsWith('tel:') && !href.startsWith('mailto:') && !href.startsWith('javascript')) {
          const u = new URL(href, location.href);
          outraPagina = u.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '') || u.host !== location.host;
        }
      } catch { /* ignora href inválido */ }
      return { texto: t.slice(0, 60), href: href.slice(0, 200), topo: topoAbs(el), outraPagina };
    })
    .sort((a, b) => a.topo - b.topo);

  const tels = [...document.querySelectorAll('a[href^="tel:"]')].filter(visivel).map((a) => ({ texto: texto(a).slice(0, 40), topo: topoAbs(a) }));
  const corpo = document.body ? document.body.innerText : '';
  const telefoneNoTexto = (corpo.match(/\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/) || [null])[0];

  const nav = document.querySelector('nav, header [role=navigation], header ul, .menu, #menu');
  const navLinks = nav
    ? [...nav.querySelectorAll('a')].filter(visivel).map((a) => ({ texto: texto(a).slice(0, 30), direita: Math.round(a.getBoundingClientRect().right + window.scrollX) })).slice(0, 12)
    : [];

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

  let avaliacoes = null;
  document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const procurar = (o) => {
        if (!o || typeof o !== 'object') return;
        if (o.aggregateRating) avaliacoes = { nota: Number(o.aggregateRating.ratingValue), total: Number(o.aggregateRating.reviewCount || o.aggregateRating.ratingCount) };
        Object.values(o).forEach(procurar);
      };
      procurar(JSON.parse(s.textContent));
    } catch { /* JSON-LD inválido */ }
  });

  const contratando = /\b(we'?re hiring|now hiring|join our team|careers|work with us|trabalhe conosco|estamos contratando|únete a nuestro equipo|empleo)\b/i.exec(corpo);
  const franquia = /\b(independently owned and operated|franchise(?:e|s)?|find a location|locations nationwide|franquia|franquicia)\b/i.exec(corpo);
  const p = document.querySelector('main p, article p, p');
  const fonteBase = p ? parseFloat(getComputedStyle(p).fontSize) : null;

  return {
    url: location.href,
    titulo: document.title.slice(0, 120),
    viewportMeta: metaVp ? metaVp.getAttribute('content') : null,
    larguraTela: vw,
    alturaTela: vh,
    // No celular emulado, conteúdo largo faz o Chrome afastar o zoom; a tela real continua com a largura do aparelho.
    larguraDispositivo: screen.width,
    alturaDispositivo: screen.height,
    larguraPagina: Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0),
    alturaPagina: Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0),
    h1: h1 ? { texto: texto(h1).slice(0, 120), topo: topoAbs(h1) } : null,
    ctas: ctas.slice(0, 8),
    formularioNaPagina: [...document.querySelectorAll('form')].some((f) => visivel(f) && f.querySelectorAll('input, textarea').length >= 2),
    telefones: tels.slice(0, 3),
    telefoneNoTexto,
    navLinks,
    emails: [...emails].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/i.test(e) && !/example|sentry|wixpress|domain\.com/i.test(e)).slice(0, 5),
    linksContato: [...new Set(linksContato)].slice(0, 3),
    anos: anos.slice(0, 3),
    copyright,
    avaliacoes,
    contratando: contratando ? contratando[0] : null,
    franquia: franquia ? franquia[0] : null,
    caracteres: corpo.length,
    fonteBase,
  };
}
