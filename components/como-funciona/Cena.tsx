"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "@/app/propostas/como-funciona/como-funciona.module.css";

/**
 * One simulated phone scene of the how-it-works page (17/12/2026, the user's review): screens shown one after the
 * other with a finger that moves and taps, so the professional watches the way a patient takes, not a drawing of it.
 * It plays once when at least 45% of it is on screen and then offers "Ver de novo". With reduced motion it opens on
 * the last screen and plays only when asked.
 */
export type Quadro = {
  tela: ReactNode;
  /** How long this screen stays, in milliseconds. */
  ms: number;
  /** Where the finger is, in % of the screen; toque makes it tap. */
  dedo?: { x: number; y: number; toque?: boolean; arrasta?: boolean };
  /** Screens with the same chave stay mounted, so a scroll or a typed text carries on instead of starting over. */
  chave?: string;
  /** A short line under the phone that says what is happening. */
  legenda?: string;
};

export function Cena({ quadros, rotulo }: { quadros: Quadro[]; rotulo: string }) {
  const raiz = useRef<HTMLElement>(null);
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setI(quadros.length - 1); return; }
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setTocando(true); obs.disconnect(); } }, { threshold: .45 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [quadros.length]);

  useEffect(() => {
    if (!tocando) return;
    if (i >= quadros.length - 1) { setTocando(false); return; }
    const t = window.setTimeout(() => setI(n => n + 1), quadros[i].ms);
    return () => window.clearTimeout(t);
  }, [tocando, i, quadros]);

  const q = quadros[i];
  // A hidden finger stays where it last was, so it does not fly in from the corner when it comes back.
  const ultimo = useRef({ x: 50, y: 80 });
  if (q.dedo) ultimo.current = { x: q.dedo.x, y: q.dedo.y };
  const terminou = !tocando && i === quadros.length - 1;
  const repetir = () => { setI(0); setRodada(r => r + 1); setTocando(true); };

  return <figure ref={raiz} className={styles.cena} aria-label={rotulo}>
    <div className={styles.celular}>
      <div className={styles.tela}>
        <div key={`${rodada}-${q.chave ?? i}`} className={styles.quadro}>{q.tela}</div>
        <span className={styles.simulacao}>Simulação</span>
        {/* One finger per play, so it glides from one spot to the next; the tap or the swipe restarts on each screen. */}
        <span key={`d${rodada}`} aria-hidden="true" className={styles.dedo} data-oculto={q.dedo ? undefined : ""} style={{ left: `${ultimo.current.x}%`, top: `${ultimo.current.y}%` }}>
          <i key={i} className={q.dedo?.toque ? styles.toque : q.dedo?.arrasta ? styles.arrasta : undefined} />
        </span>
      </div>
    </div>
    <figcaption className={styles.legendaCena} aria-live="polite">{q.legenda || " "}</figcaption>
    <div className={styles.controles}>
      <span className={styles.pontos} aria-hidden="true">{quadros.map((_, n) => <i key={n} data-on={n <= i ? "" : undefined} />)}</span>
      {terminou && <button type="button" className={styles.deNovo} onClick={repetir}>Ver de novo ↺</button>}
    </div>
  </figure>;
}

/** Text typed letter by letter each time its screen appears. */
export function Digitar({ texto, atraso = 250, ritmo = 60 }: { texto: string; atraso?: number; ritmo?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(texto.length); return; }
    let k = 0, t = window.setTimeout(function passo() { setN(++k); if (k < texto.length) t = window.setTimeout(passo, ritmo); }, atraso);
    return () => window.clearTimeout(t);
  }, [texto, atraso, ritmo]);
  return <>{texto.slice(0, n)}<span className={styles.cursor} aria-hidden="true" /></>;
}
