"use client";

import { useEffect } from "react";

/**
 * How far each lead reads the how-it-works page (17/12/2026, the user's question: "consigo saber até onde está sendo
 * lida a página?"). Nothing is sent by this file on its own: it hands events to gtag, which exists only after the
 * visitor accepts the cookies (components/ConsentBanner.tsx). Events seen before that wait in memory and go once
 * gtag appears; with "Recusar" they never leave the browser.
 *
 * Events (GA4), each once a visit:
 *   cf_passo   { passo: 1..7 }                   a step reached the middle of the screen
 *   cf_secao   { secao: funil | duelo | conta | como | duvidas | final }
 *   cf_conta   {}                                the visitor typed her own value in the sum
 *   cf_duvida  { duvida: <question> }            a question opened
 * Every event carries nicho, cidade (from the link) and lead_ref: the short code Gabriel adds to each link
 * (&ref=a7), so he can tell which lead read how far. The code is his own label; no name or number goes in it.
 */
type Win = Window & { gtag?: (...args: unknown[]) => void };

export function Medicao() {
  useEffect(() => {
    const win = window as Win;
    const params = new URLSearchParams(location.search);
    const limpo = (v: string | null, max: number) => (v || "").toLowerCase().replace(/[^a-z0-9à-ú -]/g, "").slice(0, max);
    const base = { nicho: limpo(params.get("para"), 20) || "geral", cidade: limpo(params.get("cidade"), 40), lead_ref: limpo(params.get("ref"), 20) };
    const fila: [string, Record<string, string | number>][] = [];
    const vistos = new Set<string>();
    const enviar = () => { if (!win.gtag) return; while (fila.length) { const [nome, dados] = fila.shift()!; win.gtag("event", nome, { ...base, ...dados }); } };
    const uma = (chave: string, nome: string, dados: Record<string, string | number> = {}) => {
      if (vistos.has(chave)) return;
      vistos.add(chave); fila.push([nome, dados]); enviar();
    };

    const alvos = [
      ...Array.from(document.querySelectorAll<HTMLElement>("[data-passo]")).map((el, n) => ({ el, chave: `p${n + 1}`, nome: "cf_passo", dados: { passo: n + 1 } })),
      ...Array.from(document.querySelectorAll<HTMLElement>("[data-medir]")).map(el => ({ el, chave: `s${el.dataset.medir}`, nome: "cf_secao", dados: { secao: el.dataset.medir! } })),
    ];
    const observador = new IntersectionObserver(entradas => {
      for (const e of entradas) if (e.isIntersecting) { const a = alvos.find(x => x.el === e.target); if (a) uma(a.chave, a.nome, a.dados); }
    }, { rootMargin: "-45% 0px -45% 0px" });
    alvos.forEach(a => observador.observe(a.el));

    const conta = () => uma("conta", "cf_conta");
    document.addEventListener("cf:conta", conta);
    const duvida = (ev: Event) => {
      const d = ev.target as HTMLDetailsElement;
      if (d.tagName === "DETAILS" && d.open) uma(`d${d.querySelector("summary")?.textContent}`, "cf_duvida", { duvida: (d.querySelector("summary")?.textContent || "").slice(0, 80) });
    };
    document.addEventListener("toggle", duvida, true);
    // gtag appears only after "Aceitar": keep trying to hand over what is waiting, a few times a minute.
    const vez = window.setInterval(enviar, 3000);
    return () => { observador.disconnect(); document.removeEventListener("cf:conta", conta); document.removeEventListener("toggle", duvida, true); clearInterval(vez); };
  }, []);
  return null;
}
