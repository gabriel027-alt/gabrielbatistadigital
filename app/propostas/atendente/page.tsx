import type { Metadata } from "next";
import Image from "next/image";
import { Bricolage_Grotesque } from "next/font/google";
import { ComoFuncionaReveal } from "@/components/ComoFuncionaReveal";
import { CelularFixo } from "@/components/como-funciona/Cena";
import { ContactTracking } from "@/components/ContactTracking";
import { ConsentBanner, ConsentPreferences } from "@/components/ConsentBanner";
import { privacyCopy } from "@/lib/privacy-copy";
import { TelaInicial, Zap } from "@/components/como-funciona/telas";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import base from "../como-funciona/como-funciona.module.css";
import styles from "./atendente.module.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "variable", axes: ["wdth", "opsz"], variable: "--cf-display", display: "swap" });

export const viewport = { themeColor: "#faf6ef" };

const titulo = "Seu WhatsApp respondendo na hora, até de madrugada";
const descricao = "Um atendente feito para o seu negócio responde o básico em segundos e chama você quando alguém quer fechar. Teste agora no WhatsApp.";

export const metadata: Metadata = {
  title: { absolute: `${titulo} | Gabriel Batista` },
  description: descricao,
  robots: { index: false, follow: false },
  alternates: { canonical: "/propostas/atendente" },
  openGraph: { title: titulo, description: descricao, url: "/propostas/atendente", siteName: "Gabriel Batista", locale: "pt_BR", type: "website" },
};

