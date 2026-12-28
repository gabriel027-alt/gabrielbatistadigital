// Roteiro do atendente de um cliente: regras fixas, sem IA. A Meta proíbe assistente de IA genérico na API desde
// 15/01/2026; este só fala do negócio, com o que o dono aprovou, e passa a conversa a ele quando precisa.

export const ETAPAS_ATENDENTE = { atendendo: 'o atendente responde', 'com-dono': 'a conversa está com o dono' };

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Alguma das palavras aparece começando uma palavra do texto ("matricul" acha "matrícula"). */
const temPalavra = (t, palavras = []) => palavras.some((p) => sem(p) && new RegExp(`(^|[^a-z0-9])${escapar(sem(p))}`).test(t));

const PADROES = {
  reclamacao: /\b(reclama\w*|problema|absurdo|pessim\w*|horrivel|cancelar|cancelamento|reembolso|devolu\w*|nao funciona|procon|desrespeito)\b/,
  humano: /\b(falar com (alguem|uma pessoa|atendente|o dono|a dona|o responsavel|a responsavel|gerente|humano)|atendente humano|pessoa de verdade|quero falar com)\b/,
  fechamento: /\b(quero (me )?(matricular|inscrever|agendar|marcar|fechar|comecar|contratar|reservar)|como (faco|fazer) (pra|para) (me )?(matricular|inscrever|agendar|marcar|fechar|comecar|pagar|contratar)|pode (agendar|marcar|reservar)|vou querer|quero sim)\b/,
  preco: /\b(quanto|valor|valores|preco|precos|mensalidade|custa|custo|planos?|orcamento|taxa)\b/,
  horario: /\b(horario|horarios|abre|abrem|aberto|fecha|fecham|fechad[oa]s?|funciona|funcionamento|aberto|aberta|sabado|domingo|feriado)\b/,
  robo: /\b(robo|bot|automatico|automatica|inteligencia artificial)\b/,
  saudacao: /^(oi+|ola|bom dia|boa tarde|boa noite|e ai|opa|hey|tudo bem|oi tudo bem|ola tudo bem)[!.?, ]*(tudo bem)?[!.? ]*$/,
  obrigado: /^(obrigad[oa]|muito obrigad[oa]|valeu|ok|okay|blz|beleza|show|perfeito|ta bom|certo|entendi|combinado)[!.? ]*$/,
  sim: /^(sim|quero|pode|claro|bora|vamos|isso|s|com certeza|pode ser|quero sim)\b/,
};

const PADRAO = {
  passagem: 'Vou chamar a equipe pra continuar com você, só um instante 🙂',
  foraDoHorario: 'Agora estamos fora do horário, mas já deixei anotado: a equipe te responde assim que abrir 🙂',
  precoComEquipe: 'Já vou pedir pra equipe te passar os valores certinho 🙂',
  obrigado: 'Por nada! Qualquer coisa é só chamar 😊',
  robo: 'Sou o atendimento automático daqui 🙂 Respondo o básico na hora e chamo a equipe sempre que precisar.',
  limiteSemEntender: 1,
  devolverDepoisHoras: 12,
};

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

