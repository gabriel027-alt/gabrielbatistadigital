import { areaDe, cidadeDe } from "@/lib/como-funciona";

/**
 * The link Gabriel sends on WhatsApp (18/12/2026). The how-it-works page carries ~200 KB of inlined CSS before its
 * share tags, and WhatsApp reads only the start of a page, so its preview came out as a bare address. This tiny page
 * holds only the share tags and sends the reader straight on to the full page, with the same niche, city and code.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams;
  const a = areaDe(q.get("para") ?? undefined), cidade = cidadeDe(q.get("cidade") ?? undefined);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const destino = new URLSearchParams();
  for (const k of ["para", "cidade", "ref"]) { const v = q.get(k); if (v) destino.set(k, v.slice(0, 60)); }
  const pagina = `/propostas/como-funciona${destino.size ? `?${destino}` : ""}`;
  const imagem = `${url.origin}/og/como-funciona?${new URLSearchParams({ ...(q.get("para") ? { para: q.get("para")! } : {}), ...(cidade ? { cidade } : {}) })}`;
  const title = `Onde seus ${a.quemPlural} se perdem antes de chegar até você`;
  const description = `Quem procura “${consulta}” no Google: onde essa pessoa se perde hoje e o que muda com uma página sua.`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="robots" content="noindex,nofollow">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gabriel Batista">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url.origin + pagina)}">
<meta property="og:image" content="${esc(imagem)}">
<meta property="og:image:width" content="800"><meta property="og:image:height" content="420">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(pagina)}">
<script>location.replace(${JSON.stringify(pagina)})</script>
</head><body><a href="${esc(pagina)}">Abrir a página</a></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=3600", "X-Robots-Tag": "noindex, nofollow" } });
}
