// Cérebro do agente que responde (22/12/2026, decisão do Gabriel de 21/12).
// A primeira mensagem é sempre dele, à mão. Depois que a pessoa responde, o agente segue a sequência
// aprovada em 22/12, com o filtro do Oliveira desde 26/12: elogio → filtro (já tem site ou anúncio?) → pergunta sobre o Google → prévia. Desde 27/12, se a resposta já traz uma dor (sondagem), o agente espelha, aprofunda com uma pergunta e passa a proposta para o Gabriel. Sem IA: frases fixas na voz dele,
// e tudo o que não se encaixa vai para o Gabriel pelo Telegram (nada de inventar resposta).
// Nunca fala de preço, nunca promete resultado (CFM/CFO), nunca finge ser humano se perguntarem.

export const ETAPAS = {
  'elogio-enviado': 'esperando a resposta ao elogio',
  'filtro-enviado': 'filtro enviado (já tem site ou anúncio?)',
  'dor-aprofundada': 'disse a dor; o agente aprofundou',
  'google-enviado': 'pergunta do Google enviada',
  'previa-enviada': 'prévia enviada',
  'com-gabriel': 'com o Gabriel (o agente não responde)',
  encerrada: 'encerrada',
};

/** Máximo de mensagens do agente por conversa antes de passar para o Gabriel. */
export const LIMITE_RESPOSTAS = 3;

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const PADROES = {
  automatica: /mensagem automatica|resposta automatica|agradecemos (o seu |seu )?contato|agradecemos (a |sua )?mensagem|em breve (retornaremos|responderemos|entraremos)|retornaremos (o mais|assim|em breve)|fora do (nosso )?horario|horario de atendimento|digite (o numero|uma opcao|1)|escolha uma (das )?opc|selecione uma opc|assistente virtual|ia da meta|no momento nao (estamos|podemos)|estamos ausentes|responderemos assim que/,
  recusa: /nao (tenho|temos) interesse|sem interesse|nao (preciso|precisamos|quero|queremos)|ja (tenho|temos|tem) (alguem|uma pessoa|agencia|equipe|site|pagina|quem)|nao e o momento|agora nao|no momento nao|nao me (mande|envie|chame)|pare de|remove|descadastr|nao insista|nao obrigad/,
  preco: /quanto (custa|fica|e|sai|seria|cobra)|\bvalor(es)?\b|preco|investimento|orcamento|qual o custo|forma de pagamento|parcel/,
  robo: /(e|voce e|vc e|eh) (um )?(robo|bot|ia)\b|inteligencia artificial|resposta automatica sua|to falando com (um )?(robo|bot)/,
  quem: /quem (e|eh) (voce|vc)|quem (fala|esta falando)|como (conseguiu|achou|pegou) (meu|o meu|esse) (numero|contato)|de onde (voce|vc) (e|me conhece)/,
  interesse: /gostei|amei|adorei|lindo|linda|maravilh|perfeit|ficou (otimo|show|top|incrivel|bom)|que demais|como funciona|tenho interesse|quero (sim|saber|entender|fazer|ver)|me explica|pode (me )?explicar|bora|vamos sim|quero$/,
  apareco: /(sim|ja)[, ]+(eu )?(apareco|aparece eu|aparece meu|estou la|to la)|eu apareco|apareco (sim|la|em primeiro)|aparece (sim )?o meu (perfil|nome|site)/,
};

/** Pergunta do filtro (dica do Oliveira, teste a partir de 28/12): uma só, fácil de responder com sim ou não. */
export const PERGUNTA_FILTRO = 'Me conta uma coisa: vocês já têm site ou já fizeram anúncio alguma vez?';

const FILTRO = {
  recusa: /nao (tenho|temos) interesse|sem interesse|nao e o momento|nao me (mande|envie|chame)|pare de|nao insista|descadastr|nao preciso|nao precisamos/,
  teve: /\bsite\b|pagina|anunci|trafego|impulsion|patrocin|gestor|agencia|google ads|meta ads/,
  bom: /(da|deu|trouxe|traz|tem dado) (muito |bastante |bom |otimo )?(resultado|retorno|cliente|paciente|aluno)|funciona (bem|muito|sim)|da certo|deu certo|vem muita gente/,
  ruim: /nao (deu|funcionou|trouxe|adiantou|vale|valeu|compensou)|parou|parei|paramos|desativ|saiu do ar|caro|nada|pouco|fraco|nao gostei|joguei dinheiro|perdi/,
};

