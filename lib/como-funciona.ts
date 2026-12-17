/**
 * "Como funciona" (17/12/2026, the user's idea): a page sent in the first WhatsApp contact that shows, one screen at a
 * time, where a patient gets lost on the way to a professional who has only Instagram, and the same way with a page.
 * It replaces the Aura as the first link: the Aura shows the level of the work, this page shows why it matters to her.
 *
 * Honest by rule: no invented case, client, number or promise of result (CFM/CFO). The page speaks of the way to the
 * professional, never of clinical results. Price stays out: the offer is talked about in the conversation.
 *
 * The link takes ?para=<area> (the service she sells) and ?cidade=<city>; both are public facts of the business,
 * never a person's name.
 */
export type Area = { procedimento: string; busca: string; profissional: string; quem: string; quemPlural: string };

export const areas: Record<string, Area> = {
  estetica: { procedimento: "drenagem linfática", busca: "drenagem linfática", profissional: "esteticista", quem: "paciente", quemPlural: "pacientes" },
  harmonizacao: { procedimento: "harmonização facial", busca: "harmonização facial", profissional: "especialista em harmonização", quem: "paciente", quemPlural: "pacientes" },
  fisio: { procedimento: "fisioterapia dermatofuncional", busca: "fisioterapia dermatofuncional", profissional: "fisioterapeuta", quem: "paciente", quemPlural: "pacientes" },
  nutri: { procedimento: "acompanhamento nutricional", busca: "nutricionista", profissional: "nutricionista", quem: "paciente", quemPlural: "pacientes" },
  psicologia: { procedimento: "terapia", busca: "psicóloga", profissional: "psicóloga", quem: "paciente", quemPlural: "pacientes" },
  odonto: { procedimento: "clareamento dental", busca: "clareamento dental", profissional: "dentista", quem: "paciente", quemPlural: "pacientes" },
  advocacia: { procedimento: "consulta", busca: "advogado", profissional: "advogado", quem: "cliente", quemPlural: "clientes" },
};

const geral: Area = { procedimento: "o seu serviço", busca: "estética", profissional: "profissional", quem: "paciente", quemPlural: "pacientes" };

export function areaDe(para?: string): Area {
  return (para && areas[para.toLowerCase()]) || geral;
}

/** Only letters, spaces, hyphens and apostrophes, up to 40 characters: the city goes into the page text. */
export function cidadeDe(cidade?: string): string {
  const limpa = String(cidade || "").replace(/[^\p{L}\s'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return limpa;
}
