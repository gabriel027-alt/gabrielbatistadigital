// Copiloto da ligação e da conversa (16/12/2026, pedido do Gabriel): todos os caminhos, de quem atende até a decisão,
// e uma busca pelo que a pessoa acabou de dizer, para responder na hora e improvisar com segurança.
// Sem IA e sem custo: é uma biblioteca de falas com palavras-chave, mais as respostas que o Gabriel salva.
// Regras que valem em toda fala: nada de promessa de resultado (CFM/CFO); preço só para quem decide e só quando
// perguntam (o valor é o do kit de dezembro, decidido pelo Gabriel); com a recepção, o objetivo é só marcar.
import path from 'node:path';
import { lerJSON, gravarJSON, comTrava } from './armazenamento.js';
import { preencher } from './sequencia.js';

export const ETAPAS = {
  recepcao: 'Recepção atendeu',
  transferido: 'Passaram para o gestor, dono ou sócio',
  marketing: 'Passaram para o marketing ou a agência',
  doutora: 'A doutora atendeu',
  fechamento: 'Preço, proposta e decisão',
  qualquer: 'Em qualquer momento (improviso)',
};

/**
 * Cada momento: em que etapa costuma aparecer, o que a pessoa diz (quando), palavras que o identificam,
 * a fala pronta e, às vezes, o próximo passo. {nome}, {dor}, {secretaria}, {cidade} e {nicho} vêm do lead.
 */
