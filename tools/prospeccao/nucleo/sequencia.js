// Sequência de toques depois do primeiro WhatsApp (dia 0):
//   dia 2: um projeto pronto do portfólio (o mais parecido com a área); depois, um áudio de 30 segundos gravado
//   pelo Gabriel; dia 4: ligação para marcar 10 minutos com a doutora; dia 7: o lembrete único (já existente).
//   No máximo um toque por dia. Qualquer resposta da doutora para a sequência.
// Quando só a recepção respondeu ("vou repassar") e a doutora não voltou, a ligação continua devida:
//   15/12/2026, nas 33 abordagens até então nenhuma conversa chegou à doutora; tudo parou em "vou repassar".
// Nada é enviado nem ligado sozinho: a ferramenta só lembra e deixa o texto pronto, ajustado a cada lead.
// 14/12/2026: o Gabriel preferiu mandar um projeto dele, no padrão do design system, à prévia gerada.
import { areaDoNicho } from '../previa/modelo-clinica.js';
import { registrarResultado } from '../regras/operacoes.js';

const DIA = 24 * 60 * 60 * 1000;
const H = 60 * 60 * 1000;
/** Um toque por dia: o próximo só aparece 18 horas depois do último toque ou tentativa de ligação. */
const INTERVALO = 18 * H;
/** Dias depois da resposta da recepção para ligar, se a doutora não voltar. */
const DIAS_RECEPCAO = 2;
/** Tentativas de ligação sem ninguém atender antes de encerrar o toque. */
const TENTATIVAS = 2;
/** Depois de 14 dias sem resposta, a sequência acaba (o lembrete único do dia 7 já passou). */
const ATE = 14;
/** Fuso do Gabriel: os dias da sequência contam pelo calendário de Brasília, não por 24 horas. */
const FUSO = 3 * H;

/** Dias de calendário (Brasília) entre uma data ISO e agora. */
function diasEntre(iso, agora) {
  return Math.floor((agora - FUSO) / DIA) - Math.floor((Date.parse(iso) - FUSO) / DIA);
}

/**
 * O projeto público do portfólio mais parecido com a área do lead. Só os de lib/public-brand-sites.json estão no ar
 * (os demais modelos voltam para a home em produção): Aura (estética) e Cerne (implantes). Cirurgia usa a Aura.
 */
export const EXEMPLOS = {
  estetica: { url: 'https://www.gabrielbatistadigital.com.br/propostas/aura', area: 'clínica de estética' },
  odonto: { url: 'https://www.gabrielbatistadigital.com.br/modelos/implantes', area: 'clínica odontológica' },
  cirurgia: { url: 'https://www.gabrielbatistadigital.com.br/propostas/aura', area: 'clínica de estética' },
};

export const TOQUES = [
  {
    // O tipo continua 'previa' para valer o que já foi marcado como feito.
    tipo: 'previa', dia: 2, titulo: 'Mandar um projeto de exemplo',
    // 14/12/2026, regra do Gabriel: o exemplo mostra o nível, não é um molde. Cada clínica recebe um design novo,
    // criado do zero; nunca dizer que a página dela "segue esse padrão" nem chamar o modelo de cliente.
    texto: 'Para você ter uma ideia do nível, separei um projeto que eu criei para {area}: {exemplo} A sua não seria uma cópia: eu crio a página do zero, com a identidade, o nome e os procedimentos da sua clínica. O que achou?',
    textoRecepcao: 'Para facilitar, separei um projeto que eu criei para {area}: {exemplo} É para mostrar o nível do trabalho: a da {nome} seria criada do zero, com a identidade e os procedimentos dela. Consegue mostrar para ela?',
  },
  {
    // 15/12/2026: áudio de verdade, na voz do Gabriel (nunca voz clonada nem gerada).
    tipo: 'audio', dia: 2, titulo: 'Gravar um áudio de 30 segundos',
    texto: 'Oi, {nome}, tudo bem? Aqui é o Gabriel, que te mandou o projeto de página essa semana. Gravei rapidinho porque por mensagem fica corrido. Notei que {dor} Eu resolvo isso com uma página com o seu nome, criada do zero. Se fizer sentido, me responde aqui que eu te explico em 10 minutos, na hora que for melhor para você. Obrigado!',
    textoRecepcao: 'Oi{secretaria}, tudo bem? Aqui é o Gabriel, que mandou o recado para a {nome}. Gravei rapidinho para ficar mais fácil de mostrar para ela. Notei que {dor} Eu crio uma página com o nome dela, do zero, para resolver isso. Consegue me encaixar 10 minutos com ela esta semana, por ligação ou vídeo? Obrigado!',
  },
  {
    tipo: 'ligacao', dia: 4, titulo: 'Ligar para marcar 10 minutos com a doutora',
    texto: 'Oi, tudo bem? Aqui é o Gabriel. Falo com a recepção da {nome}?{secretariaPergunta} Eu mandei uma mensagem no WhatsApp de vocês esta semana, sobre a página da {nome} no Google. Notei que {dor} Queria mostrar isso pessoalmente para ela, leva 10 minutos. Qual o melhor dia para eu falar com ela esta semana, por ligação ou chamada de vídeo?',
  },
];

