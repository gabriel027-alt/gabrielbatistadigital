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
  /** In a side-by-side scene, the second phone's screen and finger at the same moment. */
  tela2?: ReactNode;
  dedo2?: Quadro["dedo"];
};

type Dedo = Quadro["dedo"];

/** One phone: the screen, the "Simulação" mark and the finger, which keeps its last spot while hidden. */
function Celular({ tela, chave, dedo, ativa, reduzido, passo, escala, rotulo }: { tela: ReactNode; chave: string | number; dedo: Dedo; ativa: boolean; reduzido: boolean; passo: number; escala: number; rotulo?: string }) {
  const ultimo = useRef({ x: 50, y: 80 });
  if (dedo && ativa) ultimo.current = { x: dedo.x, y: dedo.y };
  return <div className={styles.lado}>
    {rotulo && <span className={styles.ladoRotulo}>{rotulo}</span>}
    <div className={styles.celular} style={{ zoom: escala }}>
      <div className={styles.tela} data-espera={ativa ? undefined : ""}>
        <Ativa.Provider value={ativa}>
          <div key={chave} className={styles.quadro}>{tela}</div>
        </Ativa.Provider>
        <span className={styles.simulacao}>Simulação</span>
        <span aria-hidden="true" className={styles.dedo} data-oculto={dedo && ativa ? undefined : ""} data-reduzido={reduzido ? "" : undefined} style={{ left: `${ultimo.current.x}%`, top: `${ultimo.current.y}%` }}>
          <i key={passo} className={ativa && dedo?.toque ? styles.toque : ativa && dedo?.arrasta ? styles.arrasta : undefined} />
        </span>
      </div>
    </div>
  </div>;
}

/** A still phone for the static page (the user, 18/12/2026): the screen as it ends, nothing moving, no finger. */
export function CelularFixo({ tela }: { tela: ReactNode }) {
  return <div className={styles.cartaoCelular} aria-hidden="true"><Celular tela={tela} chave="f" dedo={undefined} ativa reduzido passo={0} escala={1} /></div>;
}

/** Whether the scene is pinned in front of the reader; typing waits for it. */
const Ativa = createContext(true);

/** The phone at full size, with its frame, in px: the scene shrinks it to fit short screens. */
const ALTURA_CELULAR = 562;

