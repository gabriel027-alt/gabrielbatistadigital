import { assinaturaValida, textoDoAviso } from "@/lib/kiwify-aviso";

export const dynamic = "force-dynamic";

// Kiwify webhook → Telegram notice of each sale, refund or chargeback (20/12/2026).
export async function POST(req: Request) {
  const segredo = process.env.KIWIFY_WEBHOOK_TOKEN ?? "";
  const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
  const chat = process.env.TELEGRAM_CHAT_ID ?? "";
  const corpo = await req.text();
  const local = process.env.NODE_ENV !== "production";

  // Locally, without the token, the route only shows the text it would send (to check the format).
  if (!segredo && !local) return Response.json({ ok: false, erro: "não configurado" }, { status: 503 });
  if (segredo && !assinaturaValida(corpo, new URL(req.url).searchParams.get("signature"), segredo))
    return Response.json({ ok: false, erro: "assinatura inválida" }, { status: 401 });

  let dados: Record<string, unknown>;
  try { dados = JSON.parse(corpo); } catch { return Response.json({ ok: false, erro: "corpo inválido" }, { status: 400 }); }
  const texto = textoDoAviso(dados);
  if (!texto) return Response.json({ ok: true, aviso: false });
  if (!token || !chat) return Response.json({ ok: true, aviso: false, ...(local ? { texto } : {}) });

  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: texto.slice(0, 4000), disable_web_page_preview: true }),
  });
  // Kiwify retries on errors; a Telegram failure is still answered 200 so one bad send does not repeat forever.
  return Response.json({ ok: true, aviso: r.ok });
}