/**
 * O roteiro completo da ligação, com cada caminho. Objetivo único: sair com um horário marcado com a doutora.
 * Nada de preço, prazo ou promessa de resultado por telefone.
 */
export const ROTEIRO_LIGACAO = [
  { quando: 'Ela está atendendo / não pode agora', fala: 'Sem problema, por isso que eu queria marcar. Ela tem um intervalo amanhã ou na quinta? Pode ser 10 minutinhos no fim do dia.' },
  { quando: 'Qual é o assunto?', fala: 'Eu faço páginas para clínicas. Notei que {dor} Queria mostrar a ela como resolver. São 10 minutos, sem compromisso.' },
  { quando: 'Manda por WhatsApp que eu repasso', fala: 'Claro, já está lá. O que eu queria mesmo é que ela visse explicado, porque por mensagem fica corrido. Se não der para marcar agora, consegue me passar o melhor horário para eu ligar direto para ela?' },
  { quando: 'Ela não tem interesse / já tem agência', fala: 'Entendi, obrigado. Ela chegou a ver o projeto que eu mandei? Consegue mostrar só aquele link para ela? Se ela não gostar, eu não ligo mais.' },
  { quando: 'Ela não atende esse tipo de ligação', fala: 'Tudo bem, obrigado pela atenção! Bom trabalho. (Encerre com educação; não insista.)' },
  { quando: 'Marcou o horário', fala: 'Perfeito, então [dia] às [hora]. Fica no seu nome que eu ligo? Ou prefere que eu mande o link de uma chamada de vídeo? Obrigado{secretaria}!' },
  { quando: 'Quem atende é a própria doutora', fala: 'Oi, {nome}, tudo bem? Aqui é o Gabriel, eu te mandei uma mensagem no WhatsApp esta semana, com um projeto de página. Você tem 1 minutinho agora? (Se tiver:) Notei que {dor} Hoje os pacientes novos chegam mais pelo anúncio, por indicação ou pesquisando no Google? (Se estiver ocupada:) Qual o melhor horário para eu te ligar com calma, 10 minutos?' },
  { quando: 'Perguntou o preço', fala: 'Depende do que ela precisa, por isso queria conversar com ela. Mas fica bem abaixo de uma agência.' },
  { quando: 'Ninguém atendeu', fala: 'Não deixe recado na caixa postal. Mande no WhatsApp: "Oi{secretaria}, tudo bem? Aqui é o Gabriel. Tentei ligar agora há pouco para marcar 10 minutos com a {nome}. Qual o melhor horário para eu ligar?" Tente de novo só uma vez, no dia seguinte, em outro horário.' },
];

export const RESULTADOS_LIGACAO = {
  marcou: 'Marcou um horário com a doutora',
  repassa: 'Vai repassar / pediu para mandar no WhatsApp',
  'sem-interesse': 'Disse que não tem interesse',
  'nao-atendeu': 'Ninguém atendeu',
};

/** Lead que está na sequência: WhatsApp enviado e sem resposta registrada. */
export function naSequencia(lead) {
  return lead.canal === 'whatsapp' && lead.estado === 'enviado' && !lead.resultado && Boolean(lead.enviadoEm);
}

/** Só a recepção respondeu ("vou repassar") e a doutora não voltou: a ligação continua devida. */
export function paradoNaRecepcao(lead) {
  return lead.canal === 'whatsapp' && lead.estado === 'respondeu' && lead.resultado?.tipo === 'outra' && Boolean(lead.secretaria) && Boolean(lead.enviadoEm);
}

/** "Dra. Clara Aguiar" e afins: como chamar a doutora nos textos. */
function nomeDe(lead) {
  return lead.contatoNome || lead.empresa || 'doutora';
}

/**
 * A dor em uma frase, terminada em ponto, sem "você" nem "ela" (serve para a doutora e para a recepção).
 * Sem a anotada no lead, a mais comum: não aparece no Google.
 */
