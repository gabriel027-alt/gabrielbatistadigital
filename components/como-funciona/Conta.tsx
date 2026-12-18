"use client";

import { useState } from "react";
import styles from "@/app/propostas/como-funciona/como-funciona.module.css";

/**
 * The sum the professional does with her own numbers (17/12/2026, the user's request to show where she loses money and
 * where the December price comes in). Nothing is filled in for her and nothing is predicted: by rule (CFM/CFO and the
 * user's own) a loss is never stated without the clinic's numbers, so the page only multiplies what she types.
 */
const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function Conta({ preco, quem, quemPlural }: { preco: number; quem: string; quemPlural: string }) {
  const [valor, setValor] = useState("");
  const [mais, setMais] = useState(2);
  const v = Number(valor.replace(/\D/g, "")) || 0;
  const mes = v * mais, ano = mes * 12;
  const paga = v ? Math.ceil(preco / v) : 0;
  return <div className={styles.conta}>
    <label className={styles.campoConta}>
      <span>Quanto vale, em média, um {quem} novo para você?</span>
      <small>Some o que ele costuma fechar na primeira compra: uma sessão, um pacote ou um tratamento.</small>
      <span className={styles.reais}><b aria-hidden="true">R$</b><input inputMode="numeric" placeholder="Ex.: 600" value={valor} onChange={e => { setValor(e.target.value.replace(/\D/g, "").slice(0, 6)); document.dispatchEvent(new Event("cf:conta")); }} aria-label={`Valor médio de um ${quem} novo, em reais`} /></span>
    </label>
    <fieldset className={styles.campoConta}>
      <legend>Se a página trouxesse quantos {quemPlural} novos por mês?</legend>
      <div className={styles.escolhas}>{[1, 2, 3, 5].map(n => <button key={n} type="button" aria-pressed={mais === n} onClick={() => setMais(n)}>{n}</button>)}</div>
    </fieldset>
    <output className={styles.resultado} aria-live="polite">
      {v ? <>
        <span><small>Por mês</small><b>{reais(mes)}</b></span>
        <span><small>Em um ano</small><b>{reais(ano)}</b></span>
        <span className={styles.paga}><small>A página de {reais(preco)} se paga com</small><b>{paga} {paga === 1 ? quem : quemPlural}</b></span>
      </> : <span className={styles.semValor}>Digite o seu valor para ver a conta.</span>}
    </output>
    <p className={styles.notaConta}>É só uma conta com os seus números, não uma previsão nem promessa de resultado. Ela mostra quanto vale cada {quem} que hoje procura e não chega até você.</p>
  </div>;
}
