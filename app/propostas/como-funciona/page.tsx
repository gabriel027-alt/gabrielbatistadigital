import type { Metadata } from "next";
import Image from "next/image";
import { Bricolage_Grotesque } from "next/font/google";
import { ComoFuncionaReveal } from "@/components/ComoFuncionaReveal";
import { CelularFixo } from "@/components/como-funciona/Cena";
import { Medicao } from "@/components/como-funciona/Medicao";
import { ContactTracking } from "@/components/ContactTracking";
import { ConsentBanner, ConsentPreferences } from "@/components/ConsentBanner";
import { privacyCopy } from "@/lib/privacy-copy";
import { GoogleResultados, IgPerfil, Notificacao, SuaPagina, TelaInicial, Zap, type Contexto } from "@/components/como-funciona/telas";
import { areaDe, cidadeDe, oferta } from "@/lib/como-funciona";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./como-funciona.module.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "variable", axes: ["wdth", "opsz"], variable: "--cf-display", display: "swap" });

export const viewport = { themeColor: "#faf6ef" };
// The card WhatsApp shows before the lead opens the link carries her own promise, niche and city (18/12/2026).
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = await searchParams;
  const a = areaDe(q.para), cidade = cidadeDe(q.cidade);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const title = `Onde seus ${a.quemPlural} se perdem antes de chegar até você`;
  const description = `Quem procura “${consulta}” no Google: onde essa pessoa se perde hoje e o que muda com uma página sua.`;
  const imagem = `/og/como-funciona?${new URLSearchParams({ ...(q.para ? { para: q.para } : {}), ...(cidade ? { cidade } : {}) })}`;
  return {
    title: { absolute: `${title} | Gabriel Batista` },
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: "/propostas/como-funciona" },
    openGraph: { title, description, url: "/propostas/como-funciona", siteName: "Gabriel Batista", locale: "pt_BR", type: "website", images: [{ url: imagem, width: 800, height: 420, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [imagem] },
  };
}

type Props = { searchParams: Promise<{ para?: string; cidade?: string }> };