export const MOMENTOS = [
  // Recepção
  { id: 'rec-abertura', etapa: 'recepcao', quando: 'Abertura com a recepção', palavras: ['alo', 'bom dia', 'boa tarde', 'clinica', 'consultorio', 'pois nao'],
    fala: 'Oi, tudo bem? Aqui é o Gabriel. Falo com a recepção da {nome}? Com quem eu falo? … Prazer! Eu mandei uma mensagem no WhatsApp de vocês esta semana para a {nome}. Notei que {dor} Queria mostrar isso para ela em 10 minutos. Qual o melhor dia esta semana, por ligação ou vídeo?',
    depois: 'Anote o nome de quem atendeu no lead.' },
  { id: 'rec-assunto', etapa: 'recepcao', quando: 'Qual é o assunto? / Do que se trata?', palavras: ['assunto', 'do que se trata', 'sobre o que', 'qual o motivo', 'e sobre', 'referente'],
    fala: 'É sobre como a {nome} aparece no Google. Eu faço páginas para clínicas e notei que {dor} Queria mostrar para ela em 10 minutos, sem compromisso. Qual o melhor dia?' },
  { id: 'rec-ocupada', etapa: 'recepcao', quando: 'Ela está atendendo / não pode agora', palavras: ['atendendo', 'em atendimento', 'procedimento', 'nao pode', 'ocupada', 'agenda cheia', 'consulta agora', 'esta com paciente'],
    fala: 'Sem problema, é por isso que eu queria marcar. Ela tem um intervalo amanhã ou na quinta? Pode ser 10 minutinhos no fim do dia, do jeito que for melhor para ela.' },
  { id: 'rec-nao-esta', etapa: 'recepcao', quando: 'Ela não está / só vem tal dia', palavras: ['nao esta', 'nao veio', 'so vem', 'viajando', 'de ferias', 'folga', 'outra unidade', 'saiu'],
    fala: 'Entendi. Em que dia ela está aí? Posso ligar nesse dia, num horário mais tranquilo? Me diz o melhor horário que eu anoto aqui.',
    depois: 'Registre "vai repassar" com o dia e o horário na observação.' },
  { id: 'rec-whats', etapa: 'recepcao', quando: 'Manda pelo WhatsApp que eu repasso', palavras: ['manda no whats', 'manda pelo whats', 'manda mensagem', 'por mensagem', 'manda por escrito', 'eu repasso', 'deixa recado'],
    fala: 'Claro, já está lá, e eu mando de novo agora. O que eu queria mesmo é que ela visse explicado, porque por mensagem fica corrido. Se não der para marcar agora, qual o melhor horário para eu ligar direto para ela?',
    depois: 'Mande de novo o resumo e o projeto logo depois de desligar.' },
  { id: 'rec-email', etapa: 'recepcao', quando: 'Manda por e-mail', palavras: ['email', 'e-mail', 'manda no email', 'endereco de email'],
    fala: 'Mando sim. Qual o e-mail? … Anotei. Mando ainda hoje, com o assunto "Página da {nome} no Google". Você consegue avisar a ela que chegou? E qual o melhor dia para eu ligar e explicar em 10 minutos?' },
  { id: 'rec-repasso', etapa: 'recepcao', quando: 'Vou repassar para ela', palavras: ['vou repassar', 'vou passar', 'vou falar com ela', 'aviso ela', 'eu falo pra ela', 'vou avisar'],
    fala: 'Obrigado{secretaria}! Para não ficar perdido no meio do dia dela: posso ligar na quinta para saber o que ela achou? Qual horário costuma ser mais tranquilo aí?',
    depois: 'Registre "vai repassar". A ferramenta lembra de ligar de novo em 2 dias.' },
  { id: 'rec-nao-atende', etapa: 'recepcao', quando: 'Ela não atende esse tipo de ligação / não fala com vendedor', palavras: ['nao atende', 'nao fala com', 'vendedor', 'representante', 'nao recebe', 'politica', 'nao passamos'],
    fala: 'Entendo, e não quero atrapalhar. Por isso pedi só 10 minutos. Quem cuida da divulgação aí, é ela mesma ou alguém da equipe? Posso falar com essa pessoa?',
    depois: 'Se disserem que não, agradeça e encerre: "Obrigado pela atenção, bom trabalho!"' },
  { id: 'rec-sem-interesse', etapa: 'recepcao', quando: 'Ela não tem interesse', palavras: ['nao tem interesse', 'nao temos interesse', 'nao queremos', 'nao precisa', 'nao precisamos', 'dispensa'],
    fala: 'Entendi, obrigado. Ela chegou a ver o projeto que eu mandei? Se puder mostrar só aquele link, já me ajuda: se ela não gostar, eu não ligo mais.',
    depois: 'Se confirmarem que não, registre "sem interesse": o número entra na lista de recusa.' },
  { id: 'rec-agencia', etapa: 'recepcao', quando: 'Já temos agência / marketing', palavras: ['agencia', 'ja temos marketing', 'equipe de marketing', 'social media', 'quem cuida e', 'terceirizado', 'ja tem quem faca'],
    fala: 'Que bom, isso ajuda. A página não substitui a agência: é o endereço fixo para onde o anúncio e o Google levam. Consegue me passar o contato de quem cuida do marketing, ou marcar 10 minutos com a {nome} para ela decidir?' },
  { id: 'rec-site', etapa: 'recepcao', quando: 'Já temos site', palavras: ['ja temos site', 'ja tem site', 'temos site', 'tem um site', 'nosso site'],
    fala: 'Ah, que bom! Pode me dizer o endereço? Eu não achei pesquisando. … Se ele não aparece para quem pesquisa {nicho} em {cidade}, é justamente isso que eu queria mostrar para a {nome}.',
    depois: 'Se o site for bom e aparecer no Google, agradeça e descarte o lead com o motivo.' },
  { id: 'rec-quem-e', etapa: 'recepcao', quando: 'Quem é você? / De onde fala? / Qual empresa?', palavras: ['quem fala', 'quem e voce', 'de onde', 'qual empresa', 'que empresa', 'de qual'],
    fala: 'Sou o Gabriel Batista, de Montes Claros. Faço páginas para clínicas: gabrielbatistadigital.com.br. Mandei mensagem no WhatsApp de vocês esta semana.' },
  { id: 'rec-numero', etapa: 'recepcao', quando: 'Onde conseguiu nosso número?', palavras: ['onde conseguiu', 'como conseguiu', 'quem te passou', 'pegou o numero', 'nosso numero'],
    fala: 'No link da bio do Instagram da {nome}. Vi o perfil, gostei do trabalho e notei uma coisa no Google que eu queria mostrar para ela.' },
  { id: 'rec-preco', etapa: 'recepcao', quando: 'Quanto custa? (perguntado pela recepção)', palavras: ['quanto custa', 'qual o valor', 'qual valor', 'preco', 'quanto e', 'quanto fica', 'orcamento'],
    fala: 'Depende do que a {nome} precisa, por isso eu queria conversar com ela. Mas é um valor único, sem mensalidade, bem abaixo de uma agência. Ela decide depois de ver.' },
  { id: 'rec-golpe', etapa: 'recepcao', quando: 'Desconfiou: é golpe? / Isso é propaganda?', palavras: ['golpe', 'propaganda', 'spam', 'robo', 'gravacao', 'telemarketing'],
    fala: 'Não, sou eu mesmo, o Gabriel, ligando pessoalmente. Pode conferir meu trabalho em gabrielbatistadigital.com.br. Não peço nada por telefone: só quero marcar 10 minutos com a {nome}.' },
  { id: 'rec-marcou', etapa: 'recepcao', quando: 'Marcou o horário', palavras: ['pode ser', 'marcado', 'combinado', 'fechado', 'as horas', 'quinta', 'sexta', 'segunda', 'terca', 'quarta', 'amanha'],
    fala: 'Perfeito, então [dia] às [hora]. Eu ligo neste número mesmo, ou prefere que eu mande um link de chamada de vídeo? Obrigado{secretaria}, você me ajudou muito!',
    depois: 'Registre "marcou" com o dia e a hora: vira aviso no Pulso.' },
  { id: 'rec-transferir', etapa: 'recepcao', quando: 'Vou te passar para o gestor / para quem cuida', palavras: ['vou te passar', 'vou transferir', 'aguarda', 'um momento', 'vou chamar', 'gestor', 'gerente', 'administrador', 'responsavel'],
    fala: 'Ótimo, obrigado{secretaria}! (Espere. Quando atenderem, use "Passaram para o gestor, dono ou sócio".)' },

  // Gestor, dono, sócio, marido ou mulher da doutora
  { id: 'ges-abertura', etapa: 'transferido', quando: 'Abertura com quem decide (gestor, dono, sócio)', palavras: ['sou o gestor', 'sou a gestora', 'sou o dono', 'sou a dona', 'socio', 'administro', 'sou o marido', 'sou a responsavel', 'pode falar'],
    fala: 'Obrigado por me atender. Sou o Gabriel, faço páginas para clínicas. Serei rápido: notei que {dor} Hoje os pacientes novos chegam mais por indicação, pelo Instagram ou pesquisando no Google?',
    depois: 'Ouça. A resposta diz qual dor mostrar.' },
  { id: 'ges-indicacao', etapa: 'transferido', quando: 'Os pacientes vêm por indicação', palavras: ['indicacao', 'boca a boca', 'vem indicado', 'amigas', 'pacientes antigas'],
    fala: 'Indicação é o melhor sinal de trabalho bom. Só que quem recebe a indicação pesquisa o nome no Google antes de marcar, e hoje {dor} A página é o que confirma a indicação.' },
  { id: 'ges-instagram', etapa: 'transferido', quando: 'Os pacientes vêm pelo Instagram', palavras: ['instagram', 'pelo insta', 'redes sociais', 'direct', 'reels', 'seguidores'],
    fala: 'O Instagram funciona muito bem para quem já segue. Mas quem pesquisa {nicho} em {cidade} no Google não chega no perfil, e se a conta cair, todo o contato vai junto. A página é o endereço fixo que continua de vocês.' },
  { id: 'ges-anuncio', etapa: 'transferido', quando: 'Os pacientes vêm pelo anúncio', palavras: ['anuncio', 'trafego', 'impulsiona', 'patrocinado', 'meta ads', 'google ads', 'anunciamos'],
    fala: 'Então cada clique custa dinheiro. Quando o anúncio leva só para o WhatsApp ou para o perfil, parte de quem clica não chama e some. Uma página com os procedimentos e os resultados segura essa pessoa até ela chamar.' },
  { id: 'ges-ja-site', etapa: 'transferido', quando: 'Já temos site', palavras: ['ja temos site', 'temos site', 'nosso site', 'ja tem site', 'fizemos um site'],
    fala: 'Pode me dizer o endereço? Eu pesquisei e não encontrei. Se ele não aparece para quem pesquisa {nicho} em {cidade}, ou não mostra os procedimentos no celular, é aí que eu entro.' },
  { id: 'ges-como-funciona', etapa: 'transferido', quando: 'Como funciona? / O que você faz?', palavras: ['como funciona', 'o que voce faz', 'o que e isso', 'explica', 'como seria'],
    fala: 'Eu crio uma página com o nome da clínica, do zero, com os procedimentos, os resultados e o botão do WhatsApp. Monto com o que já está no Instagram, vocês conferem e pedem até 2 ajustes, e em até 7 dias está no ar. Ninguém precisa juntar material.' },
  { id: 'ges-pensar', etapa: 'transferido', quando: 'Vou conversar com a doutora / com o sócio', palavras: ['conversar com ela', 'falar com a doutora', 'falar com meu socio', 'decidir juntos', 'vou ver com'],
    fala: 'Perfeito. Para facilitar, vamos marcar 10 minutos com os dois juntos? Assim eu mostro a vocês de uma vez e ninguém precisa repassar. Qual dia fica bom?' },

  // Marketing ou agência
  { id: 'mkt-abertura', etapa: 'marketing', quando: 'Abertura com o marketing ou a agência', palavras: ['sou do marketing', 'sou da agencia', 'social media', 'cuido do instagram', 'cuido das redes', 'marketing'],
    fala: 'Que bom falar com você, porque o que eu faço ajuda o seu trabalho. Eu crio páginas para clínicas: o endereço fixo para onde o anúncio e o Google levam. Notei que {dor} Vocês já pensaram nisso?' },
  { id: 'mkt-ja-fazemos', etapa: 'marketing', quando: 'Nós mesmos fazemos site / não precisamos', palavras: ['nos fazemos', 'a gente faz', 'nos mesmos', 'temos designer', 'fazemos site', 'nao precisamos'],
    fala: 'Ótimo, então vocês sabem o valor disso. Se estiver nos planos, eu sigo o meu caminho. Se não estiver para agora, posso fazer a página e vocês continuam com o anúncio e as redes: o link entra nas campanhas de vocês.' },
  { id: 'mkt-parceria', etapa: 'marketing', quando: 'Interesse em parceria (agência)', palavras: ['parceria', 'parceiro', 'revender', 'white label', 'trabalhar junto', 'indicar clientes'],
    fala: 'Topo conversar. Eu faço a página e vocês ficam com o cliente e as campanhas. Posso te mandar meu portfólio e marcar 15 minutos esta semana?' },
  { id: 'mkt-avalio', etapa: 'marketing', quando: 'Manda para mim que eu avalio', palavras: ['manda pra mim', 'eu avalio', 'vou analisar', 'manda que eu vejo', 'passa o material'],
    fala: 'Mando agora. Para não ficar só no papel: posso te ligar na quinta para saber o que achou e, se fizer sentido, a gente mostra junto para a {nome}?' },

  // Doutora
  { id: 'dra-abertura', etapa: 'doutora', quando: 'A doutora atendeu', palavras: ['sou eu', 'e ela', 'e a doutora', 'pode falar', 'oi gabriel', 'tudo bem'],
    fala: 'Oi, {nome}, tudo bem? Aqui é o Gabriel, te mandei mensagem no WhatsApp esta semana. Você tem 1 minutinho agora? … Notei que {dor} Hoje os pacientes novos chegam mais pelo anúncio, por indicação ou pesquisando no Google?',
    depois: 'Se estiver ocupada: "Qual o melhor horário para eu te ligar com calma, 10 minutos?"' },
  { id: 'dra-descoberta', etapa: 'doutora', quando: 'Perguntas para entender a clínica (antes de oferecer)', palavras: ['perguntar', 'descoberta', 'entender', 'me conta'],
    fala: 'Me conta duas coisas rápidas: quantas avaliações novas você faz por mês, mais ou menos? E quanto custa, em média, um procedimento seu? (Com esses números, o Diagnóstico mostra a perda, sem inventar nada.)' },
  { id: 'dra-mostrar', etapa: 'doutora', quando: 'Hora de mostrar o trabalho', palavras: ['mostra', 'me mostra', 'tem exemplo', 'portfolio', 'trabalhos'],
    fala: 'Vou te mandar agora um projeto meu, para você ver o nível: {exemplo} A sua seria criada do zero, com a sua identidade, os seus procedimentos e o seu nome. O que achou?' },
  { id: 'dra-instagram-basta', etapa: 'doutora', quando: 'Para que site, se tenho Instagram?', palavras: ['tenho instagram', 'so instagram', 'instagram basta', 'para que site', 'pra que site', 'precisa de site'],
    fala: 'O Instagram é ótimo para quem já te segue. Quem pesquisa {nicho} em {cidade} no Google não encontra o perfil: encontra as outras clínicas. E se a conta cair, a página continua lá, com o seu nome.' },
  { id: 'dra-cfm', etapa: 'doutora', quando: 'E as regras do conselho (CFM/CFO)?', palavras: ['cfm', 'cfo', 'conselho', 'crm', 'cro', 'antes e depois', 'pode mostrar resultado', 'etica'],
    fala: 'Eu sigo as regras do conselho em cada página: CRM ou CRO e RQE visíveis, nada de promessa de resultado nem de preço chamativo, e antes e depois só dentro do que a norma permite. Você confere tudo antes de ir ao ar.' },
  { id: 'dra-ja-tentei', etapa: 'doutora', quando: 'Já fiz site e não deu resultado', palavras: ['ja fiz site', 'ja tive site', 'nao deu resultado', 'nao funcionou', 'ninguem acessava', 'gastei'],
    fala: 'Isso acontece muito: site genérico, lento no celular, sem o botão do WhatsApp na frente. O meu é feito para o celular e para levar ao WhatsApp. Não prometo número de pacientes, mas te mostro antes como ficaria.' },
  { id: 'dra-resultado', etapa: 'doutora', quando: 'Quantos pacientes vou ganhar? / Tem garantia?', palavras: ['garantia', 'quantos pacientes', 'resultado garantido', 'vai trazer', 'retorno', 'funciona mesmo'],
    fala: 'Ninguém sério pode prometer número de pacientes, e eu não prometo. O que eu garanto é a página no ar em até 7 dias, com 2 rodadas de ajuste, do jeito que você aprovar. Quem já te procura passa a te encontrar e a confiar mais rápido.' },
  { id: 'dra-tempo', etapa: 'doutora', quando: 'Não tenho tempo para isso / para mandar material', palavras: ['nao tenho tempo', 'sem tempo', 'correria', 'mandar material', 'fotos', 'textos'],
    fala: 'Não precisa. Eu monto com o que já está no seu Instagram e te mostro pronto. Você só confere e pede os ajustes.' },

  // Preço, proposta e decisão (só com quem decide)
  { id: 'fec-preco', etapa: 'fechamento', quando: 'Quanto custa? (perguntado por quem decide)', palavras: ['quanto custa', 'qual o valor', 'qual valor', 'preco', 'quanto fica', 'quanto e', 'investimento', 'orcamento'],
    fala: 'A página sai por R$ 1.497 nas vagas de lançamento, até 22/12 (o valor normal é R$ 2.497). Fica no ar em até 7 dias, metade no início e metade na entrega, pelo Pix, com o primeiro ano de hospedagem incluído e sem mensalidade. Te mando a proposta de uma página?' },
  { id: 'fec-caro', etapa: 'fechamento', quando: 'Está caro', palavras: ['caro', 'muito caro', 'puxado', 'salgado', 'fora do orcamento', 'nao cabe'],
    fala: 'Entendo. Para comparar: um procedimento costuma pagar a página, e ela trabalha o ano todo, sem mensalidade. E dá para dividir em 2 Pix: metade agora e metade na entrega.' },
  { id: 'fec-mensalidade', etapa: 'fechamento', quando: 'Tem mensalidade?', palavras: ['mensalidade', 'por mes', 'mensal', 'todo mes', 'assinatura', 'manutencao'],
    fala: 'Não. É um valor único, com o primeiro ano de hospedagem incluído. Depois, só a renovação do domínio e da hospedagem, que eu te explico antes.' },
  { id: 'fec-proposta', etapa: 'fechamento', quando: 'Me manda uma proposta', palavras: ['proposta', 'manda por escrito', 'manda os detalhes', 'pdf', 'me manda'],
    fala: 'Mando agora pelo WhatsApp. Se estiver tudo certo, é só me responder "pode começar" que eu te mando o Pix do sinal e a data de entrega. Posso te ligar amanhã para tirar alguma dúvida?' },
  { id: 'fec-pensar', etapa: 'fechamento', quando: 'Vou pensar', palavras: ['vou pensar', 'deixa eu pensar', 'pensar melhor', 'depois te falo', 'te dou retorno', 'ver com calma'],
    fala: 'Claro. Ficou alguma dúvida que eu possa responder agora? … A condição de lançamento vale até 22/12. Posso te chamar na sexta para saber o que decidiu?' },
  { id: 'fec-prazo', etapa: 'fechamento', quando: 'Quanto tempo demora?', palavras: ['quanto tempo', 'prazo', 'demora', 'quando fica pronto', 'em quantos dias'],
    fala: 'Até 7 dias depois do sinal. Começo no mesmo dia, com o que já está no Instagram, e te mando o link para conferir.' },
  { id: 'fec-nota', etapa: 'fechamento', quando: 'Emite nota? / Tem CNPJ?', palavras: ['nota fiscal', 'nota', 'cnpj', 'recibo', 'empresa aberta'],
    fala: 'Neste mês eu emito recibo em meu nome, e a renda é declarada. Se a clínica precisar de nota para o contador, me avisa antes que eu vejo a melhor forma.' },
  { id: 'fec-pedir', etapa: 'fechamento', quando: 'Pedir a decisão', palavras: ['fechar', 'decidir', 'vamos fazer', 'gostei', 'quero', 'pode comecar', 'bora'],
    fala: 'Então posso começar hoje? A página fica pronta até [data]. Te mando o Pix do sinal agora.',
    depois: 'Depois do sim: mensagem do sinal e boas-vindas do kit.' },

  // Em qualquer momento
  { id: 'qq-nao-sei', etapa: 'qualquer', quando: 'Não sei responder isso agora', palavras: ['nao sei', 'pergunta dificil', 'tecnico', 'complicado'],
    fala: 'Boa pergunta, e eu quero te responder certo, não no chute. Posso te mandar a resposta por escrito ainda hoje? Enquanto isso: o que mais pesa para vocês decidirem?',
    depois: 'Salve a resposta certa aqui no copiloto para a próxima vez.' },
  { id: 'qq-voltar', etapa: 'qualquer', quando: 'A conversa fugiu do assunto', palavras: ['fugiu', 'mudou de assunto', 'enrolou', 'perdi o fio'],
    fala: 'Que legal. Voltando rapidinho ao que eu queria te mostrar: {dor} Qual o melhor dia para a gente ver isso com calma?' },
  { id: 'qq-irritado', etapa: 'qualquer', quando: 'A pessoa ficou irritada / grossa', palavras: ['irritado', 'irritada', 'grosso', 'grossa', 'para de ligar', 'nao liga mais', 'chato', 'insistente'],
    fala: 'Desculpe o incômodo, não é minha intenção atrapalhar. Não ligo mais. Obrigado pela atenção e bom trabalho!',
    depois: 'Registre "sem interesse": o número entra na lista de recusa.' },
  { id: 'qq-ninguem', etapa: 'qualquer', quando: 'Ninguém atendeu / caixa postal', palavras: ['ninguem atendeu', 'caixa postal', 'nao atendeu', 'chamou e nada', 'desligado'],
    fala: 'Não deixe recado na caixa postal. Mande no WhatsApp: "Oi{secretaria}, tudo bem? Aqui é o Gabriel. Tentei ligar agora há pouco para marcar 10 minutos com a {nome}. Qual o melhor horário para eu ligar?"',
    depois: 'Registre "ninguém atendeu": a ferramenta tenta de novo amanhã, no máximo 2 vezes.' },
  { id: 'qq-encerrar', etapa: 'qualquer', quando: 'Encerrar bem, sem marcar', palavras: ['encerrar', 'tchau', 'obrigado', 'ate mais', 'desligar'],
    fala: 'Obrigado pelo seu tempo{secretaria}. Vou deixar meu contato no WhatsApp de vocês. Se a {nome} quiser ver, é só me chamar. Bom trabalho!' },
  { id: 'qq-silencio', etapa: 'qualquer', quando: 'Silêncio / a pessoa não reage', palavras: ['silencio', 'nao respondeu', 'ficou quieta', 'mudo'],
    fala: 'Faz sentido o que eu falei, ou ficou confuso? (Depois, faça uma pergunta simples: "Hoje quem cuida da divulgação aí?")' },
  { id: 'qq-ligar-depois', etapa: 'qualquer', quando: 'Liga outro dia / outra hora', palavras: ['liga outro dia', 'liga depois', 'outra hora', 'mais tarde', 'semana que vem', 'retorna'],
    fala: 'Combinado. Qual dia e horário fica melhor? Eu anoto aqui e ligo certinho.',
    depois: 'Registre "vai repassar" com o dia e a hora na observação.' },
];