/** Aberto agora pelo horário de funcionamento (hora de Brasília). Sem horário cadastrado, conta como aberto. */
export function abertoAgora(funcionamento, agora = Date.now()) {
  if (!funcionamento || !Object.keys(funcionamento).length) return true;
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(agora)).map((p) => [p.type, p.value]));
  const dia = DIAS[['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(partes.weekday)];
  const faixas = funcionamento[dia];
  if (!faixas) return false;
  const minuto = Number(partes.hour) * 60 + Number(partes.minute);
  const pares = Array.isArray(faixas[0]) ? faixas : [faixas];
  return pares.some(([a, b]) => { const [ha, ma] = a.split(':').map(Number); const [hb, mb] = b.split(':').map(Number); return minuto >= ha * 60 + ma && minuto < hb * 60 + mb; });
}

/** O que o roteiro ainda não tem para começar a atender (campos entre colchetes contam como não preenchidos). */
export function validarRoteiro(r = {}) {
  const erros = [];
  const vazio = (s) => !String(s || '').trim() || /\[[^\]]+\]/.test(String(s));
  if (vazio(r.saudacao)) erros.push('saudação');
  if (vazio(r.horario?.texto)) erros.push('texto do horário');
  for (const [dia, f] of Object.entries(r.horario?.funcionamento || {})) {
    const pares = Array.isArray(f?.[0]) ? f : [f];
    if (!DIAS.includes(dia) || !pares.every((p) => Array.isArray(p) && p.length === 2 && p.every((h) => /^\d{2}:\d{2}$/.test(h)))) erros.push(`funcionamento de "${dia}" (use "seg": ["06:00", "22:00"])`);
  }
  (r.respostas || []).forEach((x, i) => {
    const falta = [vazio(x.assunto) && 'assunto', !x.palavras?.length && 'palavras', vazio(x.texto) && 'texto'].filter(Boolean);
    if (falta.length) erros.push(`resposta ${i + 1} (${x.assunto || 'sem assunto'}): preencher ${falta.join(', ')}`);
  });
  if (r.precos?.autorizado && vazio(r.precos.texto)) erros.push('texto dos valores (ou deixe "autorizado": false)');
  if (r.convite && vazio(r.convite)) erros.push('convite');
  if (vazio(r.fechamento)) erros.push('resposta de fechamento');
  return erros;
}