/**
 * Lê a resposta ao filtro. 'estruturado' = já tem site ou anúncio que dá resultado (perde prioridade);
 * 'ruim' = teve e não deu certo; 'nunca' = só o Instagram; 'neutro' = não deu para saber.
 */
export function lerFiltro(texto) {
  const t = sem(texto);
  if (FILTRO.recusa.test(t)) return 'recusa';
  const teve = FILTRO.teve.test(t);
  if (FILTRO.ruim.test(t)) return teve || /\b(ja|sim|tive|tivemos|fiz|fizemos)\b/.test(t) ? 'ruim' : 'nunca';
  if (FILTRO.bom.test(t) && (teve || /\b(sim|temos|tenho|fazemos|faco)\b/.test(t))) return 'estruturado';
  if (/^(nao|nunca|ainda nao|so (o |pelo )?(insta|instagram|whats|indicacao)|nenhum)/.test(t) || /\bnunca\b|so (o |pelo )?insta/.test(t)) return 'nunca';
  return 'neutro';
}

/**
 * Sondagem (decisão do Gabriel, 27/12): o dono diz a dor; o agente espelha e aprofunda com uma pergunta,
 * e a proposta fica com o Gabriel. A ordem importa: a primeira dor que aparece é a que se aprofunda.
 */
export const DORES = [
  { chave: 'atendimento', nome: 'atendimento no WhatsApp', re: /whats|zap|responder|respondo|mensagem|mensagens|atendimento|atender|demora/, pergunta: () => 'E quando chega mensagem no meio do atendimento ou fora do horário, alguém responde na hora ou fica pra depois?' },
  { chave: 'agenda', nome: 'agenda e faltas', re: /agenda|agendamento|horario|marcar|remarcar|desmarc|falta(m)? |faltas|furo/, pergunta: () => 'E falta ou desmarcação em cima da hora acontece muito aí?' },
  { chave: 'cobranca', nome: 'cobrança', re: /cobranc|cobrar|inadimpl|pagamento|mensalidade atrasad|calote|fiado/, pergunta: () => 'E hoje a cobrança é feita na mão, uma por uma?' },
  { chave: 'clientes', nome: 'cliente novo', re: /cliente(s)? nov|aluno(s)? nov|paciente(s)? nov|movimento|vendas|vender|faturamento|faturar|fraco|parado|captar|captacao|lotar/, pergunta: () => 'E hoje cliente novo chega mais por indicação ou alguém acha vocês pelo Google?' },
  { chave: 'google', nome: 'ser encontrado no Google', re: /google|maps|ser encontrad|me achar|nos achar|aparecer/, pergunta: (busca) => `Você já pesquisou "${busca}" no Google pra ver quem aparece?` },
  { chave: 'divulgacao', nome: 'divulgação e Instagram', re: /instagram|insta\b|postar|post|conteudo|divulga|anuncio|trafego|marketing|redes sociais/, pergunta: () => 'E isso hoje traz cliente de verdade ou mais curtida?' },
  { chave: 'organizacao', nome: 'organização e controle', re: /planilha|organiza|controle|financeiro|estoque|gestao|papelada|caderno|sistema/, pergunta: () => 'E hoje isso fica em planilha, caderno ou algum sistema?' },
  { chave: 'custos', nome: 'custo alto', re: /custo|caro|aluguel|fornecedor|imposto|juros|divida|conta(s)? (alta|pesad)/, pergunta: () => 'E hoje dá pra crescer o movimento com a mesma estrutura, ou já tá no limite?' },
  { chave: 'equipe', nome: 'equipe', re: /funcionari|equipe|colaborador|contratar|treinar|sozinh/, pergunta: () => 'E o que você mais gostaria de tirar das suas mãos primeiro?' },
];

/** As dores que aparecem no texto, na ordem de DORES. */
export function lerDores(texto) {
  const t = sem(texto);
  return DORES.filter((d) => d.re.test(t)).map((d) => d.chave);
}

