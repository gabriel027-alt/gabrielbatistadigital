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
      <div style={{ width: 467, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 36px 0 42px", color: "#f3e6dc" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 16, fontWeight: 700, letterSpacing: 2, color: "#ffbc95" }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: "#c4372b", marginRight: 10 }} />O CAMINHO ATÉ VOCÊ
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", fontSize: 42, fontWeight: 700, lineHeight: 1.06, letterSpacing: -1, marginTop: 14 }}>
          Onde seus {a.quemPlural} se perdem antes de chegar até você
        </div>
        <div style={{ display: "flex", marginTop: 18, padding: "9px 15px", borderRadius: 999, background: "#ffffff14", fontSize: 17, color: "#ffd9c0", alignSelf: "flex-start" }}>
          “{consulta}”
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img elements */}
      <img src={src} width={333} height={420} alt="" style={{ objectFit: "cover", objectPosition: "50% 35%" }} />
    </div>,
    { width: 800, height: 420, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
