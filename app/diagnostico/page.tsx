import type { Metadata } from "next";
import Image from "next/image";
import { Bricolage_Grotesque } from "next/font/google";
import styles from "./diagnostico.module.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "variable", axes: ["wdth", "opsz"], variable: "--dg-display", display: "swap" });

// First product of the ladder (20/12/2026): a personalised diagnosis sold through Kiwify, delivered as a PDF by WhatsApp.
// Static and short, one action only (buy), the same studio identity as /propostas/como-funciona. No promise of results.
const CHECKOUT = "https://pay.kiwify.com.br/LAjDnQO";

export const viewport = { themeColor: "#201714" };
export const metadata: Metadata = {
  title: { absolute: "Diagnóstico do caminho do paciente | Gabriel Batista" },
  description: "Descubra onde os seus pacientes se perdem antes de chegar até você, do Google e do Instagram até o WhatsApp. PDF personalizado em até 48 horas, por R$ 97.",
  alternates: { canonical: "/diagnostico" },
  openGraph: { title: "Onde os seus pacientes se perdem antes de chegar até você", description: "Diagnóstico personalizado do seu perfil, em PDF, em até 48 horas.", url: "/diagnostico", siteName: "Gabriel Batista", locale: "pt_BR", type: "website" },
};

const recebe = [
  { t: "As 3 prioridades", d: "Se você for corrigir só três coisas, por onde começar." },
  { t: "O caminho, etapa por etapa", d: "Google, Instagram, o link da bio, a conversa no WhatsApp e o depois: o que eu vi, por que custa pacientes e como resolver." },
  { t: "A conta com os seus números", d: "Quanto essa perda representa, calculada só com o que você me informar. Nada inventado." },
  { t: "Como ficaria a sua página", d: "Uma prévia com o seu nome, os seus tratamentos e o botão do WhatsApp." },
];
const passos = [
  { t: "Você compra", d: "Pix ou cartão em até 3x. No checkout, você informa o seu Instagram e a cidade onde atende." },
  { t: "Duas perguntas", d: "Você cai direto no meu WhatsApp. Eu pergunto quantos pacientes acha que perde por mês e o valor médio do atendimento." },
  { t: "Você recebe o PDF", d: "Em até 48 horas, feito para o seu perfil, pelo WhatsApp." },
];
const duvidas = [
  { q: "Preciso passar senha ou acesso a alguma conta?", r: "Não. Eu analiso só o que qualquer paciente vê: a busca no Google, o seu Instagram, os links e o WhatsApp." },
  { q: "Para quem é?", r: "Para quem atende com hora marcada e depende de ser encontrado: dentistas, biomédicas, esteticistas, harmonização, fisioterapia e consultórios em geral." },
  { q: "É promessa de mais pacientes?", r: "Não. É um mapa de onde as pessoas se perdem hoje e do que resolve cada ponto. O que fazer com ele é decisão sua." },
  { q: "E se eu não gostar?", r: "Você tem 7 dias de garantia pela própria Kiwify, como manda o Código de Defesa do Consumidor." },
];

function Comprar({ escuro = false }: { escuro?: boolean }) {
  return (
    <div className={styles.comprar}>
      <a className={`${styles.botao} ${escuro ? styles.botaoClaro : ""}`} href={CHECKOUT} rel="noopener">
        Quero o meu diagnóstico <span className={styles.preco}>R$ 97 <span aria-hidden="true">→</span></span>
      </a>
      <p className={styles.miudo}>PDF em até 48 horas · Pix ou cartão em até 3x · 7 dias de garantia</p>
    </div>
  );
}

export default function Diagnostico() {
  return (
    <main className={`${styles.page} ${display.variable}`}>
      <header className={styles.header}>
        <span className={styles.logo}>Gabriel Batista<span aria-hidden="true">.</span></span>
        <a className={styles.headerLink} href={CHECKOUT} rel="noopener">Quero o meu</a>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Diagnóstico personalizado</p>
          <h1>Onde os seus pacientes se perdem <em>antes de chegar até você</em></h1>
          <p className={styles.sub}>Eu analiso o caminho de quem procura você, do Google e do Instagram até a conversa no WhatsApp, e te entrego em PDF o que está fazendo pacientes desistirem, em ordem de prioridade.</p>
          <Comprar escuro />
        </div>
        <figure className={styles.exemplo}>
          <Image src="/images/diagnostico/exemplo-relatorio.webp" alt="Exemplo da primeira página do diagnóstico, com as três prioridades e a conta da perda" width={1230} height={1650} priority sizes="(min-width: 900px) 40vw, 90vw" />
          <figcaption>Exemplo com dados fictícios</figcaption>
        </figure>
      </section>

      <section className={styles.bloco}>
        <p className={styles.rotulo}>O que você recebe</p>
        <h2>Um mapa do seu perfil, não um material genérico</h2>
        <ol className={styles.lista}>
          {recebe.map((i) => <li key={i.t}><b>{i.t}</b><span>{i.d}</span></li>)}
        </ol>
      </section>

      <section className={`${styles.bloco} ${styles.claro}`}>
        <p className={styles.rotulo}>Como funciona</p>
        <h2>Três passos, sem reunião</h2>
        <ol className={styles.passos}>
          {passos.map((p, n) => <li key={p.t}><span className={styles.num}>{n + 1}</span><b>{p.t}</b><span>{p.d}</span></li>)}
        </ol>
        <Comprar />
      </section>

      <section className={styles.bloco}>
        <p className={styles.rotulo}>Dúvidas</p>
        <h2>Antes de comprar</h2>
        <div className={styles.duvidas}>
          {duvidas.map((d) => <details key={d.q}><summary>{d.q}</summary><p>{d.r}</p></details>)}
        </div>
      </section>

      <section className={styles.final}>
        <h2>Descubra o que está entre você e os seus próximos pacientes</h2>
        <Comprar escuro />
      </section>

      <footer className={styles.rodape}>Gabriel Batista · design e páginas para profissionais da saúde e da estética. Análise feita só com o que é público; não usa dados de pacientes e não promete resultado.</footer>
    </main>
  );
}
