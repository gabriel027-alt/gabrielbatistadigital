import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Bricolage_Grotesque } from "next/font/google";
import { Arrow } from "@/components/ui/icons";
import { ComoFuncionaReveal } from "@/components/ComoFuncionaReveal";
import { Cena, type Quadro } from "@/components/como-funciona/Cena";
import { Conta } from "@/components/como-funciona/Conta";
import { Trilha } from "@/components/como-funciona/Trilha";
import { Medicao } from "@/components/como-funciona/Medicao";
import { ContactTracking } from "@/components/ContactTracking";
import { ConsentBanner, ConsentPreferences } from "@/components/ConsentBanner";
import { privacyCopy } from "@/lib/privacy-copy";
import { Feed, GoogleInicio, GoogleResultados, IgBusca, IgPerfil, Notificacao, Quiz, SiteConcorrente, SuaPagina, TelaInicial, Zap, type Contexto } from "@/components/como-funciona/telas";
import { areaDe, cidadeDe, oferta } from "@/lib/como-funciona";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./como-funciona.module.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "variable", axes: ["wdth", "opsz"], variable: "--cf-display", display: "swap" });

export const viewport = { themeColor: "#faf6ef" };
export const metadata: Metadata = {
  title: { absolute: "Onde seus pacientes se perdem | Gabriel Batista" },
  description: "O caminho de quem procura o seu serviço no Google, tela por tela: onde ele se perde hoje e o que muda com uma página sua.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/propostas/como-funciona" },
};

type Props = { searchParams: Promise<{ para?: string; cidade?: string }> };

/** One step: the text on one side, and the pinned phone that the reader's scroll moves forward on the other. */
function Passo({ numero, rotulo, titulo, children, cena, rotuloCena, virada = false }: { numero: string; rotulo: React.ReactNode; titulo: string; children: React.ReactNode; cena: Quadro[]; rotuloCena: string; virada?: boolean }) {
  return <li className={`${styles.passo} ${virada ? styles.virada : ""}`} id={`cf-passo-${numero.split(" ")[0]}`} data-passo>
    <div className={styles.texto}><p className={styles.numero}>{numero} · {rotulo}</p><h2>{titulo}</h2>{children}</div>
    <Cena quadros={cena} rotulo={rotuloCena} etapa={<>Passo {numero.split(" ")[0]}<span aria-hidden="true"> · </span>{rotulo}</>} />
  </li>;
}

