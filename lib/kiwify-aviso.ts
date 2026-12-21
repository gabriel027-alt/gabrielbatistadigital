import { createHmac, timingSafeEqual } from "node:crypto";

// Kiwify sale → Gabriel's Telegram (20/12/2026). Kiwify calls the webhook with `?signature=`, the HMAC-SHA1 (hex) of the
// raw JSON body keyed with the webhook token shown in its panel. The bot token, chat and webhook token live only in
// Vercel's environment (server-only names, never NEXT_PUBLIC_, never in Git).

export function assinaturaValida(corpo: string, assinatura: string | null, segredo: string): boolean {
  if (!assinatura || !segredo) return false;
  const esperada = createHmac("sha1", segredo).update(corpo).digest("hex");
  const a = Buffer.from(esperada), b = Buffer.from(assinatura.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

type Json = Record<string, unknown>;
const ehObjeto = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** First string value whose key matches, searched through the whole payload (Kiwify nests customer and custom fields). */
function procurar(o: unknown, teste: (chave: string) => boolean, nivel = 0): string {
  if (nivel > 5) return "";
  if (Array.isArray(o)) {
    for (const item of o) {
      // Custom fields can come as [{ name: "Cidade onde você atende", value: "BH" }].
      if (ehObjeto(item) && typeof item.name === "string" && teste(item.name) && typeof item.value === "string" && item.value.trim()) return item.value.trim();
      const achou = procurar(item, teste, nivel + 1);
      if (achou) return achou;
    }
    return "";
  }
  if (!ehObjeto(o)) return "";
  for (const [k, v] of Object.entries(o)) if (teste(k) && typeof v === "string" && v.trim()) return v.trim();
  for (const v of Object.values(o)) { const achou = procurar(v, teste, nivel + 1); if (achou) return achou; }
  return "";
}

const reais = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** The Telegram text for a Kiwify event, or null when the event needs no notice (Pix generated, boleto printed…). */
export function textoDoAviso(p: Json): string | null {
  const status = String(p.order_status ?? p.webhook_event_type ?? "").toLowerCase();
  const produto = procurar(p, (k) => /^product_name$/i.test(k)) || "produto";
  const cliente = ehObjeto(p.Customer) ? p.Customer : {};
  const nome = (typeof cliente.full_name === "string" && cliente.full_name) || procurar(p, (k) => /full_name|nome/i.test(k)) || "cliente";
  const insta = procurar(p, (k) => /instagram/i.test(k)).replace(/^@?/, "@").replace(/^@$/, "");
  const cidade = procurar(p, (k) => /cidade|city/i.test(k));
  const zap = (typeof cliente.mobile === "string" && cliente.mobile) || "";
  const comissoes = ehObjeto(p.Commissions) ? p.Commissions : {};
  const bruto = Number(comissoes.charge_amount ?? comissoes.product_base_price ?? 0);
  const liquido = Number(comissoes.my_commission ?? 0);
  const forma = String(p.payment_method ?? "").replace("credit_card", "cartão").replace("pix", "Pix").replace("boleto", "boleto");

  if (/paid|approved|aprovad/.test(status)) {
    return [
      `💰 Venda na Kiwify: ${produto}`,
      "",
      `Cliente: ${nome}`,
      insta ? `Instagram: ${insta}` : null,
      cidade ? `Cidade: ${cidade}` : null,
      zap ? `WhatsApp: ${zap}` : null,
      bruto ? `Valor: ${reais(bruto)}${liquido ? ` (fica ${reais(liquido)} para você)` : ""}${forma ? ` · ${forma}` : ""}` : null,
      "",
      "Próximo passo: responder no WhatsApp com as duas perguntas (quantos pacientes ela acha que perde por mês e o valor médio do atendimento). Prazo de entrega: 48 horas.",
    ].filter((l) => l !== null).join("\n");
  }
  if (/refund|reembols/.test(status)) return `↩️ Reembolso na Kiwify: ${produto}\nCliente: ${nome}${insta ? ` (${insta})` : ""}`;
  if (/chargeback/.test(status)) return `⚠️ Chargeback na Kiwify: ${produto}\nCliente: ${nome}${insta ? ` (${insta})` : ""}. Confira em Vendas.`;
  return null;
}