/** O que a mensagem dela parece ser. A ordem importa: recusa e preço vencem elogio. */
export function classificar(texto) {
  const t = sem(texto);
  if (!t) return 'vazia';
  for (const tipo of ['automatica', 'robo', 'recusa', 'preco', 'quem', 'apareco', 'interesse']) if (PADROES[tipo].test(t)) return tipo;
  return t.includes('?') ? 'pergunta' : 'neutra';
}

/** Como o Google costuma ser buscado para o nicho dela. */
export function buscaDoNicho(lead = {}) {
  if (lead.agente?.busca) return lead.agente.busca;
  const n = sem(`${lead.nicho || ''} ${lead.procedimento || ''}`);
  if (/crio/.test(n)) return 'criolipólise';
  if (/ortodon/.test(n)) return 'ortodontista';
  if (/dent|odonto|faceta|clarea/.test(n)) return 'dentista estético';
  if (/harmoniz|hof|biomed|toxina|botox|preench/.test(n)) return 'harmonização facial';
  if (/estetic/.test(n)) return 'clínica de estética';
  return 'harmonização facial';
}

const primeiroNome = (lead) => {
  const n = String(lead.contatoNome || '').trim();
  if (!n) return '';
  return /^(dra?\.?)\s/i.test(n) ? n.split(/\s+/).slice(0, 2).join(' ') : n.split(/\s+/)[0];
};

/**
 * Decide o próximo passo. Função pura: não envia nada.
 * @param {{conversa:object, lead:object, texto:string, temPrevia:boolean}} p
 * @returns {{tipo:string, enviar:Array<{texto?:string, imagem?:boolean}>, etapa:string, avisar:'nada'|'normal'|'urgente', motivo:string, resultado?:'yes'|'no'|'outra'}}
 */
