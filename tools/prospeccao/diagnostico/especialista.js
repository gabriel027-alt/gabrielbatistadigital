import { plataformaSemSite } from '../analise/analisar.js';
import { anuncioFraco, DESTINOS_ANUNCIO } from '../busca/pontuacao.js';

/**
 * Diagnóstico do especialista: o caminho do paciente, do Google/Instagram até virar consulta,
 * com cada ponto onde a clínica perde gente. Sem IA e sem custo: regras escritas, provas medidas
 * pela ferramenta e o que o Gabriel marcou ao olhar o perfil.
 *
 * Cada ponto diz:
 *   perda     por que esse detalhe custa pacientes (o mecanismo, sem inventar número);
 *   solucao   o que resolve e qual serviço entra (página, campanha, WhatsApp organizado, funil/CRM);
 *   frase     como falar disso na conversa, no tom da marca (só depois que a pessoa responder);
 *   pergunta  como confirmar com a própria pessoa (o número de perda vem dela, nunca da ferramenta).
 *
 * Detecção: 'auto' (a ferramenta mediu ou leu), 'manual' (você marca o que viu), 'pergunta' (só a clínica sabe).
 * Regras: nenhuma promessa de resultado; nada de antes e depois fora da regra do CFM/CFO; o valor é sempre a conta do cliente.
 */

export const ETAPAS = [
  { id: 'encontrar', titulo: '1. Ser encontrada', resumo: 'Quem procura o tratamento no Google ou vê um anúncio chega até a clínica?' },
  { id: 'perfil', titulo: '2. Primeira impressão no Instagram', resumo: 'Em 5 segundos no perfil, a pessoa entende o que a clínica faz, onde fica e como marcar?' },
  { id: 'caminho', titulo: '3. Do interesse ao contato', resumo: 'O caminho do perfil (ou do anúncio) até a conversa é curto e funciona no celular?' },
  { id: 'conversa', titulo: '4. A conversa no WhatsApp', resumo: 'Quem chama recebe resposta rápida, clara e com um próximo passo?' },
  { id: 'retorno', titulo: '5. Depois do primeiro contato', resumo: 'Quem perguntou e não marcou volta a ser chamado? Quem foi atendido volta e indica?' },
];

const SERVICOS = {
  pagina: 'Landing page da clínica',
  campanha: 'Campanha no Google e no Meta com página própria',
  whatsapp: 'WhatsApp Business organizado (respostas rápidas, etiquetas, saudação e ausência)',
  funil: 'Funil de pacientes (CRM simples: etiquetas por etapa e lembretes de retorno)',
  perfil: 'Ajuste do perfil (bio, link e destaques)',
};

const achou = (c, ...codigos) => c.achados.find((a) => codigos.includes(a.codigo));
const semAcento = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const PROCEDIMENTOS = /harmoniza|botox|toxina|preench|bioestimul|fios|lente|faceta|implante|clareament|ortodont|aparelho|alinhador|lipo|abdominoplast|rinoplast|mamoplast|protese|psicoterap|terapia|psicolog|estetic|odonto|dent|facial|corporal|pele|dermat|laser|depila|emagrec|skin|cirurgi/;
const CHAMADA = /agend|marc(ar|que)|consulta|avalia[cç]|whats|link abaixo|👇|⬇|clique|chame|fale/i;
const linkWhats = (url = '') => /(^|\/\/)(www\.)?(wa\.me|api\.whatsapp\.com|whatsapp\.com)\//i.test(url);