export default async function ComoFunciona({ searchParams }: Props) {
  const q = await searchParams;
  const a = areaDe(q.para), cidade = cidadeDe(q.cidade);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const ondeBusca = cidade ? `em ${cidade}` : "na sua cidade";
  const c: Contexto = { a, cidade, consulta, ondeBusca };
  // The lead reads this page inside a conversation with the prospecting number, so the buttons go back to that
  // number, and the message carries on from the proposal (the user, 18/12/2026). The number lives only in Vercel's
  // environment, never in Git (public repository); without it, the site's number is the fallback.
  const continuar = "Oi, Gabriel! Vi a página que você me mandou e quero ver a prévia da minha.";
  const comercial = (process.env.NEXT_PUBLIC_WHATSAPP_COMERCIAL ?? "").replace(/\D/g, "");
  const contato = comercial ? `https://wa.me/${comercial}?text=${encodeURIComponent(continuar)}` : buildWhatsAppUrl(continuar);
  // At the offer the lead can skip the preview and ask for the page itself; a call only if they ask for one (the user, 18/12/2026).
  const fechar = "Oi, Gabriel! Vi a página que você me mandou e quero uma página para mim. Como fazemos?";
  const contatoFechar = comercial ? `https://wa.me/${comercial}?text=${encodeURIComponent(fechar)}` : buildWhatsAppUrl(fechar);

  // The message her page writes from the two answers: the lead never types it.
  const pedido = `Olá! Vi sua página e quero agendar ${a.pedido} (${a.opcoes[0].toLowerCase()}). Quero começar esta semana. Tem horário no sábado?`;
  const generico = "Olá! Gostaria de mais informações.";
  const promocao = Date.now() < oferta.fim.getTime();
  const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });



  const icones = [
    "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
    "M4 20l4-1L19 8l-3-3L5 16z M14 7l3 3",
    "M3 12h11 M10 7l5 5-5 5 M18 5v14",
    "M12 3l8 3v6c0 4-3.5 7.5-8 9-4.5-1.5-8-5-8-9V6z M8.5 12l2.5 2.5 4.5-5",
    "M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5 M8 14h3",
    "M8 14a4 4 0 1 1 3.5-6 M11.5 8H21 M17 8v4 M20 8v3",
  ];
  const diferenciais = [
    ["Você fala com quem faz", "Sem atendente nem repasse: quem conversa com você é quem desenha e publica a página."],
    ["Feita do zero, com a sua cara", "Nenhum modelo pronto. Cada página nasce da sua marca, do seu espaço e do seu jeito de atender."],
    ["Desenhada para virar conversa", "Não é só bonita: cada parte leva ao próximo passo, com as perguntas de qualificação e a mensagem pronta no WhatsApp."],
    ["Dentro das regras", "Textos revisados com um checklist das regras do seu conselho profissional, sem promessa de resultado."],


  ];

  return <div className={`${styles.page} ${display.variable}`}>
    <ComoFuncionaReveal>
      {/* The fixed button shows once the hero's own button has left the screen, so the two never sit on top of each other. */}
      <script dangerouslySetInnerHTML={{ __html: `addEventListener("DOMContentLoaded",function(){var b=document.querySelector("[data-track-place=cf-hero]"),f=document.getElementById("cf-fixo");if(!b||!f||!window.IntersectionObserver){f&&f.setAttribute("data-visivel","");return}new IntersectionObserver(function(e){e[0].isIntersecting?f.removeAttribute("data-visivel"):f.setAttribute("data-visivel","")}).observe(b)})` }} />
      <Medicao />
      <ContactTracking />
      <a className={styles.skip} href="#cf-conteudo">Pular para o conteúdo</a>
      <a id="cf-fixo" className={styles.ctaFixo} data-track-place="cf-fixo" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha</a>
      <header className={styles.header}>
        <span className={styles.logo}>Gabriel<span aria-hidden="true">•</span>Batista</span>
        <a className={styles.headerLink} data-track-place="cf-topo" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver a minha</a>
      </header>

      {/* In the page flow, never over the scenes; Google loads only after "Aceitar", and the reading events wait for it. */}
      <main id="cf-conteudo">
        <section className={styles.hero} aria-labelledby="cf-titulo">
          <div className={styles.heroTexto}>
            <p className={styles.eyebrow}>O caminho até você</p>
            <h1 id="cf-titulo">Onde seus {a.quemPlural} se perdem antes de chegar até você<span className={styles.ponto}>.</span></h1>
            <p className={styles.sub}>O caminho de quem procura {a.procedimento} {ondeBusca}, e onde você perde essa pessoa hoje.</p>
            {/* The page in three lines, for whoever won't scroll it all (the user's review, 18/12/2026). */}
            <ul className={styles.resumo}>
              <li><b>Hoje:</b> quem procura no Google não te encontra, e quem acha o perfil ainda precisa perguntar tudo.</li>
              <li><b>Com uma página sua:</b> você aparece, a pessoa vê o que precisa e chama no WhatsApp com a mensagem pronta.</li>
              <li><b>Como:</b> eu faço tudo, no ar em até 7 dias.</li>
            </ul>
            <div className={styles.heroAcoes}>
              <a className={styles.heroCta} data-track-place="cf-hero" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha</a>
              <a className={styles.heroVer} href="#cf-perdas">Ver onde você perde ↓</a>
            </div>
          </div>
          {/* Generated by the user on Higgsfield (Grok Imagine 2.0, 17/12/2026): someone searching at night, screen not shown. */}
          <figure className={styles.heroFoto}><Image src="/images/como-funciona/busca-sofa.webp" alt="Mulher no sofá, à noite, procurando um serviço no celular" fill preload sizes="(min-width: 900px) 42vw, 90vw" /></figure>
        </section>

        {/* Static and short, for conversion (the user, 18/12/2026: "eu quero conversão"): one still phone per point, one
            line each, and the button always at hand. The scroll-driven scenes, the rail, the funnel and the sum left. */}
        <div className={styles.consentimento}><ConsentBanner copy={privacyCopy.pt} inline /></div>
        <section className={styles.perdas} id="cf-perdas" aria-labelledby="cf-perdas-titulo" data-medir="perdas">
          <p className={styles.eyebrow}>Hoje, só com o Instagram</p>
          <h2 id="cf-perdas-titulo">Quatro lugares onde {a.quemPlural} novos escapam.</h2>
          <ol className={styles.cartoes}>
            <li><CelularFixo tela={<GoogleResultados c={c} rolagem={2} />} /><span className={styles.cartaoNumero}>01</span><h3>Você não aparece no Google.</h3><p>Quem pesquisa “{consulta}” vê os concorrentes que têm página e entra no site deles.</p></li>
            <li><CelularFixo tela={<IgPerfil c={c} duvidas />} /><span className={styles.cartaoNumero}>02</span><h3>No perfil, falta o básico.</h3><p>Preço, endereço e como funciona ficam espalhados. Muita gente não pergunta: só fecha.</p></li>
            <li><CelularFixo tela={<Zap nome="Seu nome" status="visto por último hoje" vazio="Nenhuma mensagem ainda" campo={generico} />} /><span className={styles.cartaoNumero}>03</span><h3>O anúncio cai numa conversa em branco.</h3><p>Quem clica não viu nada antes do WhatsApp. Parte desiste antes do “oi”, e o clique já foi pago.</p></li>
            <li><CelularFixo tela={<TelaInicial aviso="Não foi possível carregar este perfil" />} /><span className={styles.cartaoNumero}>04</span><h3>Tudo depende de uma conta só.</h3><p>Se o perfil cair ou o alcance despencar, os {a.quemPlural} novos param de chegar no mesmo dia.</p></li>
          </ol>
        </section>

        <section className={styles.solucao} aria-labelledby="cf-solucao" data-medir="solucao">
          <p className={styles.eyebrow}>Com uma página sua</p>
          <h2 id="cf-solucao">Ela encontra, entende e chama já sabendo o que quer.</h2>
          <ol className={styles.cartoes}>
            <li><CelularFixo tela={<GoogleResultados c={c} comVoce />} /><span className={styles.cartaoNumero}>01</span><h3>Você aparece na busca.</h3><p>Com o seu nome, o seu serviço e a sua cidade.</p></li>
            <li><CelularFixo tela={<SuaPagina c={c} rolagem={1} />} /><span className={styles.cartaoNumero}>02</span><h3>Ela entende antes de chamar.</h3><p>Quem você é, o seu espaço, como funciona e onde fica.</p></li>
            <li><CelularFixo tela={<Zap nome="Seu nome" status="online" mensagens={[{ de: "eu", texto: pedido, hora: "10:42" }]} />} /><span className={styles.cartaoNumero}>03</span><h3>A mensagem chega pronta.</h3><p>Duas perguntas rápidas e o WhatsApp abre com o pedido escrito. Ela só toca em enviar.</p></li>
            <li><CelularFixo tela={<Notificacao texto={pedido} />} /><span className={styles.cartaoNumero}>04</span><h3>Você responde com um horário.</h3><p>Não com dez perguntas. O tempo de explicar o básico vira tempo de atender.</p></li>
          </ol>
          <p className={styles.nota}>Simulação para mostrar o caminho, sem promessa de resultado. Aparecer no Google também depende de tempo.</p>
          <a className={styles.solucaoCta} data-track-place="cf-solucao" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha</a>
        </section>
        <section className={styles.porque} aria-labelledby="cf-porque" data-medir="porque">
          <p className={styles.eyebrow}>Por que fazer comigo</p>
          <h2 id="cf-porque">Não é só uma página bonita. É o caminho até o seu WhatsApp.</h2>
          <div className={styles.quemFaz}>
            <span className={styles.quemFoto}><Image src="/images/hero/gabriel-sobre-mobile.webp" alt="Gabriel Batista" fill sizes="120px" /></span>
            <p><strong>Gabriel Batista</strong>Eu converso com você, escrevo os textos, desenho e publico a sua página. Do começo ao fim, uma pessoa só.</p>
          </div>
          <ul className={styles.diferenciais}>{diferenciais.map(([t, d], n) => <li key={t}><svg className={styles.icone} viewBox="0 0 24 24" aria-hidden="true"><path d={icones[n]} /></svg><strong>{t}</strong><span>{d}</span></li>)}</ul>
        </section>

        <section className={styles.como} aria-labelledby="cf-como" data-medir="oferta">
          <h2 id="cf-como">Como fechar</h2>
          <div className={styles.oferta} id="cf-oferta">
            {promocao ? <>
              <p className={styles.ofertaSelo}>Oferta de dezembro · para as 3 primeiras páginas, até {oferta.ate}</p>
              <p className={styles.ofertaPreco}><s>{reais(oferta.depois)}</s> <b>{reais(oferta.preco)}</b></p>
              <p>Metade no início e metade na entrega, pelo Pix. Depois de {oferta.ate}, o valor volta para {reais(oferta.depois)}.</p>
            </> : <>
              <p className={styles.ofertaPreco}><b>{reais(oferta.depois)}</b></p>
              <p>Metade no início e metade na entrega, pelo Pix.</p>
            </>}
            <ul><li>Você me chama no WhatsApp e a gente combina tudo por ali</li><li>Página feita do zero, com perguntas de qualificação e mensagem pronta no WhatsApp</li><li>No ar em até 7 dias, com 2 rodadas de ajuste antes de publicar</li><li>Domínio no seu nome e 1º ano de hospedagem incluídos</li><li>Sem mensalidade: a página é sua</li></ul>
            <a className={styles.ofertaBotao} data-track-place="cf-oferta" href={contatoFechar} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero uma página</a>
          </div>
        </section>

        <section className={styles.duvidasSecao} aria-labelledby="cf-duvidas" data-medir="duvidas">
          <p className={styles.eyebrow}>Antes de decidir</p>
          <h2 id="cf-duvidas">As dúvidas de quem está decidindo.</h2>
          <div className={styles.faq}>
            <details><summary>Meu Instagram já funciona bem. Preciso mesmo de uma página?</summary><p>O Instagram continua sendo a vitrine. A página é o lugar para onde ele leva: onde a pessoa entende, confia e chama já sabendo o que quer. E ela também aparece para quem pesquisa no Google, que hoje não te encontra.</p></details>
            <details><summary>Em quanto tempo eu apareço no Google?</summary><p>Depende da sua cidade, da concorrência e do tempo. Não existe prazo garantido, e quem promete isso está chutando. A página é a base que hoje falta para o Google ter onde te mostrar.</p></details>
            <details><summary>E se eu não gostar?</summary><p>Antes de publicar, são duas rodadas de ajuste. A página só vai ao ar quando você aprovar.</p></details>
            <details><summary>Tem mensalidade?</summary><p>Não. O domínio fica no seu nome e o primeiro ano de hospedagem está incluído. Mudanças depois da entrega são combinadas à parte, só se você pedir.</p></details>
            <details><summary>Eu preciso escrever os textos ou tirar fotos?</summary><p>Não precisa chegar com nada pronto. Pelo WhatsApp eu entendo o que você faz e escrevo os textos; você só confere. Se tiver fotos do espaço, melhor; se não, a gente combina.</p></details>
          </div>
        </section>

        <section className={styles.final} id="cf-proximo" aria-labelledby="cf-final" data-medir="final">
          {/* The same woman as the opening, generated by the user on Higgsfield from that photo (17/12/2026): the search ends in a message. */}
          <figure className={styles.finalFoto}><Image src="/images/como-funciona/mensagem-cozinha.webp" alt="A mesma mulher, de dia, sorrindo enquanto manda uma mensagem pelo celular" fill sizes="(min-width: 900px) 34vw, 80vw" /></figure>
          <div className={styles.finalTexto}>
            {/* One decision, not a choice between preview and page (the user, 18/12/2026: the close has to make them close). */}
            <h2 id="cf-final">Vamos colocar a sua página no ar?</h2>
            <p>{promocao ? <>Até {oferta.ate}, por <strong>{reais(oferta.preco)}</strong>: metade para começar, pelo Pix, e a página no ar em até 7 dias.</> : <>Metade para começar, pelo Pix, e a página no ar em até 7 dias.</>} Você me chama, eu entendo o que você atende e começo no mesmo dia.</p>
            <a className={styles.finalBotao} data-track-place="cf-final" href={contatoFechar} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero a minha página</a>
            <p className={styles.finalGarantia}>Duas rodadas de ajuste antes de publicar. A página só vai ao ar quando você aprovar.</p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}><span>Gabriel Batista Digital</span><span>Páginas para profissionais e clínicas. Sem promessa de resultado: o que muda é o caminho até você.</span><span><a href={privacyCopy.pt.path}>Privacidade</a> · <ConsentPreferences label="Cookies" className={styles.cookiesBotao} /></span></footer>
    </ComoFuncionaReveal>
  </div>;
}