export function decidir({ conversa, lead, texto, temPrevia }) {
  const tipo = classificar(texto);
  const etapa = conversa.etapa || 'elogio-enviado';
  const cidade = lead.cidade ? String(lead.cidade).split(/[-,/]/)[0].trim() : '';
  const busca = `${buscaDoNicho(lead)}${cidade ? ` em ${cidade}` : ''}`;
  const passar = (motivo, enviar = [], avisar = 'urgente', resultado) => ({ tipo, enviar, etapa: 'com-gabriel', avisar, motivo, ...(resultado ? { resultado } : {}) });

  if (etapa === 'encerrada') return { tipo, enviar: [], etapa, avisar: 'normal', motivo: 'conversa encerrada: só aviso' };
  if (etapa === 'com-gabriel') return { tipo, enviar: [], etapa, avisar: tipo === 'automatica' ? 'nada' : 'urgente', motivo: 'o Gabriel já assumiu' };

  if (tipo === 'vazia') return { tipo, enviar: [], etapa, avisar: 'normal', motivo: 'mensagem sem texto (áudio, foto ou figurinha): o Gabriel vê' };
  if (tipo === 'automatica') return { tipo, enviar: [], etapa, avisar: 'nada', motivo: 'resposta automática: não se responde' };

  // Resposta ao filtro: "já temos site" aqui é resposta, não recusa; por isso vem antes da regra geral de recusa.
  if (etapa === 'filtro-enviado' && !['preco', 'robo', 'quem'].includes(tipo) && (conversa.respostasAgente || 0) < LIMITE_RESPOSTAS) {
    const filtro = lerFiltro(texto);
    if (filtro === 'recusa') return { tipo: 'recusa', enviar: [{ texto: 'Imagina, obrigado pela atenção! Boa semana 🙂' }], etapa: 'encerrada', avisar: 'normal', motivo: 'recusou no filtro: o agente agradeceu e encerrou', resultado: 'no', filtro };
    if (tipo === 'pergunta') return { ...passar('respondeu ao filtro com uma pergunta: melhor o Gabriel', [], 'urgente', 'outra'), filtro };
    if (filtro === 'estruturado') return { ...passar('filtro: já tem site ou anúncio que dá resultado. Lead perde prioridade; o Gabriel decide', [], 'normal', 'outra'), filtro };
    const abre = filtro === 'ruim' ? 'Entendi, isso acontece muito, e quase sempre o problema não é você.' : 'Entendi! 😄';
    return { tipo, enviar: [{ texto: `${abre} E você já pesquisou "${busca}" no Google pra ver quem aparece?` }], etapa: 'google-enviado', avisar: 'normal', motivo: `filtro respondido (${filtro}): o agente fez a pergunta do Google`, resultado: 'outra', filtro };
  }

  if (tipo === 'recusa') return { tipo, enviar: [{ texto: 'Imagina, obrigado pela atenção! Boa semana 🙂' }], etapa: 'encerrada', avisar: 'normal', motivo: 'recusou: o agente agradeceu e encerrou', resultado: 'no' };
  if (tipo === 'preco') return passar('perguntou o preço: só o Gabriel fala de valor', [{ texto: 'Te passo certinho daqui a pouco 🙂 Depende do que faz mais sentido pra vocês, já te explico.' }], 'urgente', 'yes');
  if (tipo === 'robo') return passar('perguntou se é robô: o Gabriel assume', [{ texto: 'Aqui é o assistente do Gabriel no WhatsApp 🙂 Ele mesmo vai te responder em seguida.' }]);

  if ((conversa.respostasAgente || 0) >= LIMITE_RESPOSTAS) return passar('o agente já respondeu o bastante nesta conversa');

  if (tipo === 'quem') {
    return { tipo, enviar: [{ texto: 'Sou o Gabriel, de Montes Claros 🙂 Cuido da parte digital de empresas da região: atendimento no WhatsApp, Google, automação. Tô conversando com alguns donos pra entender o que mais pesa no dia a dia.' }], etapa, avisar: 'normal', motivo: 'perguntou quem é: o agente se apresentou e manteve a etapa' };
  }

  if (etapa === 'dor-aprofundada') {
    const ditas = [...new Set([...(conversa.dores || []), ...lerDores(texto)])];
    const nomes = ditas.map((k) => DORES.find((d) => d.chave === k)?.nome).filter(Boolean).join(', ');
    return { ...passar(`aprofundou a dor (${nomes || 'ver a conversa'}): a proposta é sua`, [], 'urgente', 'yes'), dores: ditas };
  }

  if (etapa === 'elogio-enviado') {
    if (tipo === 'pergunta') return passar('respondeu ao elogio com uma pergunta: melhor o Gabriel', [], 'urgente', 'outra');
    const dores = lerDores(texto);
    if (dores.length) {
      const dor = DORES.find((d) => d.chave === dores[0]);
      return { tipo, enviar: [{ texto: `Entendi, ${dor.nome} pesa mesmo no dia a dia. ${dor.pergunta(busca)}` }], etapa: 'dor-aprofundada', avisar: 'normal', motivo: `disse a dor (${dores.map((k) => DORES.find((d) => d.chave === k).nome).join(', ')}): o agente aprofundou`, resultado: 'outra', dores };
    }
    const abre = tipo === 'interesse' ? 'Que bom! 😄' : 'Entendi! 😄';
    return { tipo, enviar: [{ texto: `${abre} ${PERGUNTA_FILTRO}` }], etapa: 'filtro-enviado', avisar: 'normal', motivo: 'respondeu ao elogio: o agente fez o filtro (site ou anúncio?)', resultado: 'outra' };
  }

  if (etapa === 'google-enviado') {
    if (tipo === 'apareco') return passar('disse que já aparece no Google: lead perde prioridade, o Gabriel decide', [], 'normal');
    if (tipo === 'pergunta') return passar('respondeu à pergunta do Google com outra pergunta', []);
    if (!temPrevia) return passar('chegou a hora da prévia, mas ela ainda não foi montada', []);
    const nome = primeiroNome(lead);
    return {
      tipo,
      enviar: [{ imagem: true, texto: `Fiz o teste aqui: quem procura ${busca} no Google encontra outras clínicas, mas não chega até você. Montei uma ideia de como ficaria uma página sua${nome ? `, ${nome}` : ''}. O que achou?` }],
      etapa: 'previa-enviada', avisar: 'normal', motivo: 'respondeu à pergunta do Google: o agente mandou a prévia',
    };
  }

  if (etapa === 'previa-enviada') {
    if (tipo === 'interesse') return passar('gostou da prévia: hora do Gabriel', [{ texto: 'Que bom que você gostou! 😄 Posso te explicar em 10 minutinhos como ela ficaria no ar. Qual o melhor horário pra você, hoje ou amanhã?' }], 'urgente', 'yes');
    return passar('respondeu à prévia: o Gabriel continua', []);
  }

  return passar(`etapa desconhecida: ${etapa}`);
}
