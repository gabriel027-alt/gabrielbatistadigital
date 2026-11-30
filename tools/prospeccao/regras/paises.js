/**
 * Tabela de conformidade por país. Só país com regra conferida pode ser liberado.
 * Conferir = alguém leu a lei/guia e registrou fonte e requisitos aqui, por commit.
 * Isto não é parecer jurídico; é o registro do que foi decidido no projeto.
 */
export const PAISES = {
  US: {
    nome: 'Estados Unidos',
    conferido: true,
    lei: 'CAN-SPAM Act (FTC)',
    fonte: 'https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business',
    requisitos: ['endereco_postal', 'linha_recusa', 'assunto_honesto', 'remetente_real'],
    observacao: 'Endereço postal físico válido e forma clara de recusar. Atender pedidos de recusa e nunca mais escrever.',
  },
  CA: { nome: 'Canadá', conferido: false, lei: 'CASL', observacao: 'Exige consentimento prévio em muitos casos. Bloqueado.' },
  BR: { nome: 'Brasil', conferido: false, lei: 'LGPD', observacao: 'Prospecção no Brasil segue por WhatsApp (fase 3). E-mail frio bloqueado até conferir.' },
  PT: { nome: 'Portugal', conferido: false, lei: 'RGPD / Lei 41/2004', observacao: 'União Europeia: regras a conferir. Bloqueado.' },
  ES: { nome: 'Espanha', conferido: false, lei: 'RGPD / LSSI', observacao: 'União Europeia: regras a conferir. Bloqueado.' },
  MX: { nome: 'México', conferido: false, lei: 'LFPDPPP', observacao: 'A conferir. Bloqueado.' },
  GB: { nome: 'Reino Unido', conferido: false, lei: 'UK GDPR / PECR', observacao: 'A conferir. Bloqueado.' },
};

/** @returns {{liberado:boolean, motivo:string, requisitos:string[]}} */
export function situacaoPais(codigo, paisesLiberados = []) {
  const p = PAISES[codigo];
  if (!p) return { liberado: false, motivo: `País ${codigo || '?'} sem regra registrada: bloqueado.`, requisitos: [] };
  if (!p.conferido) return { liberado: false, motivo: `${p.nome}: regra não conferida (${p.lei}). ${p.observacao}`, requisitos: [] };
  if (!paisesLiberados.includes(codigo)) return { liberado: false, motivo: `${p.nome} não está liberado em Configurações.`, requisitos: p.requisitos };
  return { liberado: true, motivo: `${p.nome}: ${p.lei} conferido.`, requisitos: p.requisitos };
}

/** Só países conferidos podem entrar na lista de liberados. */
export function filtrarLiberaveis(codigos) {
  return codigos.filter((c) => PAISES[c]?.conferido);
}

const FUSOS_EUA = {
  'America/New_York': 'CT DE DC FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV',
  'America/Chicago': 'AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI',
  'America/Denver': 'CO ID MT NM UT WY',
  'America/Phoenix': 'AZ',
  'America/Los_Angeles': 'CA NV OR WA',
  'America/Anchorage': 'AK',
  'Pacific/Honolulu': 'HI',
};
const ESTADO_FUSO = Object.fromEntries(
  Object.entries(FUSOS_EUA).flatMap(([fuso, estados]) => estados.split(' ').map((e) => [e, fuso])),
);
const FUSO_PAIS = { BR: 'America/Sao_Paulo', PT: 'Europe/Lisbon', ES: 'Europe/Madrid', MX: 'America/Mexico_City', GB: 'Europe/London', CA: 'America/Toronto' };

export function fusoDoLead(pais, regiao) {
  if (pais === 'US') return ESTADO_FUSO[(regiao || '').toUpperCase()] || 'America/New_York';
  return FUSO_PAIS[pais] || 'UTC';
}

export function idiomaPadrao(pais) {
  return { US: 'en', GB: 'en', CA: 'en', BR: 'pt-BR', PT: 'pt-PT', ES: 'es', MX: 'es' }[pais] || 'en';
}
