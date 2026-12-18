import Image from "next/image";
import type { ReactNode } from "react";
import styles from "@/app/propostas/como-funciona/como-funciona.module.css";
import { Digitar } from "./Cena";
import type { Area } from "@/lib/como-funciona";

/**
 * The screens of the how-it-works scenes. They keep the layout and colours of Google, Instagram and WhatsApp so the
 * professional recognises them, never a logo. Competitors are generic ("Studio concorrente"), never a real business.
 */
export type Contexto = { a: Area; cidade: string; consulta: string; ondeBusca: string };

const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Teclado() {
  const linhas = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  return <div className={styles.teclado} aria-hidden="true">
    {linhas.map(l => <div key={l}>{Array.from(l).map(c => <span key={c}>{c}</span>)}</div>)}
    <div><span className={styles.teclaLarga}>123</span><span className={styles.espaco}>espaço</span><span className={styles.teclaAzul}>ir</span></div>
  </div>;
}

export function BarraBusca({ children, ativa = false }: { children?: ReactNode; ativa?: boolean }) {
  return <div className={`${styles.busca} ${ativa ? styles.buscaAtiva : ""}`}><span className={styles.lupa} aria-hidden="true" /><span className={styles.consulta}>{children}</span></div>;
}

/** The search page, empty or being typed. */
export function GoogleInicio({ c, digitando = false, teclado = false }: { c: Contexto; digitando?: boolean; teclado?: boolean }) {
  return <>
    <div className={styles.googleTopo}><span className={styles.marca} aria-hidden="true"><i /><i /><i /><i /></span></div>
    <BarraBusca ativa={teclado}>{digitando ? <Digitar texto={c.consulta} /> : <span className={styles.placeholder}>Pesquisar</span>}</BarraBusca>
    {digitando && <div className={styles.sugestoes}>
      <span>{c.consulta}</span><span>{c.a.busca} preço</span><span>melhor {c.a.profissional === "profissional" ? "clínica" : c.a.profissional} {c.ondeBusca}</span>
    </div>}
    {teclado && <Teclado />}
  </>;
}

function Lugar({ nome, c, destaque = false }: { nome: string; c: Contexto; destaque?: boolean }) {
  return <div className={`${styles.lugar} ${destaque ? styles.lugarVoce : ""}`}>
    <div><strong>{nome}</strong><span><b className={styles.estrelas}>★★★★★</b> · {c.a.profissional === "profissional" ? "Estética" : maiuscula(c.a.procedimento)}</span><span><b className={styles.aberto}>Aberto</b> · Fecha às 19:00</span></div>
    <div className={styles.acoes}><span>Site</span><span>Rotas</span></div>
  </div>;
}

function Organico({ dominio, titulo, texto, destaque = false }: { dominio: string; titulo: string; texto: string; destaque?: boolean }) {
  return <div className={`${styles.organico} ${destaque ? styles.organicoVoce : ""}`}><small><span className={styles.favicon} aria-hidden="true" />{dominio}</small><strong>{titulo}</strong><span>{texto}</span></div>;
}

/** The results, scrolled 0, 1 or 2 steps; comVoce puts her own page among them. */
export function GoogleResultados({ c, rolagem = 0, comVoce = false }: { c: Contexto; rolagem?: 0 | 1 | 2; comVoce?: boolean }) {
  const titulo = `${maiuscula(c.a.procedimento)} ${c.ondeBusca}`;
  return <>
    <BarraBusca>{c.consulta}</BarraBusca>
    <div className={styles.abas}><span className={styles.abaAtiva}>Tudo</span><span>Maps</span><span>Imagens</span><span>Vídeos</span><span>Notícias</span></div>
    <div className={styles.janela}><div className={styles.rolagem} style={{ transform: `translateY(${[0, -150, -300][rolagem]}px)` }}>
      <div className={styles.mapa}><span className={styles.pino} aria-hidden="true" /><span className={styles.pino} aria-hidden="true" /><span className={styles.pino} aria-hidden="true" /></div>
      <Lugar nome="Studio concorrente" c={c} />
      {comVoce ? <Lugar nome="Seu nome" c={c} destaque /> : <Lugar nome="Espaço concorrente" c={c} />}
      <Lugar nome="Clínica concorrente" c={c} />
      {comVoce
        ? <Organico destaque dominio="seunome.com.br" titulo={`${titulo} | Seu nome`} texto="Como funciona, para quem é indicado, endereço e horários. Agende pelo WhatsApp." />
        : <div className={styles.vazio}>Você não aparece aqui</div>}
      <Organico dominio="concorrente.com.br" titulo={`${titulo} | Agende sua avaliação`} texto="Conheça o espaço, veja como funciona e fale com a gente pelo WhatsApp." />
      <Organico dominio="outraclinica.com.br" titulo={`${maiuscula(c.a.busca)}: preços e como funciona`} texto="Tire suas dúvidas antes de agendar. Atendemos de segunda a sábado." />
    </div></div>
  </>;
}