// Prices approved by Gabriel on 27/12/2026; the first three clients pay less on the setup, never on the monthly fee.
const preco = { implantacao: 1997, primeiros: 1497, mensal: 497, pacote: 797 };
const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export default function Atendente() {
  // The demo runs on the attendant's own number (the new chip): writing "demonstração" opens the sample clinic. The
  // number lives only in Vercel's environment, never in Git (public repository); without it, the site's number.
  const numero = (process.env.NEXT_PUBLIC_WHATSAPP_ATENDENTE ?? process.env.NEXT_PUBLIC_WHATSAPP_COMERCIAL ?? "").replace(/\D/g, "");
  const link = (texto: string) => (numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : buildWhatsAppUrl(texto));
  const testar = link("Quero ver a demonstração do atendente");
  const quero = link("Oi, Gabriel! Vi a página do atendente e quero um para o meu negócio. Como fazemos?");

  const conversa = [
    { de: "ela" as const, texto: "Oi! Vocês abrem sábado?", hora: "23:41" },
    { de: "eu" as const, texto: "Oi! Aqui é o atendimento da Clínica Exemplo 😊 Atendemos de segunda a sexta, das 8h às 19h, e sábado das 8h às 12h.", hora: "23:41" },
    { de: "ela" as const, texto: "Quero agendar uma avaliação", hora: "23:42" },
    { de: "eu" as const, texto: "Perfeito! Já avisei a equipe, que confirma o seu horário logo cedo 🎉", hora: "23:42" },
  ];

  const icones = [
    "M12 3l8 3v6c0 4-3.5 7.5-8 9-4.5-1.5-8-5-8-9V6z M8.5 12l2.5 2.5 4.5-5",
    "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
    "M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v10H5z M12 15v2",
    "M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5 M8 14h3",
  ];
  const diferenciais = [
    ["Responde só o que você aprovou", "Nada de robô inventando resposta. Ele fala o que está no seu roteiro e, na dúvida, chama você."],
    ["Você decide quando entra", "Quer fechar, pediu valor, reclamou ou pediu uma pessoa: o aviso chega na hora, e você responde pelo próprio aviso."],
    ["O número e as contas são seus", "Tudo fica no seu nome. Se um dia quiser parar, o número continua seu e eu entrego tudo."],
    ["Relatório todo mês", "Quantas pessoas escreveram, quantas o atendente resolveu e quantas passaram para você."],
  ];

  return <div className={`${base.page} ${display.variable}`}>
    <ComoFuncionaReveal>
      <script dangerouslySetInnerHTML={{ __html: `addEventListener("DOMContentLoaded",function(){var b=document.querySelector("[data-track-place=at-hero]"),f=document.getElementById("at-fixo");if(!b||!f||!window.IntersectionObserver){f&&f.setAttribute("data-visivel","");return}new IntersectionObserver(function(e){e[0].isIntersecting?f.removeAttribute("data-visivel"):f.setAttribute("data-visivel","")}).observe(b)})` }} />
      <ContactTracking />
      <a className={base.skip} href="#at-conteudo">Pular para o conteúdo</a>
      <a id="at-fixo" className={base.ctaFixo} data-track-place="at-fixo" href={testar} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Testar agora no WhatsApp</a>
      <header className={base.header}>
        <span className={base.logo}>Gabriel<span aria-hidden="true">•</span>Batista</span>
        <a className={base.headerLink} data-track-place="at-topo" href={testar} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Testar agora</a>
      </header>

      <main id="at-conteudo">
        <section className={base.hero} aria-labelledby="at-titulo">
          <div className={base.heroTexto}>
            <p className={base.eyebrow}>Atendente de WhatsApp</p>
            <h1 id="at-titulo">Seu WhatsApp respondendo na hora, até de madrugada<span className={base.ponto}>.</span></h1>
            <p className={base.sub}>Um atendente feito para o seu negócio responde o básico em segundos e chama você quando alguém quer fechar.</p>
            <ul className={base.resumo}>
              <li><b>Hoje:</b> quem escreve fora de hora espera, esfria e fecha com quem respondeu primeiro.</li>
              <li><b>Com o atendente:</b> horário, endereço, valores e como funciona saem na hora, e você só entra para fechar.</li>
              <li><b>Como:</b> eu monto tudo com você, a partir do que você já responde todo dia.</li>
            </ul>
            <div className={base.heroAcoes}>
              <a className={base.heroCta} data-track-place="at-hero" href={testar} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Testar agora no WhatsApp</a>
              <a className={base.heroVer} href="#at-perdas">Ver onde você perde ↓</a>
            </div>
          </div>
          <div className={styles.heroCelular}><CelularFixo tela={<Zap nome="Clínica Exemplo" status="online" mensagens={conversa} />} /></div>
        </section>

        <div className={base.consentimento}><ConsentBanner copy={privacyCopy.pt} inline /></div>
        <section className={base.perdas} id="at-perdas" aria-labelledby="at-perdas-titulo">
          <p className={base.eyebrow}>Hoje, respondendo no braço</p>
          <h2 id="at-perdas-titulo">Quatro momentos em que o cliente esfria.</h2>
          <ol className={base.cartoes}>
            <li><CelularFixo tela={<Zap nome="Você" status="visto por último às 19:02" mensagens={[{ de: "eu", texto: "Oi, ainda dá pra agendar pra amanhã?", hora: "22:47" }]} />} /><span className={base.cartaoNumero}>01</span><h3>A mensagem chega fora de hora.</h3><p>À noite e no fim de semana, quem escreve fica sem resposta até você ver.</p></li>
            <li><CelularFixo tela={<Zap nome="Você" status="online" mensagens={[{ de: "ela", texto: "Qual o horário?", hora: "09:12" }, { de: "ela", texto: "Onde fica?", hora: "09:30" }, { de: "ela", texto: "Quanto custa?", hora: "10:05" }]} />} /><span className={base.cartaoNumero}>02</span><h3>As mesmas perguntas, o dia todo.</h3><p>Horário, endereço e valor tomam o tempo que era para atender quem já está aí.</p></li>
            <li><CelularFixo tela={<Zap nome="Você" status="online" mensagens={[{ de: "eu", texto: "Oi! Tenho horário amanhã às 10h, pode ser?", hora: "14:20" }, { de: "ela", texto: "Ah, já marquei em outro lugar, obrigada!", hora: "14:31" }]} />} /><span className={base.cartaoNumero}>03</span><h3>A resposta chega tarde.</h3><p>Quem pergunta em três lugares fecha com o primeiro que responde.</p></li>
            <li><CelularFixo tela={<TelaInicial aviso="27 conversas não lidas" />} /><span className={base.cartaoNumero}>04</span><h3>O quente se perde no meio.</h3><p>No meio de tanta mensagem, quem queria fechar hoje fica para depois.</p></li>
          </ol>
        </section>

        <section className={base.solucao} aria-labelledby="at-solucao">
          <p className={base.eyebrow}>Com o atendente</p>
          <h2 id="at-solucao">Ele resolve o básico. Você entra para fechar.</h2>
          <ol className={base.cartoes}>
            <li><CelularFixo tela={<Zap nome="Seu negócio" status="online" mensagens={[{ de: "ela", texto: "Oi, ainda dá pra agendar pra amanhã?", hora: "22:47" }, { de: "eu", texto: "Oi! Atendemos amanhã das 8h às 19h 😊 Quer que eu veja um horário pra você?", hora: "22:47" }]} />} /><span className={base.cartaoNumero}>01</span><h3>Responde em segundos.</h3><p>De dia, de noite e no fim de semana, com as suas palavras.</p></li>
            <li><CelularFixo tela={<Zap nome="Seu negócio" status="online" mensagens={[{ de: "ela", texto: "Quanto custa?", hora: "10:05" }, { de: "eu", texto: "A avaliação é R$ 150 e o valor exato do tratamento sai nela 😊", hora: "10:05" }]} />} /><span className={base.cartaoNumero}>02</span><h3>Valores, só se você quiser.</h3><p>Você decide o que ele pode dizer. O resto, ele passa para você.</p></li>
            <li><CelularFixo tela={<Zap nome="Avisos do atendimento" status="bot" mensagens={[{ de: "ela", texto: "🔥 Ana quer agendar uma avaliação. A conversa agora é sua: responda por aqui.", hora: "10:06" }]} />} /><span className={base.cartaoNumero}>03</span><h3>Quem quer fechar, chega até você.</h3><p>O aviso separa o quente do resto, na hora em que ele aparece.</p></li>
            <li><CelularFixo tela={<Zap nome="Seu negócio" status="online" mensagens={[{ de: "eu", texto: "Oi, Ana! Tenho amanhã às 9h ou às 15h. Qual fica melhor?", hora: "10:07" }, { de: "ela", texto: "9h! 🙌", hora: "10:07" }]} />} /><span className={base.cartaoNumero}>04</span><h3>Você responde com um horário.</h3><p>Pelo próprio aviso, e a conversa continua no seu número.</p></li>
          </ol>
          <p className={base.nota}>Conversas de exemplo, sem promessa de resultado. O atendente só lê texto: áudio e foto vão direto para você.</p>
        </section>

        <section className={styles.demo} aria-labelledby="at-demo">
          <div>
            <p className={base.eyebrow}>Veja com os próprios olhos</p>
            <h2 id="at-demo">Teste agora, como se fosse um cliente seu.</h2>
            <p>O botão abre o WhatsApp com a mensagem pronta. O atendente de uma clínica de exemplo responde na hora. Pergunte o que os seus clientes perguntam:</p>
            <ul className={styles.perguntas}><li>Abre sábado?</li><li>Onde fica?</li><li>Quanto custa?</li><li>Aceita cartão?</li><li>Quero agendar</li></ul>
            <a className={styles.demoBotao} data-track-place="at-demo" href={testar} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Testar o atendente no WhatsApp</a>
            <p className={styles.demoNota}>Quando pedir para agendar, quem recebe o aviso sou eu, e eu te chamo. Para encerrar o teste, escreva SAIR.</p>
          </div>
          <div className={styles.demoCelular}><CelularFixo tela={<Zap nome="Clínica Exemplo" status="online" campo="Quero ver a demonstração do atendente" />} /></div>
        </section>

        <section className={base.porque} aria-labelledby="at-porque">
          <p className={base.eyebrow}>Por que fazer comigo</p>
          <h2 id="at-porque">Não é um robô genérico. É o seu atendimento, do seu jeito.</h2>
          <div className={base.quemFaz}>
            <span className={base.quemFoto}><Image src="/images/hero/gabriel-sobre-mobile.webp" alt="Gabriel Batista" fill sizes="120px" /></span>
            <p><strong>Gabriel Batista</strong>Eu converso com você, monto o roteiro com as suas respostas, testo junto e acompanho todo mês. Você fala sempre com quem faz.</p>
          </div>
          <ul className={base.diferenciais}>{diferenciais.map(([t, d], n) => <li key={t}><svg className={base.icone} viewBox="0 0 24 24" aria-hidden="true"><path d={icones[n]} /></svg><strong>{t}</strong><span>{d}</span></li>)}</ul>
        </section>

        <section className={styles.etapasSecao} aria-labelledby="at-etapas">
          <p className={base.eyebrow}>Como funciona</p>
          <h2 id="at-etapas">Do primeiro papo ao atendente no ar.</h2>
          <ol className={styles.passos}>
            <li><strong>Uma conversa de 20 minutos</strong><span>Você me conta o que mais te perguntam, o seu horário e o que ele pode ou não dizer.</span></li>
            <li><strong>Eu monto o roteiro</strong><span>Com as suas palavras. Você lê, ajusta e aprova antes de qualquer cliente ver.</span></li>
            <li><strong>A gente testa junto</strong><span>Você conversa com ele como cliente e liga os avisos no seu celular.</span></li>
            <li><strong>No ar, com relatório</strong><span>Ele atende, você fecha. Todo mês, o relatório e os ajustes que precisar.</span></li>
          </ol>
        </section>

        <section className={base.como} aria-labelledby="at-como">
          <h2 id="at-como">Quanto custa</h2>
          <div className={base.oferta} id="at-oferta">
            <p className={base.ofertaSelo}>Condição para os 3 primeiros clientes</p>
            <p className={base.ofertaPreco}><s>{reais(preco.implantacao)}</s> <b>{reais(preco.primeiros)}</b></p>
            <p>De implantação, metade no início e metade quando o atendente entrar no ar. Em troca, um depoimento seu depois do primeiro mês.</p>
            <p className={styles.mensal}>Depois, {reais(preco.mensal)} por mês, sem fidelidade: para quando quiser, com aviso de 30 dias.</p>
            <ul><li>Roteiro feito com as suas respostas e aprovado por você</li><li>Avisos na hora para quem quer fechar, pediu valor ou reclamou</li><li>Relatório todo mês e ajustes no roteiro</li><li>Número e contas no seu nome</li><li>As mensagens cobradas pela Meta, acima das 1.000 grátis por mês, saem direto do seu cartão</li></ul>
            <a className={base.ofertaBotao} data-track-place="at-oferta" href={quero} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Quero o meu atendente</a>
          </div>
        </section>

        <section className={base.duvidasSecao} aria-labelledby="at-duvidas">
          <p className={base.eyebrow}>Antes de decidir</p>
          <h2 id="at-duvidas">As dúvidas de quem está decidindo.</h2>
          <div className={base.faq}>
            <details><summary>Cliente não gosta de falar com robô.</summary><p>Ele não gosta é de esperar. O atendente responde o que é simples na hora, diz que é o atendimento automático se perguntarem e chama você sempre que a conversa pede uma pessoa.</p></details>
            <details><summary>E se ele responder errado?</summary><p>Ele só fala o que está no roteiro que você aprovou. Quando não entende, oferece os assuntos uma vez e, se continuar sem entender, passa para você.</p></details>
            <details><summary>Vou perder o WhatsApp do meu celular?</summary><p>O número escolhido passa a funcionar pela plataforma oficial da Meta, e as conversas chegam a você pelos avisos. Por isso, o mais comum é usar um número só para o atendimento e manter o seu pessoal como está.</p></details>
            <details><summary>Tem algum custo além da mensalidade?</summary><p>Só o da Meta: as primeiras 1.000 respostas do mês são grátis, e acima disso ela cobra uma tarifa por mensagem, direto no seu cartão. Eu te mostro a conta antes de começar.</p></details>
            <details><summary>E se eu quiser parar?</summary><p>Sem fidelidade: é só avisar com 30 dias. O número e as contas continuam seus, e eu apago as conversas guardadas.</p></details>
          </div>
        </section>

        <section className={base.final} aria-labelledby="at-final">
          <figure className={base.finalFoto}><Image src="/images/como-funciona/mensagem-cozinha.webp" alt="Mulher sorrindo enquanto manda uma mensagem pelo celular" fill sizes="(min-width: 900px) 34vw, 80vw" /></figure>
          <div className={base.finalTexto}>
            <h2 id="at-final">Bora colocar o seu atendente para trabalhar?</h2>
            <p>Teste agora como cliente. Se fizer sentido, a gente conversa 20 minutos e eu começo no mesmo dia.</p>
            <a className={base.finalBotao} data-track-place="at-final" href={testar} target="_blank" rel="noopener noreferrer"><span className={base.ctaPonto} aria-hidden="true" />Testar o atendente agora</a>
            <p className={base.finalGarantia}>Ou, se já decidiu: <a href={quero} target="_blank" rel="noopener noreferrer" data-track-place="at-final-quero">quero o meu atendente</a>.</p>
          </div>
        </section>
      </main>

      <footer className={base.footer}><span>Gabriel Batista Digital</span><span>Atendente de WhatsApp para negócios locais. Sem promessa de resultado: o que muda é quem responde primeiro.</span><span><a href={privacyCopy.pt.path}>Privacidade</a> · <ConsentPreferences label="Cookies" className={base.cookiesBotao} /></span></footer>
    </ComoFuncionaReveal>
  </div>;
}