/** As respostas do roteiro que casam com o texto, da que tem mais palavras em comum para a que tem menos. */
function respostasQueCasam(t, respostas = []) {
  return respostas
    .map((r) => ({ r, n: (r.palavras || []).filter((p) => temPalavra(t, [p])).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.r);
}

/**
 * Decide a resposta do atendente para uma mensagem.
 * @param {object} p
 * @param {object} p.roteiro  o roteiro do cliente (config.json → roteiro)
 * @param {object} p.conversa estado: etapa, semEntender, saudou, convidou, aguardandoConvite, ultimaDoDono
 * @param {string} p.texto    o que a pessoa escreveu
 * @param {number} [p.agora]
 * @returns {{enviar:string[], etapa:string, avisar:'nada'|'normal'|'urgente', motivo:string, intencao:string, estado:object}}
 */
export function responder({ roteiro = {}, conversa = {}, texto = '', agora = Date.now() }) {
  const r = { ...PADRAO, ...roteiro };
  const t = sem(texto);
  const estado = { semEntender: conversa.semEntender || 0, saudou: Boolean(conversa.saudou), convidou: Boolean(conversa.convidou), aguardandoConvite: false };
  const aberto = abertoAgora(r.horario?.funcionamento, agora);
  const resultado = (intencao, enviar, etapa, avisar, motivo) => ({ intencao, enviar: enviar.filter(Boolean), etapa, avisar, motivo, estado });

  // Com o dono: o atendente fica quieto e só repassa, até o dono ficar umas horas sem responder.
  if (conversa.etapa === 'com-dono') {
    const desde = Date.parse(conversa.ultimaDoDono || conversa.passouEm || 0) || 0;
    if (agora - desde < r.devolverDepoisHoras * 3600_000) return resultado('com-dono', [], 'com-dono', 'normal', 'A conversa está com você');
  }

  const passar = (intencao, motivo, avisar = 'urgente', primeira = null) => resultado(intencao, [primeira || (aberto ? r.passagem : r.foraDoHorario)], 'com-dono', avisar, motivo);
  const saudacao = !estado.saudou ? r.saudacao : null;
  estado.saudou = true;

  if (!t) return passar('midia', 'Mandou áudio, foto ou outro arquivo: o atendente só lê texto', 'normal');
  if (PADROES.reclamacao.test(t)) return passar('reclamacao', 'Reclamação ou cancelamento');
  if (PADROES.humano.test(t)) return passar('humano', 'Pediu para falar com uma pessoa');
  if (PADROES.fechamento.test(t) || temPalavra(t, r.palavrasFechamento) || (conversa.aguardandoConvite && PADROES.sim.test(t))) {
    return resultado('fechamento', [r.fechamento, aberto ? null : r.foraDoHorario], 'com-dono', 'urgente', 'Quer fechar: confirme com a pessoa');
  }

  const casadas = respostasQueCasam(t, r.respostas);
  if (PADROES.preco.test(t) && !casadas.length) {
    if (!r.precos?.autorizado) return passar('preco', 'Perguntou valores (você não autorizou o atendente a passar)', 'urgente', aberto ? r.precoComEquipe : r.foraDoHorario);
    const convite = !estado.convidou && r.convite ? r.convite : null;
    if (convite) { estado.convidou = true; estado.aguardandoConvite = true; }
    return resultado('preco', [saudacao, r.precos.texto, convite], 'atendendo', 'nada', 'Passou os valores autorizados');
  }
  if (casadas.length) {
    const convite = !estado.convidou && r.convite ? r.convite : null;
    if (convite) { estado.convidou = true; estado.aguardandoConvite = true; }
    // "Quanto custa o botox?": o assunto casa, mas a pergunta é de valor; com valores autorizados, manda os dois.
    const comPreco = PADROES.preco.test(t) && r.precos?.autorizado;
    const textos = comPreco ? [casadas[0].texto, r.precos.texto] : casadas.slice(0, 2).map((x) => x.texto);
    return resultado(`resposta:${casadas[0].assunto}`, [saudacao, ...textos, convite], 'atendendo', 'nada', `Respondeu: ${comPreco ? `${casadas[0].assunto} e valores` : casadas.slice(0, 2).map((x) => x.assunto).join(', ')}`);
  }
  if (PADROES.horario.test(t)) return resultado('horario', [saudacao, r.horario?.texto], 'atendendo', 'nada', 'Respondeu o horário');
  if (PADROES.robo.test(t)) return resultado('robo', [r.robo], 'atendendo', 'nada', 'Perguntou se é robô');
  if (PADROES.saudacao.test(t)) return resultado('saudacao', [saudacao || 'Oi! Em que posso te ajudar? 🙂'], 'atendendo', 'nada', 'Cumprimentou');
  if (PADROES.obrigado.test(t)) return resultado('obrigado', [conversa.ultimaIntencao === 'obrigado' ? null : r.obrigado], 'atendendo', 'nada', 'Agradeceu');

  // Não entendeu: oferece os assuntos uma vez; na seguinte, passa ao dono.
  estado.semEntender += 1;
  if (estado.semEntender > r.limiteSemEntender) return passar('nao-entendeu', `Não entendeu ${estado.semEntender} vezes`, 'normal');
  const assuntos = [...(r.respostas || []).map((x) => x.assunto), 'horários', ...(r.precos?.autorizado ? ['valores'] : [])];
  const lista = assuntos.length > 1 ? `${assuntos.slice(0, -1).join(', ')} e ${assuntos.at(-1)}` : assuntos[0];
  return resultado('nao-entendeu', [saudacao, r.naoEntendi || `Não consegui entender direito 😅 Posso te ajudar com ${lista}. Ou, se preferir, chamo a equipe.`], 'atendendo', 'nada', 'Não entendeu (ofereceu os assuntos)');
}

/** Roteiro inicial de um cliente novo: tudo entre colchetes precisa ser preenchido com o dono antes de ligar. */
export function roteiroModelo(nome) {
  return {
    saudacao: `Oi! Aqui é o atendimento da ${nome} 😊 Como posso te ajudar?`,
    horario: { texto: '[Seg a sex, das 6h às 22h. Sábado, das 8h às 12h.]', funcionamento: { seg: ['06:00', '22:00'], ter: ['06:00', '22:00'], qua: ['06:00', '22:00'], qui: ['06:00', '22:00'], sex: ['06:00', '22:00'], sab: ['08:00', '12:00'] } },
    respostas: [
      { assunto: 'endereço', palavras: ['endereco', 'onde fica', 'localizacao', 'como chego', 'local'], texto: '[Rua …, nº …, bairro …, cidade. Link do mapa: …]' },
      { assunto: 'aula experimental', palavras: ['experimental', 'aula teste', 'conhecer', 'visitar', 'testar'], texto: '[Como funciona a aula experimental: dia, duração, o que levar.]' },
    ],
    precos: { autorizado: false, texto: '' },
    convite: '[Quer agendar uma aula experimental pra conhecer?]',
    fechamento: 'Que bom! 😊 Vou chamar a equipe pra confirmar com você.',
    palavrasFechamento: [],
  };
}