/** A competitor's page, opened from the results. */
export function SiteConcorrente({ c }: { c: Contexto }) {
  return <div className={styles.siteOutro}>
    <div className={styles.navegador}>concorrente.com.br</div>
    <strong>Studio concorrente</strong>
    <span>{maiuscula(c.a.procedimento)} {c.ondeBusca}</span>
    <div className={styles.blocoFoto} aria-hidden="true" />
    <ul><li>Como funciona a sessão</li><li>Valores e pacotes</li><li>Como chegar</li></ul>
    <span className={styles.botaoOutro}>Agendar avaliação</span>
  </div>;
}

/** Instagram search with the professional among other accounts. */
export function IgBusca({ c, digitando = true }: { c: Contexto; digitando?: boolean }) {
  const termo = `${c.a.busca} ${c.cidade || ""}`.trim().toLowerCase();
  return <>
    <div className={styles.igBuscaCampo}><span className={styles.lupa} aria-hidden="true" />{digitando ? <Digitar texto={termo} /> : termo}</div>
    {!digitando && <div className={styles.igContas}>
      {[["studio.concorrente", "Studio concorrente"], ["seu.perfil", "Seu nome"], ["espaco.concorrente", "Espaço concorrente"]].map(([u, n]) => <div key={u}><span className={styles.miniAvatar} aria-hidden="true" /><div><strong>{u}</strong><small>{n}</small></div></div>)}
    </div>}
  </>;
}

/** The professional's Instagram profile; duvidas adds the questions it leaves open. */
export function IgPerfil({ c, duvidas = false }: { c: Contexto; duvidas?: boolean }) {
  return <>
    <div className={styles.igTopo}><strong>seu.perfil</strong><span aria-hidden="true">☰</span></div>
    <div className={styles.igCabeca}><span className={styles.avatar} aria-hidden="true" /><div className={styles.igNumeros}><span><b>248</b>publicações</span><span><b>3.210</b>seguidores</span><span><b>512</b>seguindo</span></div></div>
    <div className={styles.igBio}><strong>Seu nome</strong><span className={styles.igCategoria}>{c.a.profissional === "profissional" ? "Estética" : c.a.profissional}</span><span>✨ {c.a.procedimento}</span><span>📍 {c.cidade || "Sua cidade"} · agende pelo link</span><span className={styles.linkBio}>wa.me/55…</span></div>
    <div className={styles.igBotoes}><span className={styles.seguir}>Seguir</span><span>Mensagem</span></div>
    <div className={styles.destaques}>{["Resultados", "Depoimentos", "Cuidados", "Sobre"].map(d => <span key={d}><i aria-hidden="true" />{d}</span>)}</div>
    <div className={styles.grade}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</div>
    {duvidas && <div className={styles.duvidas}>{["Quanto custa?", "Onde fica?", "Atende sábado?", "Como funciona?"].map(d => <span key={d}>{d}</span>)}</div>}
  </>;
}

/** The phone's home screen: the app was closed. */
export function TelaInicial({ aviso }: { aviso: string }) {
  return <div className={styles.inicial}>
    <span className={styles.relogio}>21:14</span>
    <div className={styles.icones} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
    <span className={styles.avisoInicial}>{aviso}</span>
  </div>;
}

/** A feed with the professional's sponsored post. */
export function Feed() {
  return <div className={styles.anuncio}>
    <div className={styles.postTopo}><span className={styles.miniAvatar} aria-hidden="true" /><div><strong>seu.perfil</strong><small>Patrocinado</small></div></div>
    <div className={styles.foto} aria-hidden="true" />
    <span className={styles.botaoAnuncio}>Enviar mensagem do WhatsApp <span aria-hidden="true">›</span></span>
    <div className={styles.postAcoes} aria-hidden="true">♡ 💬 ➤</div>
    <div className={styles.postLegenda}><strong>seu.perfil</strong> Agenda aberta para dezembro ✨</div>
  </div>;
}