/** Pontos de perda. A ordem dentro da etapa é a ordem de leitura. */
export const PONTOS = [
  // 1. Ser encontrada
  {
    id: 'anuncio-destino-fraco', etapa: 'encontrar', deteccao: 'auto', peso: 10, servico: ['pagina', 'campanha'],
    titulo: 'Paga anúncio que leva para um destino fraco',
    detectar: (c) => (anuncioFraco(c.lead.anuncio) ? `O anúncio ${DESTINOS_ANUNCIO[c.lead.anuncio.destino].texto}.` : null),
    perda: 'Cada clique é pago. Quem cai no perfil, no WhatsApp sem contexto ou numa página que não funciona sai sem entender o tratamento, e o dinheiro do clique vai junto. É o vazamento mais caro, porque acontece depois de pagar.',
    solucao: 'Uma página feita para o anúncio: o mesmo tratamento do anúncio, explicado em poucas linhas, fotos do espaço, quem atende e o botão do WhatsApp já com o procedimento escrito. A campanha passa a medir quem chamou, não só quem clicou.',
    frase: 'Vi que vocês anunciam, e o anúncio leva direto para {destino}. Quem clica ainda não sabe nada do tratamento; uma página no meio do caminho costuma segurar essa pessoa.',
    pergunta: 'Hoje vocês sabem quantas conversas cada real do anúncio traz?',
  },
  {
    id: 'sem-site', etapa: 'encontrar', deteccao: 'auto', peso: 9, servico: ['pagina'],
    titulo: 'Não tem página própria (só Instagram ou link na bio)',
    detectar: (c) => (achou(c, 'sem-site') || (c.ig?.conferidoEm && (!c.ig.linkBio || plataformaSemSite(c.ig.linkBio))) ? `Quem procura a clínica cai em ${c.ig?.linkBio ? (plataformaSemSite(c.ig.linkBio)?.nome || 'um link da bio') : 'só no perfil do Instagram'}; não existe uma página com os tratamentos.` : null),
    perda: 'Quem pesquisa o tratamento e a cidade no Google encontra quem tem página. O Instagram quase não aparece nessa busca, e quem chega pelo perfil não tem onde ler sobre o procedimento antes de chamar. A recepção explica tudo do zero, conversa por conversa.',
    solucao: 'Landing page com os tratamentos, a cidade, quem atende e o botão do WhatsApp. Ela entra no Google, vira o link da bio e o destino dos anúncios.',
    frase: 'Pesquisei {nicho} em {cidade} e, para vocês, aparece o perfil do Instagram, sem página própria.',
    pergunta: 'Hoje os pacientes novos chegam mais pelo Instagram, por indicação ou pelo Google?',
  },
  {
    id: 'site-fora-ou-inseguro', etapa: 'encontrar', deteccao: 'auto', peso: 9, servico: ['pagina'],
    titulo: 'O site não abre ou mostra aviso de "não seguro"',
    detectar: (c) => { const a = achou(c, 'site-fora-do-ar', 'ssl-invalido'); return a ? `${a.rotulo || a.codigo} (medido pela ferramenta em ${c.analise?.url || c.lead.site}).` : null; },
    perda: 'Quem vê a tela de erro ou o aviso de segurança do navegador fecha a página. Em saúde, o aviso de "não seguro" pesa ainda mais: a pessoa desconfia da clínica, não do site.',
    solucao: 'Página nova, com certificado e hospedagem cuidados pelo Gabriel.',
    frase: 'Tentei abrir o site de vocês e {achado}. Quem tenta pelo celular provavelmente desiste ali.',
    pergunta: 'Vocês sabiam que o site está assim? Alguém comentou?',
  },
  {
    id: 'sem-perfil-google', etapa: 'encontrar', deteccao: 'manual', peso: 6, servico: ['pagina'],
    titulo: 'Sem Perfil da Empresa no Google (Maps), ou com poucas avaliações',
    perda: 'Quem pesquisa "perto de mim" vê primeiro o mapa. Sem perfil, ou com poucas avaliações, a clínica não aparece ou perde para quem tem mais estrelas.',
    solucao: 'Perfil da Empresa completo, ligado à página, e o pedido de avaliação depois do atendimento (mensagem pronta no WhatsApp).',
    frase: 'No Google Maps, quando procuro {nicho} em {cidade}, vocês aparecem com poucas avaliações perto de quem tem muitas.',
    pergunta: 'Vocês pedem avaliação no Google depois do atendimento?',
    comoConferir: 'Pesquise no Google "{nicho} {cidade}" e veja se a clínica aparece no mapa e com quantas avaliações.',
  },

  // 2. Primeira impressão no Instagram
  {
    id: 'bio-sem-chamada', etapa: 'perfil', deteccao: 'auto', peso: 6, servico: ['perfil', 'pagina'],
    titulo: 'A bio não chama para agendar',
    detectar: (c) => (c.ig?.bioTexto && (c.ig.bioTemAgendar === 'nao' || (c.ig.bioTemAgendar !== 'sim' && !CHAMADA.test(c.ig.bioTexto))) ? 'A bio não diz o que fazer para marcar.' : null),
    perda: 'A bio é o único texto que todo visitante lê. Sem um próximo passo claro, quem gostou do trabalho sai para "ver depois" e não volta.',
    solucao: 'Bio com o tratamento principal, a cidade e uma chamada ("Agende sua avaliação 👇") apontando para a página.',
    frase: 'Na bio de vocês falta dizer o que a pessoa faz para marcar; quem gostou do trabalho fica sem o próximo passo.',
    pergunta: 'Muita gente pergunta no direct como faz para marcar?',
  },
  {
    id: 'bio-sem-cidade', etapa: 'perfil', deteccao: 'auto', peso: 4, servico: ['perfil'],
    titulo: 'A bio não diz a cidade',
    detectar: (c) => (c.ig?.bioTexto && c.lead.cidade && !semAcento(c.ig.bioTexto).includes(semAcento(c.lead.cidade)) && !/📍/.test(c.ig.bioTexto) ? `A bio não cita ${c.lead.cidade}.` : null),
    perda: 'A pessoa precisa saber se dá para ir. Sem a cidade, quem é de longe chama à toa e quem é de perto não tem certeza de que é ali.',
    solucao: 'Cidade e bairro na bio e na página, com o mapa.',
    frase: 'Senti falta da cidade na bio; quem chega pelo explorar não sabe se vocês atendem perto.',
    pergunta: 'Chegam muitas mensagens de gente de outra cidade?',
  },
  {
    id: 'bio-sem-especialidade', etapa: 'perfil', deteccao: 'auto', peso: 5, servico: ['perfil', 'pagina'],
    titulo: 'A bio não diz qual tratamento a clínica faz',
    detectar: (c) => (c.ig?.bioTexto && !PROCEDIMENTOS.test(semAcento(c.ig.bioTexto)) ? 'A bio não cita nenhum tratamento.' : null),
    perda: 'Em 5 segundos a pessoa decide se é ali. Sem o tratamento escrito, ela precisa rolar o feed para descobrir, e quase ninguém faz isso.',
    solucao: 'Bio com o tratamento principal na primeira linha; a página detalha cada um.',
    frase: 'Pela bio não dá para saber qual tratamento é o carro-chefe de vocês.',
    pergunta: 'Qual tratamento vocês mais querem que procurem vocês?',
  },
  {
    id: 'perfil-parado', etapa: 'perfil', deteccao: 'auto', peso: 4, servico: ['perfil'],
    titulo: 'Perfil parado há meses',
    detectar: (c) => (c.ig?.parado ? `Última publicação em ${c.ig.ultimaPublicacao.split('-').reverse().join('/')}.` : null),
    perda: 'Perfil parado parece clínica fechada. A pessoa fica em dúvida se ainda atendem e procura outra.',
    solucao: 'Página que trabalha mesmo quando o perfil está parado, e o link dela na bio.',
    frase: 'Vi que o perfil está sem post desde {ultimaPublicacao}; quem chega pode achar que vocês pararam de atender.',
    pergunta: 'Hoje quem cuida do Instagram de vocês?',
  },
  {
    id: 'feed-pessoal', etapa: 'perfil', deteccao: 'manual', peso: 5, servico: ['perfil', 'pagina'],
    titulo: 'Os últimos posts são pessoais e não mostram o trabalho',
    perda: 'O feed humaniza, mas quem chega pela primeira vez quer ver o trabalho. Se os primeiros quadrados são família ou viagem, a pessoa não vê o motivo de marcar.',
    solucao: 'Destaques e posts fixados com os tratamentos; a página concentra o trabalho, e o feed pode continuar pessoal.',
    frase: 'Adorei o lado pessoal do perfil. Só que quem chega pela primeira vez vê isso antes do trabalho; três posts fixados com os tratamentos já resolvem.',
    pergunta: 'Quem chega novo costuma perguntar se vocês fazem tal tratamento?',
  },
  {
    id: 'sem-destaques', etapa: 'perfil', deteccao: 'manual', peso: 4, servico: ['perfil'],
    titulo: 'Destaques sem tratamentos, sem "como agendar" e sem depoimentos',
    perda: 'Os destaques são o cardápio do perfil. Sem eles, cada dúvida vira uma mensagem para a recepção responder.',
    solucao: 'Destaques: Tratamentos, Como agendar, Depoimentos, Onde estamos (dentro da regra do conselho).',
    frase: 'Os destaques de vocês contam a história da clínica, mas não respondem as dúvidas de quem quer marcar.',
    pergunta: 'Quais perguntas a recepção mais responde no WhatsApp?',
  },
  {
    id: 'sem-prova-social', etapa: 'perfil', deteccao: 'manual', peso: 5, servico: ['pagina'],
    titulo: 'Pouca prova: depoimentos, avaliações e quem atende',
    perda: 'Procedimento estético e de saúde é decisão de confiança. Sem depoimento, avaliação ou apresentação de quem atende, a pessoa compara só pelo preço.',
    solucao: 'Página com quem atende (formação e registro), depoimentos e avaliações do Google, dentro da regra do CFM/CFO.',
    frase: 'O trabalho de vocês é bonito, mas quem chega não vê o que os pacientes dizem; aí a comparação vira só preço.',
    pergunta: 'Os pacientes costumam perguntar o valor antes de qualquer coisa?',
  },

  // 3. Do interesse ao contato
  {
    id: 'link-direto-whatsapp', etapa: 'caminho', deteccao: 'auto', peso: 6, servico: ['pagina', 'whatsapp'],
    titulo: 'O link da bio vai direto para o WhatsApp',
    detectar: (c) => (c.ig?.linkBio && linkWhats(c.ig.linkBio) ? 'O link da bio abre o WhatsApp sem nenhuma página antes.' : null),
    perda: 'A pessoa cai na conversa sem saber os tratamentos, como funciona e quem atende. Pergunta "quanto é?", recebe o valor sem contexto e some. A recepção vira um balcão de orçamento.',
    solucao: 'Link da bio para a página; o botão da página abre o WhatsApp já com o tratamento escolhido, e a recepção recebe a pessoa sabendo o que ela quer.',
    frase: 'O link da bio leva direto para o WhatsApp. Quem chama ainda não sabe nada do tratamento, e a primeira pergunta costuma ser "quanto é?".',
    pergunta: 'Muita gente pergunta o valor e para de responder?',
  },
  {
    id: 'link-agregador', etapa: 'caminho', deteccao: 'auto', peso: 4, servico: ['pagina'],
    titulo: 'Link da bio com uma lista de botões (Linktree e parecidos)',
    detectar: (c) => { const p = c.ig?.linkBio && plataformaSemSite(c.ig.linkBio); return p && ['linktree', 'linkbio'].includes(p.id) ? `O link da bio abre ${p.nome}.` : null; },
    perda: 'Cada botão a mais é uma decisão a mais. A lista não explica nada; a pessoa escolhe um botão ao acaso ou fecha.',
    solucao: 'Uma página só, com os tratamentos e um único botão principal: agendar.',
    frase: 'O link da bio abre uma lista de botões; quem chega não sabe qual tocar.',
    pergunta: 'Vocês sabem qual botão da lista mais gente toca?',
  },
  {
    id: 'sem-link-bio', etapa: 'caminho', deteccao: 'auto', peso: 5, servico: ['pagina', 'perfil'],
    titulo: 'Sem link na bio',
    detectar: (c) => (c.ig?.conferidoEm && !c.ig.linkBio ? 'O perfil não tem link na bio.' : null),
    perda: 'Para marcar, a pessoa precisa mandar direct ou procurar o número. Cada passo a mais derruba gente no caminho.',
    solucao: 'Link da bio para a página, com o botão do WhatsApp.',
    frase: 'O perfil não tem link na bio; quem quer marcar precisa mandar direct e esperar.',
    pergunta: 'Os agendamentos chegam mais pelo direct ou pelo WhatsApp?',
  },
  {
    id: 'site-ruim-celular', etapa: 'caminho', deteccao: 'auto', peso: 8, servico: ['pagina'],
    titulo: 'O site não funciona bem no celular',
    detectar: (c) => { const a = c.achados.filter((x) => ['sem-viewport', 'overflow-horizontal', 'texto-pequeno', 'menu-cortado'].includes(x.codigo)); return a.length ? `${a.map((x) => x.rotulo || x.codigo).join('; ')} (medido no celular).` : null; },
    perda: 'Quase todo paciente vem do celular, pelo Instagram. Página que precisa de zoom ou corre para o lado parece descuidada, e a pessoa volta para o feed.',
    solucao: 'Página feita primeiro para o celular, leve, com o botão de agendar sempre à vista.',
    frase: 'Abri o site de vocês no celular e {achado}. Quem vem do Instagram está no celular.',
    pergunta: 'Vocês já abriram o site pelo celular de um paciente?',
  },
  {
    id: 'tela-bloqueada', etapa: 'caminho', deteccao: 'auto', peso: 8, servico: ['pagina'],
    titulo: 'Uma janela cobre a primeira tela no celular',
    detectar: (c) => { const a = achou(c, 'tela-bloqueada'); return a ? `${a.rotulo || a.codigo}.` : null; },
    perda: 'A primeira coisa que a pessoa vê não é a clínica, é uma janela para fechar. Se ela estiver em outra língua ou parecer propaganda, muita gente volta para o feed sem entender que bastava fechar. Quem veio do anúncio ou do link da bio se perde no primeiro segundo.',
    solucao: 'Página própria em que a primeira tela é da clínica: tratamento, cidade e o botão do WhatsApp. O aviso de privacidade, quando precisa existir, fica pequeno, em português e sem cobrir o botão.',
    frase: 'Abri o link de vocês pelo celular e a primeira coisa que aparece é uma janela cobrindo a tela, antes de qualquer coisa da clínica. Quem chega do Instagram pode achar que caiu no lugar errado.',
    pergunta: 'Vocês já abriram esse link pelo celular de alguém que não segue vocês?',
  },
  {
    id: 'pagina-construtor', etapa: 'caminho', deteccao: 'auto', peso: 7, servico: ['pagina', 'campanha'],
    titulo: 'A página é um design do Canva ou de construtor grátis, não um site próprio',
    detectar: (c) => { const a = achou(c, 'pagina-construtor'); return a ? `${a.rotulo || a.codigo}.` : null; },
    perda: 'Funciona como cartão de visita, mas não aparece no Google para quem procura o tratamento na cidade, carrega a marca e os avisos da plataforma, e não mede de onde veio cada paciente. Para anúncio, é um destino que não dá para acompanhar nem melhorar.',
    solucao: 'Landing page no domínio da clínica, rápida no celular, com os tratamentos, as unidades e um botão de WhatsApp por unidade com a mensagem já escrita. Ela entra no Google, vira o link da bio e o destino dos anúncios, com medição de quem chamou.',
    frase: 'Vi que o link de vocês abre uma página montada num construtor, como o Canva. Ela organiza os botões, mas não aparece no Google e não mostra de onde vem cada paciente.',
    pergunta: 'Vocês sabem quantas pessoas abrem esse link e chegam a chamar no WhatsApp?',
  },
  {
    id: 'sem-botao-agendar', etapa: 'caminho', deteccao: 'auto', peso: 6, servico: ['pagina'],
    titulo: 'Sem botão de agendar à vista',
    detectar: (c) => { const a = achou(c, 'sem-cta', 'cta-abaixo-da-dobra', 'cta-so-no-menu', 'cta-outra-pagina'); return a ? `${a.rotulo || a.codigo}.` : null; },
    perda: 'Quem decidiu marcar precisa achar o botão na hora. Se ele não está na primeira tela, parte das pessoas desiste de procurar.',
    solucao: 'Botão de WhatsApp na primeira tela e fixo no celular, com a mensagem do tratamento já escrita.',
    frase: 'No site, o botão para marcar não aparece na primeira tela; quem decidiu precisa procurar.',
    pergunta: 'Os pacientes do site chegam pelo WhatsApp ou ligam?',
  },
  {
    id: 'agendamento-quebrado', etapa: 'caminho', deteccao: 'auto', peso: 9, servico: ['pagina'],
    titulo: 'O link de agendar dá erro',
    detectar: (c) => { const a = achou(c, 'link-pedido-quebrado'); return a ? `${a.rotulo || a.codigo}.` : null; },
    perda: 'É a pessoa mais quente de todas: já decidiu marcar. O erro manda ela embora no último passo.',
    solucao: 'Botão que funciona, testado no celular, e a página conferida depois de cada mudança.',
    frase: 'Toquei no link de agendar do site e ele dá erro; quem já decidiu marcar para ali.',
    pergunta: 'Esse link é de algum sistema de agenda que vocês usam?',
  },
  {
    id: 'site-abandonado', etapa: 'caminho', deteccao: 'auto', peso: 4, servico: ['pagina'],
    titulo: 'Site com cara de abandonado (rodapé antigo, informação velha)',
    detectar: (c) => { const a = achou(c, 'site-abandonado', 'copyright-antigo'); return a ? `${a.rotulo || a.codigo}.` : null; },
    perda: 'Data antiga no rodapé e informação velha fazem a pessoa duvidar se os preços, os tratamentos e até o endereço ainda valem.',
    solucao: 'Página atualizada, que o Gabriel mantém.',
    frase: 'O site mostra {achado}; parece que não é atualizado há um tempo.',
    pergunta: 'Quem cuida do site hoje?',
  },
  {
    id: 'whatsapp-sem-mensagem', etapa: 'caminho', deteccao: 'auto', peso: 3, servico: ['pagina', 'whatsapp'],
    titulo: 'O link do WhatsApp abre a conversa em branco',
    detectar: (c) => { const href = c.ig?.linkBio && linkWhats(c.ig.linkBio) ? c.ig.linkBio : c.lead.whatsapp?.href; return href && /wa\.me\/\d|phone=/.test(href) && !/[?&]text=/.test(href) ? 'O link do WhatsApp não traz mensagem pronta.' : null; },
    perda: 'A pessoa precisa pensar no que escrever, e a recepção não sabe de onde ela veio nem qual tratamento quer. Muita gente abre a conversa e não manda nada.',
    solucao: 'Cada botão com a mensagem pronta do tratamento ("Oi, quero saber da harmonização"), que também mostra de onde veio o paciente.',
    frase: 'O link do WhatsApp abre a conversa em branco; quem chega não sabe como começar.',
    pergunta: 'Vocês sabem de onde veio cada paciente que chama?',
  },

  // 4. A conversa no WhatsApp (você nota a partir da sua própria mensagem: nunca se passar por paciente)
  {
    id: 'whatsapp-comum', etapa: 'conversa', deteccao: 'manual', peso: 4, servico: ['whatsapp'],
    titulo: 'Usa WhatsApp comum, não o Business',
    perda: 'Sem o Business não há saudação, mensagem de ausência, etiquetas nem respostas rápidas. Cada conversa depende de alguém lembrar e digitar tudo.',
    solucao: 'WhatsApp Business com saudação, ausência fora do horário, respostas rápidas para as perguntas de sempre e etiquetas por etapa.',
    frase: 'Vi que o número de vocês é WhatsApp comum; o Business já responde sozinho fora do horário e organiza quem está em cada etapa.',
    pergunta: 'Fora do horário, quem responde as mensagens?',
    comoConferir: 'No WhatsApp do chip, abra a conversa e veja se aparece "Conta comercial" no perfil do contato.',
  },
  {
    id: 'sem-saudacao', etapa: 'conversa', deteccao: 'manual', peso: 4, servico: ['whatsapp'],
    titulo: 'Sem saudação nem mensagem de ausência',
    perda: 'Quem chama e não recebe nada fica sem saber se foi visto, e chama a próxima clínica da lista. À noite e no fim de semana, quando muita gente pesquisa, isso pesa mais.',
    solucao: 'Saudação com o próximo passo e ausência com o horário de retorno; depois, um assistente que responde as dúvidas comuns.',
    frase: 'Quando mandei mensagem, não veio nenhuma resposta automática; quem chama à noite fica sem saber se foi visto.',
    pergunta: 'Quanto tempo, em média, a recepção leva para responder?',
    comoConferir: 'Marque depois do seu primeiro contato, se nenhuma resposta automática chegou.',
  },
  {
    id: 'demora-responder', etapa: 'conversa', deteccao: 'manual', peso: 6, servico: ['whatsapp', 'funil'],
    titulo: 'Demoraram horas para responder em horário comercial',
    perda: 'Quem pesquisa clínica costuma chamar mais de uma. Quem responde primeiro, com clareza, tem muito mais chance de marcar.',
    solucao: 'Respostas rápidas, etiquetas e, se fizer sentido, um assistente que responde na hora e passa para a recepção.',
    frase: 'Pela minha experiência mandando mensagem, a resposta demorou; quem procura clínica costuma chamar várias ao mesmo tempo.',
    pergunta: 'A recepção atende o WhatsApp junto com o telefone e o balcão?',
    comoConferir: 'Marque depois do seu primeiro contato, se a resposta demorou mais de uma hora em horário comercial.',
  },
  {
    id: 'preco-sem-contexto', etapa: 'conversa', deteccao: 'pergunta', peso: 5, servico: ['pagina', 'whatsapp'],
    titulo: 'Passam o preço sem explicar o tratamento',
    perda: 'Preço sem contexto vira comparação com a clínica mais barata. A pessoa agradece e some.',
    solucao: 'Página e respostas rápidas que explicam o tratamento antes do valor, e a conversa termina com um convite para a avaliação.',
    frase: 'Muita clínica responde só o valor, e aí a pessoa compara com a mais barata.',
    pergunta: 'Quando perguntam o valor, vocês mandam direto ou convidam para uma avaliação?',
  },

  // 5. Depois do primeiro contato
  {
    id: 'sem-retorno', etapa: 'retorno', deteccao: 'pergunta', peso: 8, servico: ['funil'],
    titulo: 'Quem perguntou e não marcou não é chamado de novo',
    perda: 'A maioria das pessoas não marca na primeira conversa. Sem um retorno combinado, esse interesse, que já custou anúncio ou tempo, se perde.',
    solucao: 'Funil simples: etiqueta por etapa e lembrete de retorno em 2 e 7 dias, com mensagem pronta.',
    frase: 'Quem pergunta e não marca costuma estar só esperando um empurrão; um retorno dois dias depois resolve muita coisa.',
    pergunta: 'Quem pede orçamento e some, alguém chama de novo?',
  },
  {
    id: 'faltas', etapa: 'retorno', deteccao: 'pergunta', peso: 6, servico: ['funil', 'whatsapp'],
    titulo: 'Faltas sem lembrete',
    perda: 'Horário vazio não volta. Cada falta é uma consulta perdida e um horário que outra pessoa poderia ter usado.',
    solucao: 'Lembrete no dia anterior com confirmação, e lista de espera para encaixe.',
    frase: 'Um lembrete na véspera, com "confirma?", costuma derrubar bastante as faltas.',
    pergunta: 'Quantas faltas vocês têm por semana, mais ou menos?',
  },
  {
    id: 'sem-origem', etapa: 'retorno', deteccao: 'pergunta', peso: 4, servico: ['funil', 'campanha'],
    titulo: 'Não sabem de onde vem cada paciente',
    perda: 'Sem saber a origem, não dá para saber o que vale a pena: o anúncio, o Instagram ou a indicação. O dinheiro vai para o que parece funcionar.',
    solucao: 'Mensagem pronta diferente em cada botão e etiqueta de origem no WhatsApp: no fim do mês, a conta mostra o que trouxe paciente.',
    frase: 'Com uma mensagem diferente em cada botão, vocês passam a saber o que traz paciente de verdade.',
    pergunta: 'Vocês sabem quantos pacientes vieram do Instagram no último mês?',
  },
  {
    id: 'sem-pos-atendimento', etapa: 'retorno', deteccao: 'pergunta', peso: 4, servico: ['funil', 'whatsapp'],
    titulo: 'Sem contato depois do atendimento (avaliação, retorno, indicação)',
    perda: 'Paciente satisfeito é a fonte mais barata de paciente novo. Sem pedir avaliação e sem lembrar do retorno, essa fonte fica parada.',
    solucao: 'Mensagem pós-atendimento com o pedido de avaliação no Google e lembrete do retorno do procedimento.',
    frase: 'O paciente que gostou é o melhor anúncio; pedir a avaliação no dia seguinte faz o Google trabalhar para vocês.',
    pergunta: 'Vocês têm o hábito de chamar o paciente para o retorno do procedimento?',
  },
];

