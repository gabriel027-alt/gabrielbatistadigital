/**
 * "Como funciona" (17/12/2026, the user's idea): a page sent in the first WhatsApp contact that shows, one screen at a
 * time, where a patient gets lost on the way to a professional who has only Instagram, and the same way with a page.
 * It replaces the Aura as the first link: the Aura shows the level of the work, this page shows why it matters to her.
 *
 * Honest by rule: no invented case, client, number or promise of result (CFM/CFO). The page speaks of the way to the
 * professional, never of clinical results. Since 17/12/2026 (the user's request) it also shows the December offer, a sum
 * the reader does with her own numbers, the qualifying questions per niche and a finished project of her field.
 *
 * The link takes ?para=<area> (the service she sells) and ?cidade=<city>; both are public facts of the business,
 * never a person's name.
 */
/** A finished project of the field, public on the site, shown as the level of the work (never as her page). */
export type Referencia = { nome: string; href: string; imagem: string; segmento: string };
export type Area = {
  procedimento: string; busca: string; profissional: string; quem: string; quemPlural: string;
  /** What the message from the page asks for ("uma avaliação de drenagem linfática"). */
  pedido: string;
  /** The first qualifying question on her page, and its answers. */
  pergunta: string; opcoes: string[];
  /** The button on her page that opens the questions ("Agendar consulta"). */
  botao: string;
  referencia: Referencia;
};

const aura: Referencia = { nome: "Aura", href: "/propostas/aura", imagem: "/images/projects/aura-film-poster.webp", segmento: "harmonização facial" };
const cerne: Referencia = { nome: "Cerne Implantes", href: "/modelos/implantes", imagem: "/images/projects/brands/cerne-hero.webp", segmento: "odontologia" };
const lume: Referencia = { nome: "Lume Psicologia", href: "/modelos/psicologia", imagem: "/images/projects/brands/lume-hero.webp", segmento: "psicologia" };
const arrimo: Referencia = { nome: "Arrimo Advocacia", href: "/modelos/previdenciario", imagem: "/images/projects/brands/arrimo-hero.webp", segmento: "advocacia" };

export const areas: Record<string, Area> = {
  estetica: { procedimento: "drenagem linfática", busca: "drenagem linfática", profissional: "esteticista", quem: "cliente", quemPlural: "clientes", pedido: "drenagem linfática", botao: "Agendar sessão", pergunta: "O que você procura?", opcoes: ["Pós-operatório", "Inchaço e retenção", "Relaxar e cuidar de mim"], referencia: aura },
  harmonizacao: { procedimento: "harmonização facial", busca: "harmonização facial", profissional: "especialista em harmonização", quem: "paciente", quemPlural: "pacientes", pedido: "uma avaliação de harmonização", botao: "Agendar avaliação", pergunta: "O que mais te incomoda?", opcoes: ["Lábios", "Olheiras", "Contorno do rosto"], referencia: aura },
  fisio: { procedimento: "fisioterapia dermatofuncional", busca: "fisioterapia dermatofuncional", profissional: "fisioterapeuta", quem: "paciente", quemPlural: "pacientes", pedido: "uma avaliação de fisioterapia", botao: "Agendar avaliação", pergunta: "O que você procura?", opcoes: ["Pós-operatório", "Dor ou lesão", "Recuperação após o parto"], referencia: aura },
  nutri: { procedimento: "acompanhamento nutricional", busca: "nutricionista", profissional: "nutricionista", quem: "paciente", quemPlural: "pacientes", pedido: "uma consulta de nutrição", botao: "Agendar consulta", pergunta: "Qual é o seu objetivo?", opcoes: ["Emagrecer com saúde", "Ganhar massa", "Reeducação alimentar"], referencia: aura },
  psicologia: { procedimento: "terapia", busca: "psicóloga", profissional: "psicóloga", quem: "paciente", quemPlural: "pacientes", pedido: "uma primeira sessão", botao: "Agendar primeira sessão", pergunta: "O que te traz à terapia?", opcoes: ["Ansiedade", "Relacionamentos", "Autoconhecimento"], referencia: lume },
  odonto: { procedimento: "clareamento dental", busca: "clareamento dental", profissional: "dentista", quem: "paciente", quemPlural: "pacientes", pedido: "uma avaliação", botao: "Agendar avaliação", pergunta: "O que você procura?", opcoes: ["Clareamento", "Implante", "Alinhadores"], referencia: cerne },
  advocacia: { procedimento: "advogado", busca: "advogado", profissional: "advogado", quem: "cliente", quemPlural: "clientes", pedido: "uma consulta", botao: "Agendar consulta", pergunta: "Qual é o seu caso?", opcoes: ["Trabalhista", "Família", "Aposentadoria"], referencia: arrimo },
};

const geral: Area = { procedimento: "o seu serviço", busca: "estética", profissional: "profissional", quem: "paciente", quemPlural: "pacientes", pedido: "uma avaliação", botao: "Agendar avaliação", pergunta: "O que você procura?", opcoes: ["Uma avaliação", "Um tratamento", "Tirar uma dúvida"], referencia: aura };

/** The launch offer: decided on 11/12/2026 until 22/12; on 20/12/2026 the user kept it for the first clients through January (31/01/2027). */
export const oferta = { preco: 1497, depois: 2497, ate: "31/01", fim: new Date("2027-02-01T03:00:00Z") };

export function areaDe(para?: string): Area {
  return (para && areas[para.toLowerCase()]) || geral;
}

/** Only letters, spaces, hyphens and apostrophes, up to 40 characters: the city goes into the page text. */
export function cidadeDe(cidade?: string): string {
  const limpa = String(cidade || "").replace(/[^\p{L}\s'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return limpa;
}