export type Mensagem = { de: "eu" | "ela"; texto: string; hora: string };

/** A WhatsApp chat: the messages, and what is waiting in the field. */
export function Zap({ nome, status, mensagens = [], campo, digitandoCampo = false, vazio }: { nome: string; status: string; mensagens?: Mensagem[]; campo?: string; digitandoCampo?: boolean; vazio?: string }) {
  return <div className={styles.zap}>
    <div className={styles.zapTopo}><span aria-hidden="true">‹</span><span className={styles.miniAvatar} aria-hidden="true" /><div><strong>{nome}</strong><small>{status}</small></div></div>
    <div className={styles.zapFundo}>
      {vazio && <small className={styles.zapAviso}>{vazio}</small>}
      {mensagens.map((m, i) => <p key={i} className={m.de === "eu" ? styles.balaoEu : styles.balaoEla}>{m.texto}<small>{m.hora}{m.de === "eu" ? " ✓✓" : ""}</small></p>)}
    </div>
    <div className={styles.zapCampo}><span>{campo ? (digitandoCampo ? <Digitar texto={campo} ritmo={35} /> : campo) : <em>Mensagem</em>}</span><i aria-hidden="true">{campo ? "➤" : "🎤"}</i></div>
  </div>;
}

/** The professional's own page, opened from the results, scrolled 0, 1 or 2 steps. */
export function SuaPagina({ c, rolagem = 0 }: { c: Contexto; rolagem?: 0 | 1 | 2 }) {
  return <div className={styles.site}>
    <div className={styles.navegador}>seunome.com.br</div>
    <div className={styles.janela}><div className={styles.rolagem} style={{ transform: `translateY(${[0, -150, -210][rolagem]}px)` }}>
      <div className={styles.siteTopo}><strong>Seu nome</strong><span>{maiuscula(c.a.procedimento)}{c.cidade ? ` · ${c.cidade}` : ""}</span></div>
      <div className={styles.siteFoto}><Image src="/images/como-funciona/espaco.webp" alt="" fill sizes="270px" /></div>
      <div className={styles.siteBloco}><b>Como funciona</b><span>Uma avaliação antes da primeira sessão, para entender o que você procura.</span></div>
      <div className={styles.siteBloco}><b>Para quem é indicado</b><span>O que pode e o que não pode ser feito, explicado antes de agendar.</span></div>
      <div className={styles.siteBloco}><b>Endereço e horários</b><span>{c.cidade || "Sua cidade"} · segunda a sábado</span></div>
      <span className={styles.siteBotao}>Agendar avaliação</span>
    </div></div>
  </div>;
}

/** The professional's locked phone with the notification of a message that came from the page. */
export function Notificacao({ texto }: { texto: string }) {
  return <div className={styles.bloqueio}>
    <span className={styles.relogioGrande}>10:42</span>
    <span className={styles.data}>sexta-feira</span>
    <div className={styles.notificacao}><small>WhatsApp · agora</small><strong>Novo contato</strong><span>{texto}</span></div>
  </div>;
}

/** The two qualifying questions on her page, before the WhatsApp opens: passo 0 or 1, escolha marks a tapped answer. */
export function Quiz({ c, passo, escolha }: { c: Contexto; passo: 0 | 1; escolha?: number }) {
  const pergunta = passo === 0 ? c.a.pergunta : "Quando você quer começar?";
  const opcoes = passo === 0 ? c.a.opcoes : ["Esta semana", "Este mês", "Só pesquisando"];
  return <div className={styles.site}>
    <div className={styles.navegador}>seunome.com.br</div>
    <div className={styles.quiz}>
      <small>Agendar avaliação · {passo + 1} de 2</small>
      <span className={styles.quizBarra}><i style={{ width: passo === 0 ? "50%" : "100%" }} /></span>
      <strong>{pergunta}</strong>
      {opcoes.map((o, n) => <span key={o} className={styles.quizOpcao} data-escolhida={escolha === n ? "" : undefined}>{o}</span>)}
      <p>Leva 10 segundos. A sua resposta já vai na mensagem.</p>
    </div>
  </div>;
}