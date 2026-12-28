// Demonstração ao vivo do atendente, no próprio número do Gabriel (o chip novo): quem escreve "demonstração"
// conversa com o atendente de uma clínica de exemplo. Os avisos de "passar ao dono" chegam ao Gabriel, porque
// quem abre a demonstração é um lead quente. "SAIR" encerra. Tudo com o mesmo motor de regras dos clientes.

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const GATILHO_DEMO = /\b(demonstracao|demo|ver o atendente|testar o atendente)\b/;
export const SAIR_DEMO = /^(sair|parar|encerrar|sair da demonstracao)[!. ]*$/;
export const DURACAO_DEMO_MS = 24 * 3600_000;
export const TEXTO_LINK_DEMO = 'Quero ver a demonstração do atendente';

export const ehGatilhoDemo = (texto) => GATILHO_DEMO.test(sem(texto));
export const ehSairDemo = (texto) => SAIR_DEMO.test(sem(texto));

export const ABERTURA_DEMO = [
  'Oi! 👋 Aqui é a demonstração do atendente de WhatsApp da Gabriel Batista Digital.',
  'A partir de agora eu respondo como o atendimento de uma clínica de estética de exemplo, a *Clínica Exemplo*. Pergunte como um cliente perguntaria: horário, endereço, valores, formas de pagamento, como agendar…',
  'Quando quiser, escreva *SAIR* para encerrar.',
].join('\n\n');

export const SAIDA_DEMO = 'Pronto, saí da demonstração 🙂 Se quiser um atendente assim no seu negócio, é só me dizer por aqui que eu te explico como funciona.';

/** O roteiro da clínica de exemplo: mostra respostas por assunto, valores autorizados, convite e passagem ao dono. */
export const ROTEIRO_DEMO = {
  saudacao: 'Oi! Aqui é o atendimento da Clínica Exemplo 😊 Como posso te ajudar?',
  horario: { texto: 'Atendemos de segunda a sexta, das 8h às 19h, e aos sábados, das 8h às 12h.', funcionamento: {} },
  respostas: [
    { assunto: 'endereço', palavras: ['endereco', 'onde fica', 'localizacao', 'como chego', 'local', 'estacionamento'], texto: 'Ficamos no Centro, perto da praça principal, com estacionamento conveniado na frente 📍 (Endereço de exemplo: num cliente de verdade, vai o endereço e o link do mapa.)' },
    { assunto: 'procedimentos', palavras: ['procedimento', 'tratamento', 'fazem', 'botox', 'preenchimento', 'limpeza', 'pele', 'bioestimulador', 'harmonizacao'], texto: 'Fazemos limpeza de pele, botox, preenchimento, bioestimulador de colágeno e harmonização facial. Tudo começa com uma avaliação para indicar o melhor para você ✨' },
    { assunto: 'avaliação', palavras: ['avaliacao', 'consulta', 'primeira vez', 'como funciona'], texto: 'A avaliação dura uns 30 minutos: a doutora conversa com você, analisa a pele e monta o plano. Se fizer o procedimento no mesmo mês, o valor da avaliação é abatido.' },
    { assunto: 'pagamento', palavras: ['pagamento', 'pagar', 'cartao', 'pix', 'parcela', 'parcelar', 'credito'], texto: 'Aceitamos Pix, débito e cartão de crédito em até 6x sem juros 💳' },
  ],
  precos: { autorizado: true, texto: 'Alguns valores de referência: avaliação R$ 150, limpeza de pele R$ 180 e botox a partir de R$ 900. O valor exato sai na avaliação, porque depende de cada caso. (Valores de exemplo desta demonstração.)' },
  convite: 'Quer que eu veja um horário para a sua avaliação?',
  fechamento: 'Perfeito! 🎉 Numa clínica de verdade, a equipe recebe um aviso agora mesmo e confirma o seu horário em minutos. Nesta demonstração, quem recebeu o aviso foi o Gabriel: ele já vai te chamar para mostrar como fica no seu negócio.',
  passagem: 'Aqui eu chamaria a equipe da clínica para continuar com você. Nesta demonstração, quem recebe o aviso é o Gabriel, que já te responde 🙂',
  precoComEquipe: 'Aqui eu pediria para a equipe passar os valores. Nesta demonstração, quem recebe o aviso é o Gabriel 🙂',
  robo: 'Sou o atendimento automático da clínica 🙂 Respondo o básico na hora, de dia ou de madrugada, e chamo a equipe sempre que precisar. (Isto é uma demonstração da Gabriel Batista Digital.)',
  palavrasFechamento: ['quero o atendente', 'quero um desse', 'quero contratar'],
};

/** O "cliente" da demonstração: o número é o do Gabriel, os avisos vão para ele, com a marca [Demonstração]. */
export function cfgDemo(p) {
  return { id: 'demo', nome: 'Demonstração', demo: true, ativo: true, numeroId: String(p.agenteNumeroId || ''), telegramChatId: '', copiaGabriel: true, codigoTelegram: '', roteiro: { ...ROTEIRO_DEMO, atrasoSegundos: [2, 4] } };
}
