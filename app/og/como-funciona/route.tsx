import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { areaDe, cidadeDe } from "@/lib/como-funciona";

/**
 * The link preview of the how-it-works page (the card WhatsApp shows before the lead opens the link, 18/12/2026): the
 * lead's own promise, with her niche and city, instead of the site's generic card. Outside /propostas, which redirects
 * every sub-path home.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const a = areaDe(q.get("para") ?? undefined), cidade = cidadeDe(q.get("cidade") ?? undefined);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const foto = await readFile(join(process.cwd(), "public/images/como-funciona/og-busca.jpg"));
  const src = `data:image/jpeg;base64,${foto.toString("base64")}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#201714" }}>
      <div style={{ width: 700, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 56px 0 64px", color: "#f3e6dc" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 24, fontWeight: 700, letterSpacing: 3, color: "#ffbc95" }}>
          <div style={{ width: 12, height: 12, borderRadius: 6, background: "#c4372b", marginRight: 14 }} />O CAMINHO ATÉ VOCÊ
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", fontSize: 64, fontWeight: 700, lineHeight: 1.04, letterSpacing: -2, marginTop: 22 }}>
          Onde seus {a.quemPlural} se perdem antes de chegar até você
        </div>
        <div style={{ display: "flex", marginTop: 26, padding: "14px 22px", borderRadius: 999, background: "#ffffff14", fontSize: 26, color: "#ffd9c0", alignSelf: "flex-start" }}>
          “{consulta}”
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img elements */}
      <img src={src} width={500} height={630} alt="" style={{ objectFit: "cover", objectPosition: "50% 35%" }} />
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
