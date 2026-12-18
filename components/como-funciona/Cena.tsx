"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "@/app/propostas/como-funciona/como-funciona.module.css";

/**
 * One simulated phone scene of the how-it-works page, driven by the reader's scroll (17/12/2026, the user's review:
 * "the animations were already running before I got to them"). It follows the sticky-graphic pattern of scroll
 * stories (The Pudding, Apple product pages): the phone stays pinned while the reader scrolls, and each stretch of
 * scroll is one beat with its own caption. Nothing moves until the phone is pinned in front of the reader; scrolling
 * back rewinds. Inside a beat, the short follow-up screens (a tap, a scroll) play on their own, then the phone waits.
 */
export type Quadro = {
  tela: ReactNode;
  /** How long this screen stays before the next screen of the same beat, in milliseconds. */
  ms: number;
  /** Where the finger is, in % of the screen; toque makes it tap. */
  dedo?: { x: number; y: number; toque?: boolean; arrasta?: boolean };
  /** Screens with the same chave stay mounted, so a scroll or a typed text carries on instead of starting over. */
  chave?: string;
  /** A screen with a legenda starts a new beat (one stretch of scroll); screens without one follow on their own. */
  legenda?: string;
};

/** Whether the scene is pinned in front of the reader; typing waits for it. */
const Ativa = createContext(true);

/** The phone at full size, with its frame, in px: the scene shrinks it to fit short screens. */
const ALTURA_CELULAR = 562;

export function Cena({ quadros, rotulo, etapa }: { quadros: Quadro[]; rotulo: string; etapa: ReactNode }) {
  const palco = useRef<HTMLElement>(null);
  // The beats: the index of each screen that starts one.
  const inicios = quadros.map((q, n) => (n === 0 || q.legenda ? n : -1)).filter(n => n >= 0);
  const [batida, setBatida] = useState(0);
  const [ativa, setAtiva] = useState(false);
  const [i, setI] = useState(0);
  const [escala, setEscala] = useState(1);
  const [reduzido, setReduzido] = useState(false);

  useEffect(() => {
    const el = palco.current;
    if (!el) return;
    setReduzido(matchMedia("(prefers-reduced-motion: reduce)").matches);
    let quadroPedido = 0;
    const medir = () => {
      quadroPedido = 0;
      const fixo = el.firstElementChild as HTMLElement;
      const topo = parseFloat(getComputedStyle(fixo).top) || 0;
      const r = el.getBoundingClientRect();
      const percorrido = topo - r.top;
      const total = Math.max(1, r.height - fixo.offsetHeight);
      // Pinned (with a little slack so a beat starts when the phone has settled), and not yet scrolled past.
      setAtiva(percorrido > -40 && percorrido < total + 40);
      setBatida(Math.min(inicios.length - 1, Math.max(0, Math.floor((percorrido / total) * inicios.length))));
    };
    const pedir = () => { if (!quadroPedido) quadroPedido = requestAnimationFrame(medir); };
    // Shrink the phone on short screens, so the phone and its caption always fit together.
    const ajustar = () => {
      const livre = window.innerHeight - (window.innerWidth >= 900 ? 250 : 200);
      setEscala(Math.max(.62, Math.min(1, livre / ALTURA_CELULAR)));
      pedir();
    };
    ajustar();
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", ajustar);
    return () => { removeEventListener("scroll", pedir); removeEventListener("resize", ajustar); cancelAnimationFrame(quadroPedido); };
  }, [inicios.length]);

  // A new beat jumps to its first screen; the follow-up screens of that beat then play on their own.
  const inicio = inicios[batida], fim = (inicios[batida + 1] ?? quadros.length) - 1;
  useEffect(() => { setI(inicio); }, [inicio]);
  useEffect(() => {
    if (!ativa || i >= fim || i < inicio) return;
    const t = window.setTimeout(() => setI(n => n + 1), quadros[i].ms);
    return () => window.clearTimeout(t);
  }, [ativa, i, inicio, fim, quadros]);

  const atual = Math.min(Math.max(i, inicio), fim);
  const q = quadros[atual];
  // A hidden finger stays where it last was, so it does not fly in from the corner when it comes back.
  const ultimo = useRef({ x: 50, y: 80 });
  if (q.dedo && ativa) ultimo.current = { x: q.dedo.x, y: q.dedo.y };
  const legenda = quadros[inicio].legenda;

  return <figure ref={palco} className={styles.palco} style={{ "--batidas": inicios.length } as React.CSSProperties} aria-label={rotulo}>
    <div className={styles.fixo}>
      <div className={styles.cena}>
        <div className={styles.celular} style={{ zoom: escala }}>
          <div className={styles.tela} data-espera={ativa ? undefined : ""}>
            <Ativa.Provider value={ativa}>
              <div key={q.chave ?? atual} className={styles.quadro}>{q.tela}</div>
            </Ativa.Provider>
            <span className={styles.simulacao}>Simulação</span>
            <span aria-hidden="true" className={styles.dedo} data-oculto={q.dedo && ativa ? undefined : ""} data-reduzido={reduzido ? "" : undefined} style={{ left: `${ultimo.current.x}%`, top: `${ultimo.current.y}%` }}>
              <i key={atual} className={ativa && q.dedo?.toque ? styles.toque : ativa && q.dedo?.arrasta ? styles.arrasta : undefined} />
            </span>
          </div>
        </div>
        <figcaption className={styles.legendaCena}>
          <span className={styles.etapaCena}>{etapa}<span aria-hidden="true"> · </span>{batida + 1} de {inicios.length}</span>
          <span key={batida} className={styles.fraseCena} aria-live="polite">{legenda}</span>
          <span className={styles.barra} aria-hidden="true">{inicios.map((_, n) => <i key={n} data-on={n <= batida ? "" : undefined} />)}</span>
        </figcaption>
      </div>
    </div>
  </figure>;
}

/** Text typed letter by letter each time its screen appears, once the scene is in front of the reader. */
export function Digitar({ texto, atraso = 250, ritmo = 60 }: { texto: string; atraso?: number; ritmo?: number }) {
  const ativa = useContext(Ativa);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(texto.length); return; }
    if (!ativa) return;
    let k = 0, t = window.setTimeout(function passo() { setN(++k); if (k < texto.length) t = window.setTimeout(passo, ritmo); }, atraso);
    return () => window.clearTimeout(t);
  }, [texto, atraso, ritmo, ativa]);
  return <>{texto.slice(0, n)}<span className={styles.cursor} aria-hidden="true" /></>;
}