export function dorDe(lead) {
  let d = (lead.roteiro?.dor || '').trim();
  // Entra depois de "Notei que": "O anúncio leva…" vira "o anúncio leva…" (siglas e nomes ficam).
  if (/^\p{Lu}(\p{Ll}*)(\s|,|$)/u.test(d) && !/^(Google|Instagram|WhatsApp|Canva|Linktree)\b/.test(d)) d = d[0].toLowerCase() + d.slice(1);
  if (d) return /[.!?]$/.test(d) ? d : `${d}.`;
  const onde = lead.cidade ? ` em ${lead.cidade}` : '';
  return `quem pesquisa ${lead.nicho || 'o procedimento'}${onde} no Google não encontra uma página própria, só o Instagram.`;
}

/** Preenche um texto com os dados do lead. */
export function preencher(s, lead) {
  if (!s) return s;
  const ex = EXEMPLOS[areaDoNicho(lead.nicho)] || EXEMPLOS.estetica;
  const sec = (lead.roteiro?.secretariaNome || '').trim();
  const f = s.replaceAll('{nome}', nomeDe(lead)).replaceAll('{exemplo}', ex.url).replaceAll('{area}', ex.area)
    .replaceAll('{dor}', dorDe(lead)).replaceAll('{secretariaPergunta}', sec ? ` É a ${sec}?` : ' Com quem eu falo?')
    .replaceAll('{secretaria}', sec ? `, ${sec}` : '');
  return /^Dr\.? /.test(nomeDe(lead)) ? masculino(f) : f;
}

/** Textos escritos para "a doutora": com "Dr. Sebastião", viram "do Dr.", "ele", "o doutor" (16/12/2026). */
export function masculino(s) {
  return s.replace(/\b(d|n)a Dr\. /g, '$1o Dr. ').replace(/\ba Dr\. /g, 'o Dr. ')
    .replace(/\bdela\b/g, 'dele').replace(/\bDela\b/g, 'Dele').replace(/\bnela\b/g, 'nele').replace(/\bela\b/g, 'ele').replace(/\bEla\b/g, 'Ele')
    .replace(/\b(d|n)a doutora\b/g, '$1o doutor').replace(/\ba doutora\b/g, 'o doutor').replace(/\bA doutora\b/g, 'O doutor').replace(/\bdoutora\b/g, 'doutor')
    .replace(/\bocupada\b/g, 'ocupado');
}

/** O texto de um toque para este lead: o escrito à mão no lead, se houver; senão, o modelo preenchido. */
export function textoDoToque(lead, tipo) {
  const t = TOQUES.find((x) => x.tipo === tipo);
  if (!t) return '';
  const proprio = (lead.roteiro?.[tipo] || '').trim();
  if (proprio) return proprio;
  return preencher(lead.secretaria && t.textoRecepcao ? t.textoRecepcao : t.texto, lead);
}

/** Momento do último toque ou tentativa de ligação, em ms (0 se nenhum). */
function ultimoContato(lead) {
  const datas = [...(lead.toques || []), ...(lead.ligacoes || [])].map((t) => Date.parse(t.data)).filter(Number.isFinite);
  return datas.length ? Math.max(...datas) : 0;
}

/** O toque que está devido agora (o mais antigo ainda não feito), ou null. */
export function toqueDevido(lead, agora = Date.now()) {
  const recepcao = paradoNaRecepcao(lead);
  if (!naSequencia(lead) && !recepcao) return null;
  if (agora - ultimoContato(lead) < INTERVALO) return null;
  const feitos = new Set((lead.toques || []).map((t) => t.tipo));
  const ligacao = TOQUES.find((x) => x.tipo === 'ligacao');
  let t; let dias;
  if (recepcao) {
    // A recepção já recebeu as mensagens: o próximo passo é a ligação, não mais texto.
    dias = diasEntre(lead.resultado.data || lead.enviadoEm, agora);
    t = !feitos.has('ligacao') && dias >= DIAS_RECEPCAO && dias <= ATE ? ligacao : null;
  } else {
    dias = diasEntre(lead.enviadoEm, agora);
    if (dias > ATE) return null;
    // Do dia da ligação em diante, ela vem antes do projeto e do áudio que ficaram para trás.
    t = dias >= ligacao.dia && !feitos.has('ligacao') ? ligacao : TOQUES.find((x) => dias >= x.dia && !feitos.has(x.tipo));
  }
  if (!t) return null;
  const tentativas = (lead.ligacoes || []).filter((x) => x.resultado === 'nao-atendeu').length;
  return { ...t, dias, recepcao, tentativas, texto: textoDoToque(lead, t.tipo), textoRecepcao: preencher(t.textoRecepcao, lead) };
}