export const PONTO = Object.fromEntries(PONTOS.map((p) => [p.id, p]));

function preencher(texto, c, vimos = '') {
  const destino = c.lead.anuncio ? (DESTINOS_ANUNCIO[c.lead.anuncio.destino]?.texto || '').replace(/^leva (direto )?para /, '') : '';
  return texto
    .replace(/\{nicho\}/g, c.lead.nicho || 'o tratamento')
    .replace(/\{cidade\}/g, c.lead.cidade || 'sua cidade')
    .replace(/\{destino\}/g, destino || 'um destino sem página')
    .replace(/\{ultimaPublicacao\}/g, c.ig?.ultimaPublicacao ? c.ig.ultimaPublicacao.split('-').reverse().join('/') : '')
    .replace(/\{achado\}/g, vimos.replace(/\.$/, '').replace(/ \(medido.*\)$/, '').toLowerCase());
}

/**
 * Monta o diagnóstico de um lead.
 * @returns {{etapas:Array, achados:Array, conferir:Array, perguntas:Array, resumo:string, roteiro:string[]}}
 */
export function diagnosticar(ws, lead) {
  const analise = lead.analiseId ? ws.analises.obter(lead.analiseId) : null;
  const c = { lead, analise, ig: lead.instagram || null, achados: analise?.achados || [] };
  const marcados = new Set(lead.diagnostico?.marcados || []);
  const itens = PONTOS.map((p) => {
    let vimos = null;
    let origem = null;
    if (p.deteccao === 'auto') { vimos = p.detectar(c); if (vimos) origem = 'medido'; }
    if (!vimos && marcados.has(p.id)) { vimos = 'Você marcou que viu isso.'; origem = 'marcado'; }
    return {
      ...p, detectar: undefined, vimos, origem, achado: Boolean(vimos),
      frase: preencher(p.frase, c, vimos || ''), comoConferir: p.comoConferir ? preencher(p.comoConferir, c) : null,
      servicos: p.servico.map((s) => SERVICOS[s]),
    };
  });
  const achados = itens.filter((i) => i.achado).sort((a, b) => b.peso - a.peso);
  const conferir = itens.filter((i) => !i.achado && i.deteccao === 'manual');
  const perguntas = itens.filter((i) => i.deteccao === 'pergunta');
  const etapas = ETAPAS.map((e) => ({ ...e, itens: itens.filter((i) => i.etapa === e.id) }));
  const servicos = [...new Set(achados.flatMap((a) => a.servico))].map((s) => SERVICOS[s]);
  const resumo = achados.length
    ? `${achados.length} ponto(s) de perda no caminho do paciente. O mais caro: ${achados[0].titulo.toLowerCase()}.`
    : 'Nenhum ponto de perda medido ainda. Confira o perfil e marque o que viu; as perguntas da etapa 5 ficam para a conversa.';
  // Roteiro: os dois pontos mais caros viram a conversa; as perguntas confirmam e trazem o número da própria pessoa.
  const roteiro = [
    ...achados.slice(0, 2).map((a) => a.frase),
    ...achados.slice(0, 2).map((a) => a.pergunta),
    ...perguntas.slice(0, 1).map((p) => p.pergunta),
  ];
  return { etapas, achados, conferir, perguntas, servicos, resumo, roteiro };
}