/** Minúsculas, sem acento nem pontuação: "Não está!" vira "nao esta". */
export function normalizar(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const VAZIAS = new Set(['para', 'pra', 'com', 'que', 'uma', 'por', 'ela', 'ele', 'voce', 'isso', 'esse', 'essa', 'mais', 'aqui', 'nao', 'sim', 'tem', 'dos', 'das', 'mas', 'como', 'qual', 'quem']);
const tokens = (s) => normalizar(s).split(' ').filter((t) => t.length > 2 && !VAZIAS.has(t));

/**
 * Quão bem um momento casa com o que a pessoa disse: frases-chave contidas valem mais; palavras soltas em comum,
 * menos; a etapa atual desempata. Mesma conta da busca no navegador (estatico/copiloto.js).
 */
export function pontuar(texto, momento, etapa = '') {
  const t = ` ${normalizar(texto)} `;
  if (!t.trim()) return 0;
  let p = 0;
  for (const k of momento.palavras || []) {
    const n = normalizar(k);
    if (n && t.includes(` ${n} `)) p += 2 + n.split(' ').length;
  }
  const ts = new Set(tokens(texto));
  for (const w of tokens(`${momento.quando} ${(momento.palavras || []).join(' ')}`)) if (ts.has(w)) p += 0.5;
  if (p > 0 && etapa && momento.etapa === etapa) p += 1;
  return p;
}

/** As melhores falas para o que a pessoa disse (até `limite`), das prontas e das salvas pelo Gabriel. */
export function sugerir(texto, { etapa = '', proprias = [], limite = 5 } = {}) {
  return [...proprias, ...MOMENTOS]
    .map((m) => ({ m, p: pontuar(texto, m, etapa) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p)
    .slice(0, limite)
    .map((x) => x.m);
}

/** Uma fala pronta, preenchida para o lead (nome, dor, quem atende, cidade, nicho). */
export function falaPara(momento, lead) {
  const cidade = lead.cidade || 'sua cidade';
  const nicho = lead.nicho || 'o procedimento';
  return preencher(String(momento.fala || '').replaceAll('{cidade}', cidade).replaceAll('{nicho}', nicho), lead);
}

// Respostas do próprio Gabriel, guardadas no workspace (conversa.json), nunca no Git.
const arquivo = (ws) => path.join(ws.pasta, 'conversa.json');

export function respostasProprias(ws) {
  return lerJSON(arquivo(ws), { respostas: [] }).respostas;
}

export function salvarResposta(ws, { etapa = 'qualquer', quando = '', fala = '', palavras = '' } = {}, ator = 'usuario') {
  quando = String(quando).trim();
  fala = String(fala).trim();
  if (!quando || !fala) throw new Error('Preencha o que disseram e a sua resposta.');
  if (!ETAPAS[etapa]) etapa = 'qualquer';
  const lista = String(palavras).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const nova = { id: `meu-${ws.relogio().toString(36)}`, etapa, quando, fala, palavras: lista.length ? lista : [quando], propria: true, criadaEm: new Date(ws.relogio()).toISOString() };
  comTrava(ws.pasta, () => {
    const dados = lerJSON(arquivo(ws), { respostas: [] });
    dados.respostas.unshift(nova);
    gravarJSON(arquivo(ws), dados);
  });
  ws.registro.anotar({ acao: 'resposta-salva', regra: 'copiloto', ator, detalhe: { id: nova.id, etapa } });
  return nova;
}

export function apagarResposta(ws, id, ator = 'usuario') {
  comTrava(ws.pasta, () => {
    const dados = lerJSON(arquivo(ws), { respostas: [] });
    dados.respostas = dados.respostas.filter((r) => r.id !== id);
    gravarJSON(arquivo(ws), dados);
  });
  ws.registro.anotar({ acao: 'resposta-apagada', regra: 'copiloto', ator, detalhe: { id } });
}