/** Marca um toque como feito (ou pulado). */
export function marcarToque(ws, leadId, tipo, { pulado = false, ator = 'usuario', nota = '' } = {}) {
  if (!TOQUES.some((t) => t.tipo === tipo)) throw new Error('Toque desconhecido.');
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const toques = [...(lead.toques || []).filter((t) => t.tipo !== tipo), { tipo, data: new Date(ws.relogio()).toISOString(), ...(pulado ? { pulado: true } : {}), ...(nota ? { nota } : {}) }];
  ws.leads.atualizar(leadId, { toques });
  ws.registro.anotar({ acao: pulado ? 'toque-pulado' : 'toque-feito', regra: 'sequencia-de-toques', ator, alvo: leadId, detalhe: { tipo } });
  return toques;
}

/**
 * Telefone do Google (17/12/2026): muitas clínicas atendem o WhatsApp por uma plataforma da Meta, sem celular
 * nenhum; a ligação de WhatsApp fica em "Conectando..." e a discada cai na caixa postal. O fixo do perfil no Google
 * é o que a recepção atende. Guarda só dígitos com o 55 ("553132221234").
 */
export function normalizarTelefone(s) {
  let d = String(s || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return /^55\d{10,11}$/.test(d) ? d : '';
}

/** O número para ligar: o do Google, quando anotado; senão, o do WhatsApp. */
export function numeroParaLigar(lead) {
  const g = lead.roteiro?.telefone;
  return g ? { numero: g, google: true } : lead.whatsapp?.numero ? { numero: lead.whatsapp.numero, google: false } : null;
}

/** Guarda o que é próprio do lead para os textos: nome de quem atende, a dor em uma frase e textos escritos à mão. */
export function salvarRoteiro(ws, leadId, { secretariaNome = '', dor = '', audio = '', ligacao = '', telefone = '' } = {}, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const limpo = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const tel = normalizarTelefone(telefone);
  if (String(telefone || '').trim() && !tel) throw new Error('Telefone do Google: use o DDD e o número, como (31) 3222-1234.');
  const roteiro = { secretariaNome: limpo(secretariaNome, 40), dor: limpo(dor, 300), audio: limpo(audio, 900), ligacao: limpo(ligacao, 900), ...(tel ? { telefone: tel } : {}) };
  ws.leads.atualizar(leadId, { roteiro });
  ws.registro.anotar({ acao: 'roteiro-salvo', regra: 'sequencia-de-toques', ator, alvo: leadId });
  return roteiro;
}

/**
 * Registra uma ligação. "Marcou" guarda a conversa marcada; "sem interesse" vira recusa (nunca mais);
 * "ninguém atendeu" conta uma tentativa e, na segunda, encerra o toque.
 */
export function registrarLigacao(ws, leadId, { resultado, quando = '', nota = '' } = {}, ator = 'usuario') {
  if (!RESULTADOS_LIGACAO[resultado]) throw new Error('Escolha o que aconteceu na ligação.');
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const data = new Date(ws.relogio()).toISOString();
  const q = String(quando || '').trim().slice(0, 80);
  const n = String(nota || '').trim().slice(0, 300);
  if (resultado === 'marcou' && !q) throw new Error('Anote quando ficou marcado (por exemplo: quinta 17h).');
  const ligacoes = [...(lead.ligacoes || []), { data, resultado, ...(q ? { quando: q } : {}), ...(n ? { nota: n } : {}) }];
  ws.leads.atualizar(leadId, { ligacoes, ...(resultado === 'marcou' ? { conversaMarcada: { quando: q, nota: n, data } } : {}) });
  ws.registro.anotar({ acao: 'ligacao', regra: 'sequencia-de-toques', ator, alvo: leadId, detalhe: { resultado } });
  const tentativas = ligacoes.filter((x) => x.resultado === 'nao-atendeu').length;
  if (resultado !== 'nao-atendeu' || tentativas >= TENTATIVAS) marcarToque(ws, leadId, 'ligacao', { ator, nota: RESULTADOS_LIGACAO[resultado] });
  if (resultado === 'sem-interesse') registrarResultado(ws, leadId, 'no', `ligação: ${n || 'sem interesse'}`, ator);
  return ws.leads.obter(leadId);
}

/** Conversa marcada com a doutora e ainda sem resultado final. */
export function conversaPendente(lead) {
  return Boolean(lead.conversaMarcada) && !['yes', 'recusou', 'descartado'].includes(lead.estado) && !lead.conversaMarcada.feita;
}

/** Marca a conversa marcada como feita (o resultado vai no registro normal da resposta). */
export function concluirConversa(ws, leadId, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  if (!lead?.conversaMarcada) throw new Error('Nenhuma conversa marcada.');
  ws.leads.atualizar(leadId, { conversaMarcada: { ...lead.conversaMarcada, feita: new Date(ws.relogio()).toISOString() } });
  ws.registro.anotar({ acao: 'conversa-feita', regra: 'sequencia-de-toques', ator, alvo: leadId });
}