/**
 * A conta é sempre do cliente: pacientes que ele acha que perde por mês e o valor médio que ele cobra.
 * @returns {{mes:number, ano:number, pagaCom:number|null}|null}
 */
export function contaDaPerda({ perdidos, ticket, investimento }) {
  const p = Number(String(perdidos ?? '').replace(',', '.'));
  const t = Number(String(ticket ?? '').replace(/\./g, '').replace(',', '.'));
  if (!(p > 0) || !(t > 0)) return null;
  const inv = Number(String(investimento ?? '').replace(/\./g, '').replace(',', '.'));
  return { mes: Math.round(p * t), ano: Math.round(p * t * 12), pagaCom: inv > 0 ? Math.ceil(inv / t) : null };
}

/** Texto para o cliente (você revisa antes de mandar): sem jargão, sem número inventado, sem promessa. */
export function textoParaCliente(diag, lead) {
  if (!diag.achados.length) return '';
  const nome = lead.empresa || 'a clínica';
  const linhas = [`Olhei o caminho de quem procura ${nome}, do Instagram até a conversa no WhatsApp. Anotei o que vi:`, ''];
  for (const a of diag.achados.slice(0, 5)) linhas.push(`- ${a.titulo}: ${a.perda.split('. ')[0]}.`);
  linhas.push('', `O que resolve: ${diag.servicos.slice(0, 3).join('; ')}.`, 'Se fizer sentido, te mostro um exemplo parecido com o de vocês.');
  return linhas.join('\n');
}
