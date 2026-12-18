"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/app/propostas/como-funciona/como-funciona.module.css";

/**
 * The brand's red dot as the person on her way (17/12/2026, the user's review: the page lacked the identity of the
 * site). A rail follows the seven steps: the dot travels down it with the scroll, the losses are copper marks and
 * the steps with a page are peach. On phones it is a thin bar under the header. A call to action stays at the bottom
 * once the opening is gone, and steps aside when the closing call is on screen.
 */
export function Trilha({ passos, contato }: { passos: { rotulo: string; perda: boolean }[]; contato: string }) {
  const [atual, setAtual] = useState(-1);
  const [cta, setCta] = useState(false);
  const progresso = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const els = Array.from(document.querySelectorAll<HTMLElement>("[data-passo]"));
      if (!els.length) return;
      const meio = innerHeight * .5;
      const inicio = els[0].getBoundingClientRect().top, fim = els[els.length - 1].getBoundingClientRect().bottom;
      const p = Math.min(1, Math.max(0, (meio - inicio) / Math.max(1, fim - inicio)));
      progresso.current?.style.setProperty("--progresso", String(p));
      setAtual(meio < inicio || meio > fim ? -1 : els.findIndex(e => e.getBoundingClientRect().bottom > meio));
      const heroFora = (document.getElementById("cf-titulo")?.getBoundingClientRect().bottom ?? 0) < 0;
      const finalVisivel = (document.getElementById("cf-proximo")?.getBoundingClientRect().top ?? 1e9) < innerHeight;
      setCta(heroFora && !finalVisivel);
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
    medir();
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir);
    return () => { removeEventListener("scroll", pedir); removeEventListener("resize", pedir); cancelAnimationFrame(pedido); };
  }, []);

  return <>
    <nav className={styles.trilha} aria-label="O caminho, passo a passo" data-ativa={atual >= 0 ? "" : undefined}>
      <span ref={progresso} className={styles.trilhaLinha} aria-hidden="true"><span className={styles.trilhaPonto} /></span>
      <ol>{passos.map((p, n) => <li key={n} data-perda={p.perda ? "" : undefined} data-atual={n === atual ? "" : undefined} data-feito={n < atual ? "" : undefined}>
        <a href={`#cf-passo-${n + 1}`}><span className={styles.trilhaNumero}>{n + 1}</span><span className={styles.trilhaRotulo}>{p.rotulo}</span></a>
      </li>)}</ol>
    </nav>
    <a className={styles.ctaFixo} href={contato} target="_blank" rel="noopener noreferrer" data-visivel={cta ? "" : undefined} aria-hidden={!cta} tabIndex={cta ? 0 : -1}>
      <span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha
    </a>
  </>;
}