/** lados names the two phones of a side-by-side scene (every quadro then has a tela2). */
export function Cena({ quadros, rotulo, etapa, lados }: { quadros: Quadro[]; rotulo: string; etapa: ReactNode; lados?: [string, string] }) {
  const palco = useRef<HTMLElement>(null);
  // The beats: the index of each screen that starts one.
  const inicios = quadros.map((q, n) => (n === 0 || q.legenda ? n : -1)).filter(n => n >= 0);
  const [batida, setBatida] = useState(0);
  const [ativa, setAtiva] = useState(false);
  const [i, setI] = useState(0);
  const [escala, setEscala] = useState(1);
  const [reduzido, setReduzido] = useState(false);
  // Side by side on a phone: two phones in 375 px are too small (the user's review, 17/12/2026). There one phone shows
  // at a time: the first half of each beat is "today", the second half "with a page", and a switch lets her choose.
  const [estreito, setEstreito] = useState(false);
  const [metade, setMetade] = useState(0);
  const [escolha, setEscolha] = useState<number | null>(null);
  const [parado, setParado] = useState(false);
  // Where each beat starts on the page, for the auto-advance, and whether the reader went back up (then it waits).
  const geo = useRef({ topoPagina: 0, total: 1, subiu: false });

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
      geo.current.topoPagina = r.top + window.scrollY - topo;
      geo.current.total = total;
      // Pinned (with a little slack so a beat starts when the phone has settled), and not yet scrolled past.
      setAtiva(percorrido > -40 && percorrido < total + 40);
      // The 3D: the phone comes up from tilted back as it reaches its place, and turns a little as the beats go by.
      el.style.setProperty("--entrada", String(Math.min(1, Math.max(0, 1 + percorrido / (window.innerHeight * .7)))));
      el.style.setProperty("--p", String(Math.min(1, Math.max(0, percorrido / total))));
      const avanco = Math.min(inicios.length - .001, Math.max(0, (percorrido / total) * inicios.length));
      setBatida(Math.floor(avanco));
      setMetade(avanco - Math.floor(avanco) >= .5 ? 1 : 0);
    };
    // The swipe hint (the user's review, 18/12/2026: people who know nothing of this must see they have to keep going):
    // it shows after the reader has stopped for a moment on a pinned scene, and goes away at the first scroll.
    let espera = 0, ultimoY = window.scrollY;
    const parou = () => {
      geo.current.subiu = window.scrollY < ultimoY - 2 ? true : window.scrollY > ultimoY + 2 ? false : geo.current.subiu;
      ultimoY = window.scrollY;
      window.clearTimeout(espera); setParado(false); espera = window.setTimeout(() => setParado(true), 2200);
    };
    const pedir = () => { parou(); if (!quadroPedido) quadroPedido = requestAnimationFrame(medir); };
    // Shrink the phone on short screens, so the phone and its caption always fit together.
    const ajustar = () => {
      const so1 = Boolean(lados) && window.innerWidth < 700;
      setEstreito(so1);
      // The real pinned height (100svh minus the bars), not innerHeight: on a phone the browser bars hide part of
      // innerHeight, and the caption used to fall off the bottom (the user's review, 18/12/2026).
      const fixo = el.firstElementChild as HTMLElement;
      const altura = fixo.clientHeight || window.innerHeight;
      const livre = altura - (window.innerWidth >= 900 ? 178 : 150) - (lados ? (so1 ? 72 : 30) : 0);
      // Two phones side by side also have to fit the width: 322 px each with the gap.
      const largura = lados && !so1 ? (Math.min(el.clientWidth, 720) - 24) / 2 / 330 : 1;
      setEscala(Math.max(lados && !so1 ? .4 : .5, Math.min(1, livre / ALTURA_CELULAR, largura)));
      pedir();
    };
    ajustar();
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", ajustar);
    return () => { removeEventListener("scroll", pedir); removeEventListener("resize", ajustar); cancelAnimationFrame(quadroPedido); window.clearTimeout(espera); };
  }, [inicios.length, lados]);

  // A new beat jumps to its first screen; the follow-up screens of that beat then play on their own.
  const inicio = inicios[batida], fim = (inicios[batida + 1] ?? quadros.length) - 1;
  useEffect(() => { setI(inicio); setEscolha(null); }, [inicio]);
  useEffect(() => {
    if (!ativa || i >= fim || i < inicio) return;
    const t = window.setTimeout(() => setI(n => n + 1), quadros[i].ms);
    return () => window.clearTimeout(t);
  }, [ativa, i, inicio, fim, quadros]);

  const atual = Math.min(Math.max(i, inicio), fim);
  const ultima = batida + 1 >= inicios.length;
  // The information moves on by itself (the user's review, 18/12/2026): once a beat has played and the reader has
  // stopped for a moment, the page glides to the next beat. Any touch or scroll takes over; going back up pauses it.
  useEffect(() => {
    if (!ativa || !parado || atual < fim || ultima || geo.current.subiu) return;
    const { topoPagina, total } = geo.current;
    const alvo = topoPagina + ((batida + 1) / inicios.length) * total + 8;
    window.scrollTo({ top: alvo, behavior: reduzido ? "auto" : "smooth" });
  }, [ativa, parado, atual, fim, ultima, batida, inicios.length, reduzido]);
  const q = quadros[atual];
  const legenda = quadros[inicio].legenda;
  const lado = escolha ?? metade;

  return <figure ref={palco} className={styles.palco} style={{ "--batidas": inicios.length } as React.CSSProperties} aria-label={rotulo}>
    <div className={styles.fixo}>
      <div className={`${styles.cena} ${lados ? styles.cenaDupla : ""}`}>
        {lados && estreito ? <>
          <div className={styles.troca} role="group" aria-label="Qual caminho mostrar">
            {lados.map((nome, n) => <button key={nome} type="button" aria-pressed={lado === n} onClick={() => setEscolha(n)}>{nome}</button>)}
          </div>
          <div className={styles.celulares}>
            <Celular key={lado} tela={lado ? q.tela2 : q.tela} chave={`${lado}${q.chave ?? atual}`} dedo={lado ? q.dedo2 : q.dedo} ativa={ativa} reduzido={reduzido} passo={atual} escala={escala} />
          </div>
        </> : <div className={styles.celulares}>
          <Celular tela={q.tela} chave={q.chave ?? atual} dedo={q.dedo} ativa={ativa} reduzido={reduzido} passo={atual} escala={escala} rotulo={lados?.[0]} />
          {lados && <Celular tela={q.tela2} chave={`b${q.chave ?? atual}`} dedo={q.dedo2} ativa={ativa} reduzido={reduzido} passo={atual} escala={escala} rotulo={lados[1]} />}
        </div>}
        <figcaption className={styles.legendaCena}>
          <span className={styles.etapaCena}>{etapa}<span aria-hidden="true"> · </span>{batida + 1} de {inicios.length}</span>
          <span key={batida} className={styles.fraseCena} aria-live="polite">{legenda}</span>
          <span className={styles.barra} aria-hidden="true">{inicios.map((_, n) => <i key={n} data-on={n <= batida ? "" : undefined} />)}</span>
          <span className={styles.deslize} aria-hidden="true" data-on={ativa && parado && atual >= fim && (ultima || geo.current.subiu) ? "" : undefined}><i className={styles.deslizeDedo} />{ultima ? "Deslize para o próximo passo" : "Deslize para continuar"}</span>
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
