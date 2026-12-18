import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Bricolage_Grotesque } from "next/font/google";
import { Arrow } from "@/components/ui/icons";
import { ComoFuncionaReveal } from "@/components/ComoFuncionaReveal";
import { Cena, type Quadro } from "@/components/como-funciona/Cena";
import { Feed, GoogleInicio, GoogleResultados, IgBusca, IgPerfil, Notificacao, SiteConcorrente, SuaPagina, TelaInicial, Zap, type Contexto } from "@/components/como-funciona/telas";
import { areaDe, cidadeDe } from "@/lib/como-funciona";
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
function Passo({ numero, rotulo, titulo, children, cena, rotuloCena, virada = false, id }: { numero: string; rotulo: React.ReactNode; titulo: string; children: React.ReactNode; cena: Quadro[]; rotuloCena: string; virada?: boolean; id?: string }) {
  return <li className={`${styles.passo} ${virada ? styles.virada : ""}`} id={id} data-passo>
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
  const pedido = `Olá! Vi sua página e quero agendar ${a.quem === "cliente" ? "uma consulta" : a.procedimento}. Tem horário no sábado?`;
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
    { chave: "site", tela: <SuaPagina c={c} rolagem={2} />, ms: 600, dedo: { x: 50, y: 72, toque: true }, legenda: "E chama no WhatsApp." },
    { chave: "zap", tela: <Zap nome="Seu nome" status="online" campo={pedido} digitandoCampo />, ms: 3400, legenda: "A mensagem já diz o que ela quer, e ela envia." },
    { chave: "zap", tela: <Zap nome="Seu nome" status="online" mensagens={[{ de: "eu", texto: pedido, hora: "10:42" }]} />, ms: 1800 },
  ];
  const conversa: Quadro[] = [
    { tela: <Notificacao texto={pedido} />, ms: 2200, legenda: "No seu celular, a mensagem chega pronta." },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }]} campo={resposta} digitandoCampo />, ms: 3200, legenda: "Você responde com um horário, não com dez perguntas." },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }]} />, ms: 1600 },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="digitando…" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }]} />, ms: 1400 },
    { chave: "zap2", tela: <Zap nome="Novo contato" status="online" mensagens={[{ de: "ela", texto: pedido, hora: "10:42" }, { de: "eu", texto: resposta, hora: "10:44" }, { de: "ela", texto: "Pode sim! Até sábado 😊", hora: "10:45" }]} />, ms: 2000, legenda: "Quem chega pela página já sabe o que quer." },
  ];

  return <div className={`${styles.page} ${display.variable}`}>
    <ComoFuncionaReveal>
      <a className={styles.skip} href="#cf-conteudo">Pular para o conteúdo</a>
      <header className={styles.header}>
        <Link className={styles.logo} href="/">Gabriel<span aria-hidden="true">•</span>Batista</Link>
        <a className={styles.headerLink} href="#cf-proximo">O próximo passo <span aria-hidden="true">↓</span></a>
      </header>

      <main id="cf-conteudo">
        <section className={styles.hero} aria-labelledby="cf-titulo">
          <div className={styles.heroTexto}>
            <p className={styles.eyebrow}>O caminho até você</p>
            <h1 id="cf-titulo">Onde seus {a.quemPlural} se perdem antes de chegar até você.</h1>
            <p className={styles.sub}>Acompanhe, tela por tela, alguém procurando {a.procedimento} {ondeBusca}: o que acontece hoje, quando tudo está só no Instagram, e o que muda com uma página sua, até a mensagem chegar no seu WhatsApp.</p>
            <a className={styles.descer} href="#cf-passo-1">Ver o caminho <span aria-hidden="true">↓</span></a>
          </div>
          {/* Generated by the user on Higgsfield (Grok Imagine 2.0, 17/12/2026): someone searching at night, screen not shown. */}
          <figure className={styles.heroFoto}><Image src="/images/como-funciona/busca-sofa.webp" alt="Mulher no sofá, à noite, procurando um serviço no celular" fill preload sizes="(min-width: 900px) 42vw, 90vw" /></figure>
        </section>

        <ol className={styles.passos}>
          <Passo id="cf-passo-1" numero="1 de 7" rotulo="Hoje" titulo="Tudo começa numa busca." cena={busca} rotuloCena="Simulação: a pessoa abre o Google e digita a busca">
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
          <Passo virada numero="6 de 7" rotulo="Com uma página sua" titulo="Ela encontra, entende e chama já sabendo o que quer." cena={comPagina} rotuloCena="Simulação: a pessoa encontra a sua página no Google, lê e chama no WhatsApp">
            <p>Uma página com o seu nome, os seus serviços e a sua cidade dá ao Google onde te mostrar. Quem chega vê o que você faz, como funciona e onde fica, e o botão do WhatsApp vem depois disso, não no lugar disso.</p>
            <p className={styles.nota}>Aparecer no Google depende também de tempo e de outros fatores. A página é a base que hoje falta.</p>
          </Passo>
          <Passo virada numero="7 de 7" rotulo="Depois da página" titulo="A conversa já começa pela metade." cena={conversa} rotuloCena="Simulação: a mensagem chega no celular da profissional e o horário é marcado">
            <p>Em vez de “Olá, gostaria de mais informações”, chega uma mensagem que já diz o serviço e o dia. Você responde com um horário, não com dez perguntas, e o tempo que ia para explicar o básico fica para atender.</p>
            <p className={styles.nota}>Simulação para mostrar o caminho. Não é a conversa de um cliente real nem promessa de resultado.</p>
          </Passo>
        </ol>

        <section className={styles.como} aria-labelledby="cf-como">
          <h2 id="cf-como">Como funciona</h2>
          <ol className={styles.etapas}>
            <li><strong>Uma conversa de 15 minutos.</strong><span>O que você atende, para quem e como você quer aparecer.</span></li>
            <li><strong>Data marcada.</strong><span>Metade no início, pelo Pix, e a outra metade na entrega.</span></li>
            <li><strong>No ar em até 7 dias.</strong><span>Com duas rodadas de ajuste antes de publicar.</span></li>
            <li><strong>É sua.</strong><span>Domínio no seu nome e hospedagem do primeiro ano incluída. Sem mensalidade.</span></li>
          </ol>
          <p className={styles.nivel}>Cada página nasce do zero, com a sua identidade, nunca de um modelo pronto. Para ver o nível do acabamento, veja um projeto que eu criei: <Link href="/propostas/aura">a Aura <Arrow size={14} /></Link></p>
        </section>

        <section className={styles.final} id="cf-proximo" aria-labelledby="cf-final">
          {/* The same woman as the opening, generated by the user on Higgsfield from that photo (17/12/2026): the search ends in a message. */}
          <figure className={styles.finalFoto}><Image src="/images/como-funciona/mensagem-cozinha.webp" alt="A mesma mulher, de dia, sorrindo enquanto manda uma mensagem pelo celular" fill sizes="(min-width: 900px) 34vw, 80vw" /></figure>
          <div className={styles.finalTexto}>
            <h2 id="cf-final">Quer ver como ficaria a sua?</h2>
            <p>Responda <strong>“quero ver”</strong> na nossa conversa do WhatsApp. Eu monto uma prévia com o seu perfil, sem compromisso.</p>
            <p className={styles.outro}>Chegou aqui por outro caminho? <a href={contato} target="_blank" rel="noopener noreferrer">Fale comigo pelo WhatsApp</a></p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}><span>Gabriel Batista Digital</span><span>Páginas para profissionais de saúde e estética. Sem promessa de resultado: o que muda é o caminho até você.</span></footer>
    </ComoFuncionaReveal>
  </div>;
}