export default async function ComoFunciona({ searchParams }: Props) {
  const q = await searchParams;
  const a = areaDe(q.para), cidade = cidadeDe(q.cidade);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const ondeBusca = cidade ? `em ${cidade}` : "na sua cidade";
  const c: Contexto = { a, cidade, consulta, ondeBusca };
  const contato = buildWhatsAppUrl("Olá, Gabriel! Vi a página de como funciona e quero ver como ficaria a minha.");
  const perda = <span className={styles.perda}>Perda</span>;
  // The message her page writes from the two answers: the lead never types it.
  const pedido = `Olá! Vi sua página e quero agendar ${a.pedido} (${a.opcoes[0].toLowerCase()}). Quero começar esta semana. Tem horário no sábado?`;
  const generico = "Olá! Gostaria de mais informações.";
  const promocao = Date.now() < oferta.fim.getTime();
  const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const ref = a.referencia;
  const resposta = "Oi! Tenho sábado às 10h. Posso reservar para você?";

  // Finger positions are % of the phone screen. Each list is one scene; each screen with a legenda is one beat, moved
  // forward by the reader's scroll, and the screens after it without one play on their own.
  const busca: Quadro[] = [
    { tela: <GoogleInicio c={c} />, ms: 1200, dedo: { x: 50, y: 30 }, legenda: "Ela abre o Google." },
    { tela: <GoogleInicio c={c} teclado />, ms: 500, dedo: { x: 50, y: 30, toque: true } },
    { chave: "g", tela: <GoogleInicio c={c} teclado digitando />, ms: 2900, legenda: "Digita o que quer e onde." },
    { chave: "g", tela: <GoogleInicio c={c} teclado digitando />, ms: 700, dedo: { x: 86, y: 93, toque: true }, legenda: "E pesquisa." },
  ];
  const resultados: Quadro[] = [
    { chave: "r", tela: <GoogleResultados c={c} />, ms: 1800, legenda: "Aparecem os concorrentes que têm página." },
    { chave: "r", tela: <GoogleResultados c={c} rolagem={1} />, ms: 1600, dedo: { x: 60, y: 70, arrasta: true }, legenda: "Ela rola a tela procurando." },
    { chave: "r", tela: <GoogleResultados c={c} rolagem={2} />, ms: 1900, dedo: { x: 60, y: 70, arrasta: true }, legenda: "Você não está entre eles." },
    { chave: "r", tela: <GoogleResultados c={c} rolagem={2} />, ms: 700, dedo: { x: 50, y: 47, toque: true } },
    { tela: <SiteConcorrente c={c} />, ms: 2200, legenda: "Ela entra no site de um concorrente." },
  ];
  const perfil: Quadro[] = [
    { tela: <IgBusca c={c} />, ms: 2600, legenda: "Mesmo quem procura no Instagram acha você no meio de outros perfis." },
    { chave: "igb", tela: <IgBusca c={c} digitando={false} />, ms: 900, dedo: { x: 40, y: 32 } },
    { chave: "igb", tela: <IgBusca c={c} digitando={false} />, ms: 500, dedo: { x: 40, y: 32, toque: true } },
    { chave: "igp", tela: <IgPerfil c={c} />, ms: 1700, legenda: "Abre o seu perfil." },
    { chave: "igp", tela: <IgPerfil c={c} duvidas />, ms: 2200, legenda: "E as dúvidas ficam sem resposta." },
    { tela: <TelaInicial aviso="Fechou o app sem perguntar" />, ms: 1500, legenda: "Muita gente não pergunta: só fecha." },
  ];
  const anuncio: Quadro[] = [
    { chave: "feed", tela: <Feed />, ms: 1600, dedo: { x: 55, y: 60, arrasta: true }, legenda: "Ela vê o seu anúncio no feed." },
    { chave: "feed", tela: <Feed />, ms: 600, dedo: { x: 50, y: 60, toque: true }, legenda: "Toca em enviar mensagem." },
    { tela: <Zap nome="Seu nome" status="visto por último hoje" vazio="Nenhuma mensagem ainda" campo="Olá! Gostaria de mais informações." />, ms: 2300, dedo: { x: 88, y: 93 }, legenda: "Cai numa conversa vazia, sem preço nem endereço." },
    { tela: <TelaInicial aviso="Mensagem não enviada" />, ms: 1800, legenda: "Desiste antes do “oi”. O clique já foi pago." },
  ];
  const conta: Quadro[] = [
    { tela: <IgPerfil c={c} />, ms: 1800, legenda: "Hoje, tudo passa por um perfil." },
    { tela: <TelaInicial aviso="Não foi possível carregar este perfil" />, ms: 2000, legenda: "Se ele cair, os contatos novos param." },
  ];
  const comPagina: Quadro[] = [
    { tela: <GoogleInicio c={c} teclado digitando />, ms: 2600, legenda: "A mesma busca…" },
    { chave: "rv", tela: <GoogleResultados c={c} comVoce />, ms: 1300, legenda: "…agora com a sua página entre os resultados." },
    { chave: "rv", tela: <GoogleResultados c={c} comVoce rolagem={1} />, ms: 1500, dedo: { x: 60, y: 70, arrasta: true } },
    { chave: "rv", tela: <GoogleResultados c={c} comVoce rolagem={1} />, ms: 600, dedo: { x: 45, y: 58, toque: true }, legenda: "Ela toca na sua página." },
    { chave: "site", tela: <SuaPagina c={c} />, ms: 1700, legenda: "Vê quem você é e o seu espaço." },
    { chave: "site", tela: <SuaPagina c={c} rolagem={1} />, ms: 2000, dedo: { x: 60, y: 70, arrasta: true }, legenda: "Entende como funciona, para quem é e onde fica." },
    { chave: "site", tela: <SuaPagina c={c} rolagem={2} />, ms: 1300, dedo: { x: 60, y: 70, arrasta: true } },
    { chave: "site", tela: <SuaPagina c={c} rolagem={2} />, ms: 600, dedo: { x: 50, y: 72, toque: true }, legenda: `E toca em “${a.botao}”.` },
    { chave: "qz0", tela: <Quiz c={c} passo={0} />, ms: 1100, dedo: { x: 50, y: 41 }, legenda: "A página faz duas perguntas rápidas." },
    { chave: "qz0", tela: <Quiz c={c} passo={0} escolha={0} />, ms: 700, dedo: { x: 50, y: 41, toque: true } },
    { chave: "qz1", tela: <Quiz c={c} passo={1} />, ms: 900, dedo: { x: 50, y: 41 } },
    { chave: "qz1", tela: <Quiz c={c} passo={1} escolha={0} />, ms: 900, dedo: { x: 50, y: 41, toque: true } },
    { chave: "zap", tela: <Zap nome="Seu nome" status="online" campo={pedido} />, ms: 1900, dedo: { x: 88, y: 93 }, legenda: "O WhatsApp já abre com a mensagem pronta. Ela não digita nada." },
    { chave: "zap", tela: <Zap nome="Seu nome" status="online" campo={pedido} />, ms: 600, dedo: { x: 88, y: 93, toque: true } },
    { chave: "zap", tela: <Zap nome="Seu nome" status="online" mensagens={[{ de: "eu", texto: pedido, hora: "10:42" }]} />, ms: 1800 },
  ];
  const conversa: Quadro[] = [
    { tela: <Notificacao texto={pedido} />, ms: 2200, legenda: "No seu celular, a mensagem chega pronta." },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }]} campo={resposta} digitandoCampo />, ms: 3200, legenda: "Você responde com um horário, não com dez perguntas." },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }]} />, ms: 1600 },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="digitando…" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }]} />, ms: 1400 },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }, { de: "ela", texto: "Pode sim! Até sábado 😊", hora: "10:45" }]} />, ms: 2000, legenda: "Quem chega pela página já sabe o que quer." },
  ];
  // The same person on two phones at the same moment: only Instagram on the left, with a page on the right.
  const lento = [{ de: "eu" as const, texto: generico, hora: "21:14" }];
  const rapido = [{ de: "eu" as const, texto: pedido, hora: "21:14" }];
  const duelo: Quadro[] = [
    { tela: <IgPerfil c={c} />, tela2: <SuaPagina c={c} />, ms: 1500, legenda: "A mesma pessoa encontra você, nos dois casos." },
    { tela: <IgPerfil c={c} duvidas />, tela2: <SuaPagina c={c} rolagem={1} />, dedo2: { x: 60, y: 70, arrasta: true }, ms: 1500, legenda: "Ela procura preço, endereço e como funciona." },
    { tela: <Zap nome="Seu nome" status="visto por último hoje" vazio="Nenhuma mensagem ainda" campo={generico} />, tela2: <Quiz c={c} passo={0} escolha={0} />, dedo2: { x: 50, y: 41, toque: true }, ms: 1500, legenda: "Decide chamar: de um lado, um “oi” genérico; do outro, duas respostas." },
    { tela: <Zap nome="Seu nome" status="visto por último hoje" mensagens={lento} />, tela2: <Zap nome="Seu nome" status="online" mensagens={rapido} />, ms: 1500, legenda: "As duas mensagens chegam no seu WhatsApp." },
    { tela: <Zap nome="Seu nome" status="online" mensagens={[...lento, { de: "ela", texto: "Oi! Qual procedimento você procura? Para quando?", hora: "23:40" }]} />, tela2: <Zap nome="Seu nome" status="online" mensagens={[...rapido, { de: "ela", texto: resposta, hora: "21:20" }]} />, ms: 1500, legenda: "Numa, você ainda precisa perguntar tudo. Na outra, já responde com um horário." },
    { tela: <TelaInicial aviso="Ela já agendou em outro lugar" />, tela2: <Zap nome="Seu nome" status="online" mensagens={[...rapido, { de: "ela", texto: resposta, hora: "21:20" }, { de: "eu", texto: "Pode sim! Até sábado 😊", hora: "21:21" }]} />, ms: 1500, legenda: "A diferença não é o anúncio nem o perfil: é o caminho." },
  ];
  const funil = [
    { etapa: "Aparecer", hoje: `Quem pesquisa no Google não vê o perfil e vai para quem tem página.`, pagina: "Você aparece com o seu nome, o serviço e a cidade." },
    { etapa: "Entender", hoje: "Preço, endereço e como funciona ficam espalhados em posts e destaques.", pagina: "Tudo numa página: como funciona, para quem é e onde fica." },
    { etapa: "Confiar", hoje: "Ela não sabe quem você é antes de chamar, e fica com a que explicou melhor.", pagina: "Sua história, seu espaço, sua formação e o que esperar do primeiro atendimento." },
    { etapa: "Chamar", hoje: "O botão abre um WhatsApp em branco, e muita gente desiste antes do “oi”.", pagina: "Duas perguntas rápidas e o WhatsApp abre com a mensagem pronta." },
    { etapa: "Agendar", hoje: "Você responde dez perguntas, a conversa esfria e ela some.", pagina: "Você já sabe o que ela quer e para quando: responde com um horário." },
  ];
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
    ["Prazo e preço fechados", "No ar em até 7 dias, com duas rodadas de ajuste antes de publicar. Sem mensalidade."],
    ["É sua de verdade", "Domínio no seu nome e hospedagem do primeiro ano incluída. A página é sua, não fica presa a mim."],
  ];

  return <div className={`${styles.page} ${display.variable}`}>
    <ComoFuncionaReveal>
      {/* The opening: the "g" of the brand and its red dot, which then opens the page. CSS only, so the page shows
          without JavaScript; once a session, and never with reduced motion. */}
      <div id="cf-intro" className={styles.intro} aria-hidden="true"><span className={styles.introMarca}><span className={styles.introG}>g</span><span className={styles.introPonto} /></span><span className={styles.introFrase}>o caminho até você</span></div>
      <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem("cf-intro"))document.head.insertAdjacentHTML("beforeend","<style>#cf-intro{display:none!important}</style>");sessionStorage.setItem("cf-intro","1")}catch(e){}` }} />
      <Trilha contato={contato} passos={[{ rotulo: "A busca", perda: false }, { rotulo: "Os concorrentes", perda: true }, { rotulo: "O perfil", perda: true }, { rotulo: "O anúncio", perda: true }, { rotulo: "Uma conta só", perda: true }, { rotulo: "Com a página", perda: false }, { rotulo: "A conversa", perda: false }]} />
      <Medicao />
      <ContactTracking />
      <a className={styles.skip} href="#cf-conteudo">Pular para o conteúdo</a>
      <header className={styles.header}>
        <Link className={styles.logo} href="/">Gabriel<span aria-hidden="true">•</span>Batista</Link>
        <a className={styles.headerLink} data-track-place="cf-topo" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver a minha</a>
      </header>

      {/* In the page flow, never over the scenes; Google loads only after "Aceitar", and the reading events wait for it. */}
      <div className={styles.consentimento}><ConsentBanner copy={privacyCopy.pt} inline /></div>
      <main id="cf-conteudo">
        <section className={styles.hero} aria-labelledby="cf-titulo">
          <div className={styles.heroTexto}>
            <p className={styles.eyebrow}>O caminho até você</p>
            <h1 id="cf-titulo">Onde seus {a.quemPlural} se perdem antes de chegar até você<span className={styles.ponto}>.</span></h1>
            <p className={styles.sub}>Acompanhe alguém procurando {a.procedimento} {ondeBusca}, tela por tela.</p>
            {/* The page in three lines, for whoever won't scroll it all (the user's review, 18/12/2026). */}
            <ul className={styles.resumo}>
              <li><b>Hoje:</b> quem procura no Google não te encontra, e quem acha o perfil ainda precisa perguntar tudo.</li>
              <li><b>Com uma página sua:</b> você aparece, a pessoa vê o que precisa e chama no WhatsApp com a mensagem pronta.</li>
              <li><b>Como:</b> eu faço tudo, no ar em até 7 dias. <a href="#cf-oferta">Ver a condição de dezembro</a></li>
            </ul>
            <a className={styles.descer} href="#cf-passo-1"><i className={styles.deslizeDedo} aria-hidden="true" />Deslize para ver o caminho</a>
          </div>
          {/* Generated by the user on Higgsfield (Grok Imagine 2.0, 17/12/2026): someone searching at night, screen not shown. */}
          <figure className={styles.heroFoto}><Image src="/images/como-funciona/busca-sofa.webp" alt="Mulher no sofá, à noite, procurando um serviço no celular" fill preload sizes="(min-width: 900px) 42vw, 90vw" /></figure>
        </section>

        <ol className={styles.passos}>
          <Passo numero="1 de 7" rotulo="Hoje" titulo="Tudo começa numa busca." cena={busca} rotuloCena="Simulação: a pessoa abre o Google e digita a busca">
            <p>Muita gente que procura {a.procedimento} pela primeira vez não começa pelo Instagram. Abre o Google e digita o que quer e onde: “{consulta}”.</p>
          </Passo>
          <Passo numero="2 de 7" rotulo={perda} titulo="Quem tem página aparece. Quem não tem, fica de fora." cena={resultados} rotuloCena="Simulação: os resultados mostram concorrentes e a pessoa entra no site de um deles">
            <p>Os resultados mostram quem tem um site com o serviço e a cidade. O perfil do Instagram raramente aparece nessa busca. A pessoa rola, escolhe entre os que viu e entra no site de outro profissional. Você nem fica sabendo que ela procurou.</p>
          </Passo>
          <Passo numero="3 de 7" rotulo={perda} titulo="Quando ela acha o perfil, ainda falta tudo." cena={perfil} rotuloCena="Simulação: a pessoa acha o perfil, fica com dúvidas e fecha o aplicativo">
            <p>Quanto custa, onde fica, como funciona, se atende no sábado: no perfil, a resposta está espalhada entre posts e destaques. Para saber, ela precisa perguntar. Muita gente não pergunta, só fecha.</p>
          </Passo>
          <Passo numero="4 de 7" rotulo={perda} titulo="O anúncio leva a uma conversa em branco." cena={anuncio} rotuloCena="Simulação: a pessoa toca no anúncio, cai numa conversa vazia e desiste">
            <p>Se você impulsiona posts ou anuncia, quem clica cai direto num WhatsApp vazio, sem ter visto preço, endereço ou como funciona. Parte desiste antes do “oi”, e o clique já foi pago.</p>
          </Passo>
          <Passo numero="5 de 7" rotulo={<span className={styles.perda}>Risco</span>} titulo="Tudo depende de uma conta só." cena={conta} rotuloCena="Simulação: o perfil fica fora do ar">
            <p>Se o perfil for invadido, suspenso ou o alcance cair, os {a.quemPlural} novos param de chegar no mesmo dia. Uma página com o seu nome e o seu endereço é sua, e continua no ar.</p>
          </Passo>
        </ol>

        <section className={styles.funil} aria-labelledby="cf-funil" data-medir="funil">
          <p className={styles.eyebrow}>O funil, etapa por etapa</p>
          <h2 id="cf-funil">Onde o {a.quem} escapa hoje, e o que a página muda.</h2>
          <p className={styles.funilSub}>Todo {a.quem} novo passa por estas cinco etapas antes de agendar. Em cada uma, uma parte vai embora sem você saber. A página fecha esses buracos.</p>
          <ol className={styles.etapasFunil}>
            {funil.map((f, n) => <li key={f.etapa} style={{ "--n": n } as React.CSSProperties}>
              <span className={styles.funilNumero}>{String(n + 1).padStart(2, "0")}</span>
              <strong>{f.etapa}</strong>
              <p className={styles.funilHoje}><b>Hoje, só com o Instagram</b>{f.hoje}</p>
              <p className={styles.funilPagina}><b>Com a página</b>{f.pagina}</p>
              {/* The funnel drawn: the path of today narrows at each stage, the path with a page stays wide. */}
              <span className={styles.funilBarras} aria-hidden="true"><i style={{ "--w": [1, .74, .52, .34, .2][n] } as React.CSSProperties} /><i style={{ "--w": [1, .96, .92, .88, .84][n] } as React.CSSProperties} /></span>
            </li>)}
          </ol>
          <p className={styles.funilLegenda} aria-hidden="true"><span><i />Hoje, só com o Instagram</span><span><i />Com a página</span><small>Desenho para mostrar o formato do caminho, não uma medição.</small></p>
        </section>

        <ol className={styles.passos} start={6}>
          <Passo virada numero="6 de 7" rotulo="Com uma página sua" titulo="Ela encontra, entende e chama já sabendo o que quer." cena={comPagina} rotuloCena="Simulação: a pessoa encontra a sua página no Google, lê e chama no WhatsApp">
            <p>Uma página com o seu nome, os seus serviços e a sua cidade dá ao Google onde te mostrar. Quem chega vê o que você faz, como funciona e onde fica. Antes do WhatsApp, a página faz duas perguntas rápidas, e a conversa já abre com a mensagem pronta: a pessoa só toca em enviar.</p>
            <p className={styles.nota}>Aparecer no Google depende também de tempo e de outros fatores. A página é a base que hoje falta.</p>
          </Passo>
          <Passo virada numero="7 de 7" rotulo="Depois da página" titulo="A conversa já começa pela metade." cena={conversa} rotuloCena="Simulação: a mensagem chega no celular da profissional e o horário é marcado">
            <p>Em vez de “Olá, gostaria de mais informações”, chega uma mensagem que já diz o serviço e o dia. Você responde com um horário, não com dez perguntas, e o tempo que ia para explicar o básico fica para atender.</p>
            <p className={styles.nota}>Simulação para mostrar o caminho. Não é a conversa de um cliente real nem promessa de resultado.</p>
          </Passo>
        </ol>

        <section className={styles.duelo} aria-labelledby="cf-duelo" data-medir="duelo">
          <div className={styles.dueloTexto}>
            <p className={styles.eyebrow}>Lado a lado</p>
            <h2 id="cf-duelo">A mesma pessoa, os dois caminhos, ao mesmo tempo.</h2>
            <p>Role a página e acompanhe os dois celulares juntos: à esquerda, o caminho de hoje, só com o Instagram; à direita, o mesmo momento com uma página sua.</p>
          </div>
          <Cena quadros={duelo} lados={["Só Instagram", "Com uma página"]} rotulo="Simulação lado a lado: o caminho só com o Instagram e o caminho com uma página" etapa={<>Lado a lado</>} />
          <p className={styles.chamada}><a data-track-place="cf-lado-a-lado" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero o caminho da direita</a></p>
        </section>

        <section className={styles.contaSecao} aria-labelledby="cf-conta" data-medir="conta">
          <div>
            <p className={styles.eyebrow}>Faça a conta</p>
            <h2 id="cf-conta">Quanto vale um {a.quem} que procura e não chega?</h2>
            <p className={styles.funilSub}>Coloque o seu número. A conta usa só o que você digitar.</p>
          </div>
          <Conta preco={promocao ? oferta.preco : oferta.depois} quem={a.quem} quemPlural={a.quemPlural} />
        </section>

        <section className={styles.porque} aria-labelledby="cf-porque" data-medir="porque">
          <p className={styles.eyebrow}>Por que fazer comigo</p>
          <h2 id="cf-porque">Não é só uma página bonita. É o caminho até o seu WhatsApp.</h2>
          <div className={styles.quemFaz}>
            <span className={styles.quemFoto}><Image src="/images/hero/gabriel-sobre-mobile.webp" alt="Gabriel Batista" fill sizes="120px" /></span>
            <p><strong>Gabriel Batista</strong>Eu converso com você, escrevo os textos, desenho e publico a sua página. Do começo ao fim, uma pessoa só.</p>
          </div>
          <ul className={styles.diferenciais}>{diferenciais.map(([t, d], n) => <li key={t}><svg className={styles.icone} viewBox="0 0 24 24" aria-hidden="true"><path d={icones[n]} /></svg><strong>{t}</strong><span>{d}</span></li>)}</ul>
          <Link className={styles.referencia} href={ref.href}>
            <span className={styles.referenciaFoto}><Image src={ref.imagem} alt={`Projeto ${ref.nome}, de ${ref.segmento}`} fill sizes="(min-width: 900px) 40vw, 90vw" /></span>
            <span className={styles.referenciaTexto}><small>Veja ao vivo um projeto de {ref.segmento}</small><strong>{ref.nome}</strong><span>Um exemplo do nível do acabamento, não um modelo: a sua nasce do zero. <b>Abrir o projeto <Arrow size={14} /></b></span></span>
          </Link>
        </section>

        <section className={styles.como} aria-labelledby="cf-como" data-medir="oferta">
          <h2 id="cf-como">Como funciona</h2>
          <ol className={styles.etapas}>
            <li><strong>Uma conversa de 15 minutos.</strong><span>O que você atende, para quem e como você quer aparecer.</span></li>
            <li><strong>Data marcada.</strong><span>Metade no início, pelo Pix, e a outra metade na entrega.</span></li>
            <li><strong>No ar em até 7 dias.</strong><span>Com duas rodadas de ajuste antes de publicar.</span></li>
            <li><strong>É sua.</strong><span>Domínio no seu nome e hospedagem do primeiro ano incluída. Sem mensalidade.</span></li>
          </ol>
          <div className={styles.oferta} id="cf-oferta">
            {promocao ? <>
              <p className={styles.ofertaSelo}>Oferta de dezembro · para as 3 primeiras páginas, até {oferta.ate}</p>
              <p className={styles.ofertaPreco}><s>{reais(oferta.depois)}</s> <b>{reais(oferta.preco)}</b></p>
              <p>Metade no início e metade na entrega, pelo Pix. Depois de {oferta.ate}, o valor volta para {reais(oferta.depois)}.</p>
            </> : <>
              <p className={styles.ofertaPreco}><b>{reais(oferta.depois)}</b></p>
              <p>Metade no início e metade na entrega, pelo Pix.</p>
            </>}
            <ul><li>Página feita do zero</li><li>Perguntas de qualificação e mensagem pronta no WhatsApp</li><li>No ar em até 7 dias, 2 rodadas de ajuste</li><li>Domínio e 1º ano de hospedagem incluídos</li><li>Sem mensalidade</li></ul>
            <a className={styles.ofertaBotao} data-track-place="cf-oferta" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha</a>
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
            <details><summary>Eu preciso escrever os textos ou tirar fotos?</summary><p>Não precisa chegar com nada pronto. Na conversa de 15 minutos eu entendo o que você faz e escrevo os textos; você só confere. Se tiver fotos do espaço, melhor; se não, a gente combina.</p></details>
          </div>
        </section>

        <section className={styles.final} id="cf-proximo" aria-labelledby="cf-final" data-medir="final">
          {/* The same woman as the opening, generated by the user on Higgsfield from that photo (17/12/2026): the search ends in a message. */}
          <figure className={styles.finalFoto}><Image src="/images/como-funciona/mensagem-cozinha.webp" alt="A mesma mulher, de dia, sorrindo enquanto manda uma mensagem pelo celular" fill sizes="(min-width: 900px) 34vw, 80vw" /></figure>
          <div className={styles.finalTexto}>
            <h2 id="cf-final">Quer ver como ficaria a sua?</h2>
            <p>Eu monto uma prévia com o seu perfil, sem compromisso. É só responder <strong>“quero ver”</strong> na nossa conversa do WhatsApp, ou tocar no botão.</p>
            <a className={styles.finalBotao} data-track-place="cf-final" href={contato} target="_blank" rel="noopener noreferrer"><span className={styles.ctaPonto} aria-hidden="true" />Quero ver como ficaria a minha</a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}><span>Gabriel Batista Digital</span><span>Páginas para profissionais e clínicas. Sem promessa de resultado: o que muda é o caminho até você.</span><span><a href={privacyCopy.pt.path}>Privacidade</a> · <ConsentPreferences label="Cookies" className={styles.cookiesBotao} /></span></footer>
    </ComoFuncionaReveal>
  </div>;
}
