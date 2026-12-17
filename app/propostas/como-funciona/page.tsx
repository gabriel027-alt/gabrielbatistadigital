import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import { Arrow } from "@/components/ui/icons";
import { ComoFuncionaReveal } from "@/components/ComoFuncionaReveal";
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

/** The phone frame of every step. */
function Celular({ children, rotulo }: { children: React.ReactNode; rotulo: string }) {
  return <figure className={styles.celular} aria-label={rotulo}><div className={styles.tela}>{children}</div></figure>;
}

/** A search bar with the query typed when the step comes in. */
function Busca({ consulta }: { consulta: string }) {
  return <div className={styles.busca}><span className={styles.lupa} aria-hidden="true" /><span data-digitar={consulta} className={styles.consulta}>{consulta}</span><span className={styles.cursor} aria-hidden="true" /></div>;
}

export default async function ComoFunciona({ searchParams }: Props) {
  const q = await searchParams;
  const a = areaDe(q.para), cidade = cidadeDe(q.cidade);
  const consulta = cidade ? `${a.busca} em ${cidade}` : `${a.busca} perto de mim`;
  const ondeBusca = cidade ? `em ${cidade}` : "na sua cidade";
 const contato = buildWhatsAppUrl("Olá, Gabriel! Vi a página de como funciona e quero ver como ficaria a minha.");

  return <div className={`${styles.page} ${display.variable}`}>
    <ComoFuncionaReveal>
      <a className={styles.skip} href="#cf-conteudo">Pular para o conteúdo</a>
      <header className={styles.header}>
        <Link className={styles.logo} href="/">Gabriel<span aria-hidden="true">•</span>Batista</Link>
        <a className={styles.headerLink} href="#cf-proximo">O próximo passo <span aria-hidden="true">↓</span></a>
      </header>

      <main id="cf-conteudo">
        <section className={styles.hero} aria-labelledby="cf-titulo">
          <p className={styles.eyebrow}>O caminho até você</p>
          <h1 id="cf-titulo">Onde seus {a.quemPlural} se perdem antes de chegar até você.</h1>
          <p className={styles.sub}>O caminho de quem procura {a.procedimento} {ondeBusca}, tela por tela: o que acontece hoje, quando tudo está só no Instagram, e o que muda com uma página sua.</p>
          <a className={styles.descer} href="#cf-passo-1">Ver o caminho <span aria-hidden="true">↓</span></a>
        </section>

        <ol className={styles.passos}>
          <li className={styles.passo} id="cf-passo-1" data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>1 de 6 · Hoje</p>
              <h2>Tudo começa numa busca.</h2>
              <p>Muita gente que procura {a.procedimento} pela primeira vez não começa pelo Instagram. Abre o Google e digita o que quer e onde: “{consulta}”.</p>
            </div>
            <Celular rotulo="Celular com a busca sendo digitada no Google">
              <Busca consulta={consulta} />
              <div className={`${styles.sugestoes} ${styles.item}`} style={{ "--i": 6 } as React.CSSProperties}>
                <span>{a.busca} preço</span><span>{a.busca} {cidade ? `em ${cidade}` : "perto de mim"} avaliações</span><span>melhor {a.profissional === "profissional" ? "clínica" : a.profissional} {ondeBusca}</span>
              </div>
            </Celular>
          </li>

          <li className={styles.passo} data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>2 de 6 · <span className={styles.perda}>Perda</span></p>
              <h2>Quem tem página aparece. Quem não tem, fica de fora.</h2>
              <p>Os resultados mostram quem tem um site com o serviço e a cidade. O perfil do Instagram raramente aparece nessa busca. A pessoa escolhe entre os que viu, e você nem fica sabendo que ela procurou.</p>
            </div>
            <Celular rotulo="Resultados da busca com outros profissionais e um espaço vazio onde você deveria estar">
              <Busca consulta={consulta} />
              <div className={styles.resultado + " " + styles.item} style={{ "--i": 1 } as React.CSSProperties}><small>Página própria</small><strong>Concorrente com site</strong><span>{a.procedimento} · endereço · agendamento</span></div>
              <div className={styles.resultado + " " + styles.item} style={{ "--i": 2 } as React.CSSProperties}><small>Página própria</small><strong>Outro concorrente</strong><span>Serviços, fotos e como chegar</span></div>
              <div className={styles.mapa + " " + styles.item} style={{ "--i": 3 } as React.CSSProperties}><span className={styles.pino} aria-hidden="true" /><span className={styles.pino} aria-hidden="true" /><span className={styles.pino} aria-hidden="true" /></div>
              <div className={styles.vazio + " " + styles.item} style={{ "--i": 4 } as React.CSSProperties}>Você não aparece aqui</div>
            </Celular>
          </li>

          <li className={styles.passo} data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>3 de 6 · <span className={styles.perda}>Perda</span></p>
              <h2>Quando a pessoa acha o perfil, ainda falta tudo.</h2>
              <p>Quanto custa, onde fica, como funciona, se atende no sábado: no perfil, a resposta está espalhada entre posts e destaques. Para saber, ela precisa perguntar. Muita gente não pergunta, só fecha.</p>
            </div>
            <Celular rotulo="Perfil do Instagram com as dúvidas que a pessoa não consegue resolver">
              <div className={styles.perfil + " " + styles.item} style={{ "--i": 0 } as React.CSSProperties}><span className={styles.avatar} aria-hidden="true" /><div><strong>seu perfil</strong><span>{a.procedimento}</span><span className={styles.linkBio}>link da bio</span></div></div>
              <div className={styles.grade + " " + styles.item} style={{ "--i": 1 } as React.CSSProperties}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</div>
              <div className={styles.duvidas}>
                {["Quanto custa?", "Onde fica?", "Atende sábado?", "Como funciona?"].map((d, i) => <span key={d} className={styles.item} style={{ "--i": 2 + i } as React.CSSProperties}>{d}</span>)}
              </div>
            </Celular>
          </li>

          <li className={styles.passo} data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>4 de 6 · <span className={styles.perda}>Perda</span></p>
              <h2>O anúncio leva a uma conversa em branco.</h2>
              <p>Se você impulsiona posts ou anuncia, quem clica cai direto num WhatsApp vazio, sem ter visto preço, endereço ou como funciona. Parte desiste antes do “oi”, e o clique já foi pago.</p>
            </div>
            <Celular rotulo="Anúncio que leva a uma conversa vazia no WhatsApp">
              <div className={styles.anuncio + " " + styles.item} style={{ "--i": 0 } as React.CSSProperties}><small>Patrocinado</small><div className={styles.foto} aria-hidden="true" /><span className={styles.botaoAnuncio}>Enviar mensagem</span></div>
              <div className={styles.seta + " " + styles.item} style={{ "--i": 2 } as React.CSSProperties} aria-hidden="true">↓</div>
              <div className={styles.conversa + " " + styles.item} style={{ "--i": 3 } as React.CSSProperties}><span className={styles.digitando}>Olá! Gostaria de mais informações.</span><small>Mensagem pronta, ainda não enviada</small></div>
            </Celular>
          </li>

          <li className={styles.passo} data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>5 de 6 · <span className={styles.perda}>Risco</span></p>
              <h2>Tudo depende de uma conta só.</h2>
              <p>Se o perfil for invadido, suspenso ou o alcance cair, os {a.quemPlural} novos param de chegar no mesmo dia. Uma página com o seu nome e o seu endereço é sua, e continua no ar.</p>
            </div>
            <Celular rotulo="Perfil fora do ar">
              <div className={styles.foraDoAr + " " + styles.item} style={{ "--i": 0 } as React.CSSProperties}><span className={styles.avatar} aria-hidden="true" /><strong>Não foi possível carregar este perfil</strong><span>Tente novamente mais tarde</span></div>
            </Celular>
          </li>

          <li className={`${styles.passo} ${styles.virada}`} data-passo>
            <div className={styles.texto}>
              <p className={styles.numero}>6 de 6 · Com uma página sua</p>
              <h2>A pessoa encontra, entende e chama já sabendo o que quer.</h2>
              <p>Uma página com o seu nome, os seus serviços e a sua cidade dá ao Google onde te mostrar. Quem chega vê o que você faz, como funciona e onde fica, e o botão do WhatsApp vem depois disso, não no lugar disso.</p>
              <p className={styles.nota}>Aparecer no Google depende também de tempo e de outros fatores. A página é a base que hoje falta.</p>
            </div>
            <Celular rotulo="A sua página aberta no celular">
              <div className={styles.site}>
                <div className={styles.siteTopo + " " + styles.item} style={{ "--i": 0 } as React.CSSProperties}><strong>Seu nome</strong><span>{a.procedimento}{cidade ? ` · ${cidade}` : ""}</span></div>
                <div className={styles.siteFoto + " " + styles.item} style={{ "--i": 1 } as React.CSSProperties} aria-hidden="true">Fotos do seu espaço e do seu trabalho</div>
                <ul className={styles.siteLista + " " + styles.item} style={{ "--i": 2 } as React.CSSProperties}><li>Como funciona</li><li>Para quem é indicado</li><li>Endereço e horários</li></ul>
                <span className={styles.siteBotao + " " + styles.item} style={{ "--i": 3 } as React.CSSProperties}>Agendar pelo WhatsApp</span>
              </div>
            </Celular>
          </li>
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
          <h2 id="cf-final">Quer ver como ficaria a sua?</h2>
          <p>Responda <strong>“quero ver”</strong> na nossa conversa do WhatsApp. Eu monto uma prévia com o seu perfil, sem compromisso.</p>
          <p className={styles.outro}>Chegou aqui por outro caminho? <a href={contato} target="_blank" rel="noopener noreferrer">Fale comigo pelo WhatsApp</a></p>
        </section>
      </main>

      <footer className={styles.footer}><span>Gabriel Batista Digital</span><span>Páginas para profissionais de saúde e estética. Sem promessa de resultado: o que muda é o caminho até você.</span></footer>
    </ComoFuncionaReveal>
  </div>;
}
