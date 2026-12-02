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
  BR: {
    nome: 'Brasil', conferido: false, lei: 'LGPD', observacao: 'E-mail frio no Brasil bloqueado até conferir. Prospecção no Brasil segue por WhatsApp.',
    whatsapp: {
      conferido: true,
      lei: 'LGPD (Lei 13.709/2018), legítimo interesse',
      fonte: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
      requisitos: ['numero_publico_comercial', 'fonte_registrada', 'identificacao', 'linha_recusa'],
      observacao: 'Só número comercial público, com o lugar onde foi achado guardado; mensagem identificada (nome) e com recusa; quem recusa nunca mais recebe. Envio manual pelo chip de prospecção.',
    },
  },
  PT: { nome: 'Portugal', conferido: false, lei: 'RGPD / Lei 41/2004', observacao: 'União Europeia: regras a conferir. Bloqueado (e-mail e WhatsApp).' },
  ES: { nome: 'Espanha', conferido: false, lei: 'RGPD / LSSI', observacao: 'União Europeia: regras a conferir. Bloqueado (e-mail e WhatsApp).' },
  MX: { nome: 'México', conferido: false, lei: 'LFPDPPP', observacao: 'A conferir. Bloqueado.' },
  GB: { nome: 'Reino Unido', conferido: false, lei: 'UK GDPR / PECR', observacao: 'A conferir. Bloqueado.' },
};

/** Regra de um país para um canal ("email" usa a regra do próprio país; "whatsapp" a do bloco whatsapp). */
export function regraDoCanal(codigo, canal = 'email') {
  const p = PAISES[codigo];
  if (!p) return null;
  if (canal === 'email') return p;
  return { nome: p.nome, conferido: false, lei: p.lei, requisitos: [], observacao: `${canal} em ${p.nome}: regras a conferir. Bloqueado.`, ...(p[canal] || {}) };
}

/** @returns {{liberado:boolean, motivo:string, requisitos:string[]}} */
export function situacaoPais(codigo, paisesLiberados = [], canal = 'email') {
  const p = regraDoCanal(codigo, canal);
  const nomeCanal = canal === 'email' ? '' : ` (${canal === 'whatsapp' ? 'WhatsApp' : canal})`;
  if (!p) return { liberado: false, motivo: `País ${codigo || '?'} sem regra registrada: bloqueado.`, requisitos: [] };
  if (!p.conferido) return { liberado: false, motivo: `${p.nome}${nomeCanal}: regra não conferida (${p.lei}). ${p.observacao}`, requisitos: [] };
  if (!paisesLiberados.includes(codigo)) return { liberado: false, motivo: `${p.nome}${nomeCanal} não está liberado em Configurações.`, requisitos: p.requisitos };
  return { liberado: true, motivo: `${p.nome}${nomeCanal}: ${p.lei} conferido.`, requisitos: p.requisitos };
}

/** Só países conferidos (para aquele canal) podem entrar na lista de liberados. */
export function filtrarLiberaveis(codigos, canal = 'email') {
  return codigos.filter((c) => regraDoCanal(c, canal)?.conferido);
}

/** Lista de países liberados de um canal, na configuração. */
export function liberadosDoCanal(config, canal = 'email') {
  return canal === 'whatsapp' ? (config.regras.paisesLiberadosWhatsapp || []) : config.regras.paisesLiberados;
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
