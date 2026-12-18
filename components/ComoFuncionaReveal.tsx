"use client";

import { useEffect, type ReactNode } from "react";

/**
 * Marks each [data-passo] as visible once it enters the screen (the phone items then come in one by one) and types the
 * search query in [data-digitar]. With reduced motion everything is shown at once, already typed.
 */
export function ComoFuncionaReveal({ children }: { children: ReactNode }) {
  useEffect(() => {
    const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const passos = Array.from(document.querySelectorAll<HTMLElement>("[data-passo]"));
    const digitar = (el: HTMLElement) => {
      const texto = el.dataset.digitar || "";
      if (reduzido) { el.textContent = texto; return; }
      let i = 0;
      const tick = () => { el.textContent = texto.slice(0, ++i); if (i < texto.length) window.setTimeout(tick, 55); };
      window.setTimeout(tick, 450);
    };
    if (reduzido || !("IntersectionObserver" in window)) {
      passos.forEach(p => { p.dataset.visivel = "true"; p.querySelectorAll<HTMLElement>("[data-digitar]").forEach(digitar); });
      return;
    }
    // Hiding waits for this script, so a page without JavaScript shows every step.
    document.documentElement.dataset.cfAnima = "true";
    const observador = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (!e.isIntersecting) return;
      const p = e.target as HTMLElement;
      p.dataset.visivel = "true";
      p.querySelectorAll<HTMLElement>("[data-digitar]").forEach(digitar);
      observador.unobserve(p);
    }), { rootMargin: "0px 0px -20% 0px" });
    passos.forEach(p => observador.observe(p));
    return () => { observador.disconnect(); delete document.documentElement.dataset.cfAnima; };
  }, []);
  return <>{children}</>;
}
