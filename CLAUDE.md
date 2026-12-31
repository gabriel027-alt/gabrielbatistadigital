## 31/12/2026: exterior e nichos novos (Claude)

- **Exterior (decisão do Gabriel):** a prospecção sai também do Brasil. Entre 30 e 31/12 foram 8 conversas abertas, todas à mão: EUA (5), Austrália (2) e Nova Zelândia (1). Nomes só na ferramenta. As mais fortes foram avisos de link quebrado na bio.
- **Caça do exterior:** `cli caca-exterior`, dentro da tarefa das 7h. Segunda e quinta EUA, terça e sexta Portugal, quarta Austrália. Até 5 leads por dia; a partir de 11/01, até 10. Detalhes em `tools/prospeccao/ARQUITETURA.md`.
- **Brasil:** mesmas 16 buscas por dia, agora de noivas, cabelo especializado, reformas e móveis planejados. As clínicas saíram da caça; quem está em conversa continua.
- **Portugal:** a lei só permite escrever sem consentimento a empresas, e o filtro segue isso. O Gabriel quis manter o país no plano: se 2 dias de caça renderem menos de 3 leads, terça e sexta passam sozinhas para os EUA.
- **Falta o Gabriel decidir:** o preço em dólar e como receber. A sugestão foi prometida para domingo, 03/01.
- **15/01:** comparar respostas do Brasil e do exterior.
- **Oferta nova:** só construir quando três donos reclamarem da mesma coisa sem sugestão nossa.

## 30/12/2026: agente no ar pelo aparelho conectado (Claude)

- **9692 funcionando:** o Gabriel excluiu o número da plataforma da Meta, registrou o chip no WhatsApp Business do celular e leu o QR code. O canal é `agente-canal web`. Conectado às 13h10; às 13h15 o agente respondeu sozinho à palavra "demonstração". Isso encerra as pendências do 9692 anotadas em 28 e 29/12.
- **Como ele trabalha:** só atende quem escreve para o 9692 e está cadastrado na ferramenta como lead. A primeira mensagem é sempre do Gabriel, à mão. Quem foi abordado pelo 2664 segue à mão.
- **Ainda não testado neste canal:** a conversa com um lead de verdade e a resposta do Gabriel pelo Telegram.
- **Trocar o canal pede dois reinícios:** o do agente (tarefa do Windows) e o do servidor da ferramenta. Sem o segundo, a tela Conversas não mostra o QR code.
- **Sem gasto novo (decisão do Gabriel, 29/12):** nenhuma plataforma paga de pedidos.
- **Comunidade paga de criadores:** assinatura cancelada, com acesso até 03/01. As conversas de lá são à mão e não estão na ferramenta.
## 29/12/2026: adiamento da Bioativa, tom e tópicos (Claude)

- **Bioativa:** o dono respondeu em áudio. Está sem tempo de avaliar e pediu contato do meio de janeiro em diante; não recusou nem falou de preço. Retorno marcado na ferramenta para 19/01. Não cobrar antes.
- **Tom (pedido do Gabriel):** seguro e desenrolado, curto, sem data nem preço quando a pessoa adia.
- **Áudio, ligação e vídeo ao vivo:** o Gabriel quer ideias e tópicos, não texto pronto. Está em `cerebro/memoria/mensagens.md` e no agente redator.
- **Mensagens programadas:** as 5 de 29/12 saíram e foram registradas; 1 resposta até a noite.
- **Chip 9692:** a linha existe. O SMS enviado por ele chegou, o recebido pode ter demorado uns 40 minutos, e as ligações para ele não tocaram. Falta registrar no WhatsApp Business; o canal do agente continua parado.
- **Pedidos em plataformas (pedido do Gabriel):** `cli pedidos --avisar` lê o 99Freelas e o PeoplePerHour e avisa no Telegram, junto da rodada de 9h, 13h e 17h. GetNinjas, Workana, Upwork, Fixando e Zaask ficam à mão. Detalhes em `ARQUITETURA.md`.
- **9692 e a Meta:** a página oficial do WhatsApp diz que número registrado na plataforma não pode ser usado no app; desligar (`deregister`) não bastou. Falta o Gabriel decidir se exclui o número no Gerenciador do WhatsApp.
- **Notebook:** ficou sem energia da tomada às 13h38 e hibernou das 15h01 às 21h15; o Remote Control caiu junto.

## 28/12/2026, à noite: 9692 sem linha, nicho novo e mensagens programadas (Claude)

- **Chip do agente (9692) fora do ar:**
  - Foi desligado da API da Meta com autorização do Gabriel (`deregister`; o número e a conta não foram excluídos). Status na Meta: DISCONNECTED.
  - O registro no WhatsApp Business falhou porque o chip está **sem linha**: não liga nem recebe. Não é problema do agente.
  - O Gabriel decidiu deixar desligado: nenhum lead depende dele. A demonstração ao vivo também está fora do ar.
  - **Próximos passos:** resolver a linha com a operadora (mantendo o número); registrar no app; `agente-canal web`; reiniciar o agente; ler o QR code; testar. Se precisar voltar para a API, o registro pede um PIN de 6 dígitos.
- **Túnel do agente:** os túneis da Cloudflare ficaram horas sem endereço público. Quando a Meta recusa por 8 minutos, o agente sai e a tarefa do Windows religa com um túnel novo (`766d659`). Funcionou às 14h34 e às 21h15.
- **Sondagem (`bcfd58f`):** a pergunta ao dono passa a ser "o que mais pesa pra você hoje no negócio?". "O que mais te toma tempo" saiu, porque puxava só para rotina. Opções só se ele disser "nada".
- **Nicho em teste: mulheres empreendedoras** (pedido do Gabriel, porque academia quase sempre cai na recepção): salões especializados (loiras, mega hair, cachos) e noivas e festas (maquiadora, ateliê, bolos).
  - De 10 perfis, o Gabriel aprovou 5. Nomes e números só na ferramenta.
  - Vale quem tem a dona à frente, serviço caro, WhatsApp na bio e nenhum site.
- **Mensagens programadas pelo próprio WhatsApp** (recurso oficial, o relógio ao lado do botão de enviar no aplicativo do notebook):
  - Não é automação de terceiros, então não quebra a regra dos chips.
  - Nas conversas com o aviso "serviço seguro da Meta", o relógio não apareceu: essas vão à mão.
  - As 5 de 29/12 saem a partir das 9h, em duas mensagens com 1 minuto entre elas. **Não enviar de novo.** Registrar como enviadas só depois de saírem.
- **Placar no Brasil (28/12):** 67 contatos, 21 com alguma resposta (31%, contando recepção, robô e recusa), 1 com preço na ferramenta, nenhuma venda. Uma academia recusou com educação ("já temos um profissional").
- **Bioativa:** sem resposta à pergunta de fechamento até a noite. Em 29/12, às 8h45, o Gabriel envia à mão a mensagem que está em rascunho.
- **ME:** o contador respondeu às dúvidas; a abertura continua adiada.
## 28/12/2026: agente pelo celular, ME adiada e sete envios (Claude)

- **Agente pelo aparelho conectado (decisão do Gabriel, 28/12):**
  - O chip do agente sai da API da Meta e volta ao WhatsApp Business do celular. O agente entra como "aparelho conectado", pela biblioteca aberta Baileys (`agente/whatsapp-web.js`, dependências em `agente/web/`, fora do package.json do site).
  - O Gabriel aceitou o risco de cliente não oficial **só nesse chip**. A regra "sem automação do WhatsApp Web" continua valendo para os outros números.
  - Cuidados no código:
    - só responde quem escreveu nos últimos 7 dias, nunca começa conversa;
    - mostra "digitando…" antes de responder;
    - no máximo 20 mensagens por hora;
    - não responde mensagem que chegou com o agente desligado, só avisa;
    - se o WhatsApp desconectar o aparelho, para e avisa no Telegram.
  - O agente nunca faz follow-up sozinho.
  - Escolha do canal: `node tools/prospeccao/cli.js agente-canal web|meta`. O QR code aparece na tela Conversas. A sessão fica em `agente-web-sessao/` no workspace, fora do Git.
  - **Falta:**
    1. rodar `agente-canal web` e reiniciar o agente;
    2. o Gabriel registra o chip no WhatsApp Business do celular, o que tira o número da API;
    3. o Gabriel lê o QR code;
    4. teste real.
  - Enquanto isso, a demonstração ao vivo pela API para.
- **ME adiada (conselho do Oliveira, aceito pelo Gabriel):** abrir quando aparecer o primeiro cliente recorrente, um cliente que exija nota ou dois meses com faturamento acima de uns R$ 3 a 5 mil. A coexistência por parceiro pago (YCloud, 360dialog) ficou de lado.
- **Envios de 28/12:** 7 primeiras mensagens (academias e pilates em MG), todas na ferramenta, e o retorno da Bioativa ("Pix ou cartão?").
- **Regra nova do qualificador:** um site só vale como prova de dor quando está ligado ao lead pela ficha do Google, pela bio do Instagram ou por um guia com o nome dele. Nunca montar um domínio a partir do nome.
- **Na mensagem,** nunca dizer "indo pro trabalho": revela que o Gabriel tem outro emprego.

## De 23 a 26/12/2026: Bioativa, cérebro, cadência de retorno e fontes novas (Claude)

Tudo na `revisao-site`, sem deploy; 327 testes (`npm.cmd run prospeccao:test`). Nomes e números de leads só na ferramenta.

- **Lead quente (Bioativa, academia feminina):** a equipe respondeu ao aviso de site quebrado. Foram enviados a prévia, um áudio com R$ 1.497 e sinal de R$ 748,50, e um vídeo narrado de 2min50 (24/12, ao dono e à esposa). Retorno marcado para 29/12: "Pix ou cartão?".
- **Posicionamento (decisão do Gabriel, 24/12):** nunca "trabalho com páginas"; usar "desenho páginas de conversão sob medida", com o resultado em uma frase. Nenhum projeto novo ganha botão de ligar ou pausar animações.
- **Cérebro (`tools/prospeccao/cerebro/`, `.claude/agents/`, tela `/cerebro`, 24/12):**
  - memória (cliente ideal, mensagens, oferta, padrão de entrega) e 7 agentes: caçador, qualificador, redator, produtor, revisor, analista, radar;
  - os agentes registram as etapas com `cli cerebro`, e a tela mostra quem está trabalhando.
  - Tarefa agendada do app Claude **"cerebro-caca-diaria"** (dias úteis, 7h09, autorizada pelo Gabriel): retornos do dia, caça no Maps, qualificação, mensagens prontas nas notas e resumo no Telegram (`cli telegram`). Nada é enviado a leads.
- **Marca na ferramenta (`4a5d3f6`):** barra escura com a marca e o ponto vermelho, sem "gb".
- **Fontes novas (26/12):**
  - **Criadores do YouTube** (`busca/criadores.js`, `cli criadores`, chave em Configurações): canais que vendem curso pela descrição dos vídeos e têm página fraca. Teste de 28/12 a 08/01, 1 por dia útil, por e-mail. Concursos rendeu mais; inglês, nada.
  - **CNPJs novos** (`busca/cnpj-novos.js`, `cli cnpjs`): base aberta da Receita, lida em fluxo uma vez por mês (autorizado). Fica com as matrizes ativas de MG abertas nos últimos 90 dias, nos nichos ativos: 3.019 negócios, 2.667 com celular. A lista fica no workspace, nunca no Git. Teste: 2 por dia útil. Nunca citar o CNPJ nem a Receita na mensagem.
- **Cadência de retorno (`nucleo/retorno.js`, `9549a11`, prioridade 1 da revisão da operação):**
  - **Sem resposta:** prova do Google no dia útil 2, áudio no 5, encerramento no 9. Quem passou de 10 dias úteis sem nada ganha uma retomada só.
  - **Conversa parada:** depende da etapa (ia repassar, Google, prévia ou valor).
  - **Datas:** nada em 24/12, 25/12, 31/12 e 01/01. No recesso (26/12 a 03/01) só vai conversa quente; os frios voltam em 04/01, no máximo 10 por dia.
  - Aparece na Fila do dia ("Primeiro: retornos de hoje"), num alerta do Pulso e em `cli retornos`.
  - **Pendência do Gabriel:** dizer a etapa de 11 conversas paradas.
- **Revisão da operação (26/12):** 643 leads no Brasil, cerca de 40 enviados, 15 responderam, nenhuma venda. Prioridades: 1 cadência de retorno (feita), 2 fechar no mesmo dia, 3 meta diária de envio, 4 medir por fonte e cortar em 08/01, 5 agente que responde.
- **Dicas do Oliveira (agência evopixel, 24/12), em `cerebro/memoria/oferta.md` como ideias a testar:**
  - o dono quer faturar, não comprar site;
  - anúncio de produto faz o lead comparar preço;
  - foco no empresário;
  - mensalidade só de site não compensa; de resultado, sim.
- **Filtro do Oliveira na primeira conversa (`5891784`, decisão do Gabriel):** a sequência passa a ser elogio → "vocês já têm site ou já fizeram anúncio alguma vez?" → pergunta do Google → prévia.
  - Quem já tem estrutura com resultado perde prioridade.
  - Quem teve e não deu certo é a dor mais forte.
  - "Já temos site" é resposta, não recusa.
  - Está no agente que responde e na memória do redator. Medida de 28/12 a 08/01.
- **Sondagem antes da oferta (decisão do Gabriel, 27/12):** com o dono, a abertura se posiciona de forma ampla ("cuido da parte digital de empresas da região: atendimento no WhatsApp, Google, automação") e pergunta "o que mais pesa pra você hoje no negócio?" (trocada em 28/12; antes era "o que mais te toma tempo", que puxava só para rotina). O dono diz a dor; o agente espelha e aprofunda com uma pergunta e passa a proposta para o Gabriel com a dor anotada. A solução segue a dor (automação, Google, página, anúncio), não é sempre site. Tabela dor → pergunta → solução em `cerebro/memoria/mensagens.md`.
- **Agente que responde no ar (27/12, à noite):** o chip novo saiu do app e entrou na API oficial (conta "Gabriel Batista Digital" no BM 01, sem coexistência, que pede Embedded Signup). Token permanente de usuário do sistema "agente" e chave secreta nova (a antiga apareceu em print e foi redefinida), tudo em Configurações → Agente. Como o número não está mais no celular, o Gabriel responde pelo Telegram: desliza o aviso, escreve, e o agente manda pelo número da Meta (`41a2a56`; só dentro de 24 horas da última mensagem da pessoa, só texto). Teste real feito: filtro, preço passado ao Gabriel e resposta pelo Telegram entregue. Tarefa do Windows **"GB Prospeccao - Agente que responde"** (autorizada pelo Gabriel em 27/12): liga o agente ao entrar no Windows e a cada 15 minutos religa se tiver caído, sem janela, com registro em `agente.log` no workspace (`--log`). Precisa do notebook ligado e com internet. À mão: `npm.cmd run prospeccao:agente` (nunca junto com a tarefa). No preço, o agente segura sem nova pergunta e sem "página" (`d41a451`). A primeira mensagem continua manual; para o agente atender, o lead precisa escrever para o chip novo.
- **Atendente de WhatsApp, nova oferta (27/12, à noite, decisão do Gabriel):** nasce do agente que responde. Está em `cerebro/memoria/oferta.md`.
  - **Preço:** implantação de R$ 1.997 (R$ 1.497 para os 3 primeiros, em troca de depoimento) e R$ 497 por mês, sem fidelidade, com aviso de 30 dias. Pacote com o acompanhamento: R$ 797.
  - **Regras:** desconto só na implantação, nunca na mensalidade; nada de mês grátis; teto de 10 a 12 clientes. Se ninguém fechar até 31/01, rever o preço.
  - **Como entra:** primeiro para quem fechou a página, depois da entrega; depois para quem diz na sondagem que a dor é atendimento.
  - **Antes de vender:** falta um servidor com custo aprovado e o contrato lido por advogado. A parte de vários clientes já está pronta (veja abaixo).
  - **Vários clientes (27/12, à noite):** fica em `tools/prospeccao/atendente/` (`roteiro.js`, `cadastro.js`, `atendente.js`), com 337 testes.
    - **Como roteia:** o mesmo servidor do agente separa as mensagens pelo ID do número, que a Meta manda em cada webhook. O número do Gabriel segue na prospecção; o número de um cliente vai para o roteiro dele.
    - **Roteiro:** regras fixas, sem IA. Saudação, respostas por palavra, horário com funcionamento, valores só se o dono autorizar, convite e fechamento. Reclamação, pedido de pessoa, preço não autorizado, mídia e "não entendi" duas vezes passam ao dono. Com o dono, o atendente fica quieto e volta a atender depois de 12 horas sem resposta dele.
    - **Avisos:** o dono liga os avisos com `/start <código>` no bot do Telegram e responde deslizando o aviso, dentro das 24 horas.
    - **Dados:** ficam no workspace, em `atendentes/<id>/`, fora do Git. O token vai para o cofre; sem token próprio, usa o do usuário do sistema do Gabriel.
    - **Comandos:** `node tools/prospeccao/cli.js atendente lista | novo | numero | token | assinar | conferir | ligar | pausar | testar | relatorio | encerrar`. `ligar` exige o roteiro preenchido, o número, o token e os avisos do dono. `encerrar --confirmar` apaga as conversas e o token (LGPD).
  - **Meta:** desde 01/10/2026 ela cobra também as respostas, com 1.000 grátis por mês por número. Sem forma de pagamento, pode parar de entregar. **Pendência do Gabriel:** cadastrar um cartão no WhatsApp Manager do chip novo.
- **Rotas de saída (27/12):** tudo do cliente fica no nome dele (domínio, hospedagem, chip, conta da Meta, Google), e o Gabriel entra só como administrador. Está em `docs/comercial/`:
  - `CONTRATO-ATENDENTE-WHATSAPP.md`, novo;
  - cláusula de continuidade em `CONTRATO-PAGINA-CLINICA.md`;
  - `PLANO-DE-ENCERRAMENTO.md`, só o modelo. A versão preenchida fica fora do Git, em `GB-Digital\encerramento`.
  - **Pendências do Gabriel:** escolher a pessoa de confiança, ligar o acesso de emergência às senhas e o gerenciador de contas inativas do Google, combinar um parceiro e pedir a um advogado ou contador que leia os contratos.
- **Agente jurídico (27/12, pedido do Gabriel):** é o 8º agente do cérebro, em `.claude/agents/juridico.md` (modelo opus).
  - **Foco:** lei brasileira (CDC, Código Civil, LGPD, CFM/CFO, termos da Meta). Revisa com semáforo de risco, cita a fonte oficial e propõe o texto pronto para colar. Não substitui advogado.
  - **Primeira revisão:** `docs/comercial/REVISAO-JURIDICA-CONTRATOS-2026-12-27.md`. Achou dois vermelhos: o sinal retido sem a desistência de 7 dias do CDC (art. 49) e o limite de responsabilidade, que tende a ser nulo com cliente consumidor (art. 51, I).
  - **Textos aplicados nos dois contratos** com o ok do Gabriel: desistência de 7 dias, foro do cliente, atraso, reajuste, pausa por falta de pagamento, aviso de privacidade e direitos das fotos. O limite de responsabilidade saiu. **Advogado adiado por decisão do Gabriel**: o jurídico revisa de novo quando o radar achar mudança de lei ou política. Retomar a consulta no primeiro problema real, num cliente maior ou na abertura da ME.
- **Radar ampliado (27/12, pedido do Gabriel):** vigia políticas e leis, ferramentas e upgrades, GitHub (releases e repositórios em alta, com licença e risco), modelos, mercado e concorrência, tendências e o que mais for relevante, sempre na fonte oficial. O que for "agir já" ou "testar" vira proposta na tela Cérebro (`cli proposta --autor radar ...`); lei que mexe em contrato chama o jurídico. Ninguém edita arquivo sozinho. Tarefa do app Claude **"cerebro-radar"** (segunda, 7h40, autorizada pelo Gabriel), com resumo no Telegram.
- **Demonstração ao vivo e página do atendente (27/12, à noite, pedido do Gabriel):**
  - **Demonstração** (`atendente/demo.js`): no chip novo, quem escreve "demonstração" conversa com o atendente de uma clínica de exemplo (horário, endereço, valores, pagamento, agendar). "SAIR" encerra; vale 24 horas. Abrir, pedir para fechar ou falar com uma pessoa avisa o Gabriel no Telegram com "[Demonstração]", e ele responde pelo aviso. Já está no ar (agente reiniciado).
  - **Página** `/propostas/atendente` (sem índice no Google): conversa no topo, quatro momentos em que o cliente esfria, o que o atendente faz, faixa "teste agora", por que comigo, etapas, preço aprovado e dúvidas honestas (robô, erro, número, custo da Meta). Os botões vão para `NEXT_PUBLIC_WHATSAPP_ATENDENTE` (o chip novo), com o número comercial como reserva. **Não está em produção:** falta o Gabriel pôr essa variável na Vercel e autorizar a publicação.
- **Remote Control** ligado nas sessões de conversa. Para valer em toda sessão nova, o Gabriel ativa em Configurações → Code. Não funciona com o notebook desligado.
- **Botão da /propostas/como-funciona:** continua no número comercial de hoje (decisão do Gabriel). O chip novo fica para entradas frias, como o anúncio quando a campanha voltar.
- **Agenda:**
  - 28/12, às 9h: envios aos locais, aos criadores e aos negócios novos;
  - 29/12: recarregar o chip de prospecção (vence em 01/01);
  - 05/01: mensagem única à Fernanda;
  - 07/01: Nathália.

## Sequência nova e agente de respostas — 22/12/2026 (Claude)

- **Sequência (aprovada pelo Gabriel):** elogio → pergunta sobre o Google → prévia. Depois que a pessoa responde ao elogio, vem uma pergunta que a faz ver a dor sozinha ("Você já pesquisou 'harmonização em <cidade>' no Google pra ver quem aparece?"). A prévia entra como resposta a isso, nunca como "serviço a mais".
- **Na qualificação:** antes da primeira mensagem, conferir a busca na web por "<procedimento> <cidade>" e pelo nome dela. Se ela já aparece (site, página de diretório, primeiros resultados), o lead perde prioridade; se não aparece, isso vira a prova da pergunta sobre o Google.
- **Com intermediário** (recepção ou agente de IA da Meta): a prévia vai junto com o resumo, nunca só texto.
- **Motivo:** em 22/12, duas recusas logo depois da oferta: uma pelo agente de IA da Meta, só com texto; outra depois da prévia sem a dor ("já tem alguém cuidando do marketing").
- **Caça pela Tavily:** em 22/12, o Gabriel descartou 24 dos 27 perfis que abriu (estrutura, equipe, perfil fraco). A busca acha o nicho, mas não a qualidade; a Biblioteca de Anúncios volta a ser a fonte principal.
- **Agente que responde (decisão do Gabriel, 21/12):** a primeira mensagem segue à mão; um agente responde depois que a pessoa responde, pela API oficial do WhatsApp, e avisa no Telegram. Em 22/12: app da Meta criado sem CNPJ, número de teste da Meta recebendo mensagens. Validação no número de teste e depois num chip novo; o número de prospecção atual não entra.
- **Portugal (teste de 21–22/12):** 8 perfis achados, nenhum qualificado (clínicas estruturadas, site, menos de 1.000 seguidores). Pausado.
- **Tarde de 22/12:**
  - **Biblioteca de Anúncios ("harmonização facial", Brasil):** de uns 300 anúncios, 10 anunciantes sozinhos ficaram na lista; o Gabriel abriu e só 1 passou. Conclusão dele: quem anuncia nesses nichos já tem estrutura. O meio-termo bom é perfil caprichado, sem site, que ainda não anuncia.
  - **Fontes sugeridas para esse meio-termo:** Google Maps aberto à mão (fichas com avaliações e sem botão "Site" já trazem a dor e o telefone) e as "contas sugeridas" do Instagram a partir de quem já se encaixou.
  - **Placar do dia:** 4 primeiras mensagens, 1 resposta, 2 recusas.
  - **Lead antigo sem resposta à proposta:** nenhuma mensagem nesta semana; uma única mensagem leve em 05/01/2027, sem preço, e encerra se não responder. O R$ 1.497 vale até 31/01, então nunca dizer que "acaba hoje".
  - **Cérebro de qualificação (pedido do Gabriel, adiado por decisão dele):** a ferramenta qualificar sozinha, com a API do Google Places como fonte (custo a conferir e aprovar antes), os filtros que os descartes ensinaram, a conferência do Google e uns 5 cartões por dia. A ferramenta continua sem abrir o Instagram (termos da Meta), então fica uma olhada humana rápida por perfil. **Só começa depois que o agente que responde estiver funcionando.**
  - **Agente que responde:** próximo passo é ligar o agente ao número de teste da Meta, rodando no notebook, sem VPS por enquanto, com token permanente guardado fora do Git.
- **Noite de 22 para 23/12: agente construído** (`tools/prospeccao/agente/`, commits `2c0050c` a `aca7260`):
  - **Como funciona:** regras fixas, sem IA (elogio → Google → prévia); preço, interesse, pergunta e recusa vão para o Gabriel; avisa no Telegram.
  - **Como ligar:** `npm.cmd run prospeccao:agente`, com túnel do Cloudflare (`cloudflared` em `GB-Digital\bin`). O agente atualiza sozinho o endereço do webhook na Meta.
  - **Segredos:** em Configurações → Agente. Por enquanto o token é temporário (24 horas); o permanente, de usuário do sistema, ainda falta.
  - **Teste no número da Meta:** recebeu, decidiu e enviou. A Meta bloqueou a entrega do número de teste dos EUA para o Brasil (erro 130497, restrição entre países).
  - **Próximo passo:** o teste real precisa de um número brasileiro no BM 01, o chip novo, cuja ativação estava pendente em 23/12.

## Prospecção de 18 e 19/12 e caça diária — 19/12/2026 (Claude)

- **Página /propostas/como-funciona** ficou estática e curta (decisão do Gabriel: "eu quero conversão"), com um fechamento só ("Quero a minha página") e botões para o número comercial (`NEXT_PUBLIC_WHATSAPP_COMERCIAL` na Vercel). Para o WhatsApp, usar o link leve `/caminho?para=...&cidade=...&ref=...`: a página inteira não mostra a prévia.
- **Mensagens:** a 3ª termina no link, sozinho na última linha. O Gabriel tirou a frase "Faz sentido para você? Se não for o momento…", porque ela pode queimar o pedido da página.
- **Envios:** 18/12, 6 (Hendyara respondeu); 19/12, 3 até as 11h (Dra. Leila respondeu em 1 minuto). Cada envio tem um código `&ref=` (de 1812-1 a 1912-4) para ver no GA4 quem abriu; nomes e números só na ferramenta.
- **Nichos:** nutrição descartada em lote (perfis fracos, ticket baixo); seguem estética avançada, harmonização e odontologia (clareamento, facetas, HOF).
- **Caça diária** (`node tools/prospeccao/cli.js caca`, commit `128f90d`): Tavily, 16 buscas por dia útil, filtro com o que as prospecções ensinaram, no máximo 15 perfis por dia. Tarefa do Windows "GB Prospeccao - Caca diaria", criada com autorização do Gabriel em 19/12, nos dias úteis às 7h, na cópia principal. Detalhes em `tools/prospeccao/ARQUITETURA.md`.
- **Preço (20/12, decisão do Gabriel):** R$ 1.497 mantido para os primeiros clientes até 31/01/2027 (antes valia até 22/12); a página mostra "Condição para os primeiros clientes · até 31/01".
- **Mensalidade (20/12, decisão do Gabriel):** acompanhamento mensal opcional por R$ 397, sem fidelidade (Google, ajustes da página, anúncio e relatório); a página segue sem mensalidade. Preços de oferta terminam em 7 ou 99. Oferta em `docs/comercial/OFERTA-ACOMPANHAMENTO-MENSAL.md`.
- **Voz clonada (Voicebox):** instalada e parada; soou "meio dublada". A página seguiu sem voz.
## Ligações e copiloto da conversa — 16/12/2026 (Claude)

- **Manhã de 16/12:** 10 ligações e 7 áudios devidos. A dor do Google foi conferida pelo Gabriel e salva em 5 leads. O Gabriel avalia que quase todos têm recepção, então toda ligação abre pela recepção e pede o nome de quem atende.
- **Folha do dia no celular:** HTML gerado a partir da ferramenta, fora do Git (`%USERPROFILE%\GB-Digital\prospeccao\folhas`), porque a ferramenta só abre no notebook. Os resultados ele passa pelo chat e o Claude registra.
- **Copiloto da conversa** (pedido do Gabriel): todos os caminhos (recepção, transferido para o gestor/dono, marketing ou agência, doutora, preço e decisão, improviso), busca pelo que a pessoa disse, respostas próprias e **"Pedir à IA"** pelo Claude Code logado no notebook (assinatura dele, não a API). **Pendente:** instalar o Claude Code oficial e fazer o login, porque o que vem dentro do app não aceita chamada de fora. Detalhes em `tools/prospeccao/ARQUITETURA.md`, seção de 16/12.

## Placar e virada para a ligação — 15/12/2026 (Claude)

- **15/12:** 10 envios para anunciantes do Meta ("harmonização facial"), com o gargalo e o link da Aura já no primeiro contato; 4 recepções responderam e vão repassar. Registrados na ferramenta.
- **Placar no Brasil (07–15/12):** 33 abordagens, cerca de 14 com alguma resposta, **nenhuma conversa com a doutora**. Tudo parou em "vou repassar". Conclusão com o Gabriel: o próximo passo de quem tem recepção é **ligar para marcar 10 minutos com a doutora**, e metade dos envios vai para profissionais sem secretária ("agende comigo" na bio).
- **Ferramenta:** áudio de 30 s (voz real dele; a ideia de clonar a voz para ligar ficou de fora: engana a recepção, há regras da Anatel e custo) e ligação com roteiro por lead, registro do resultado e conversa marcada. Detalhes em `tools/prospeccao/ARQUITETURA.md`, seção de 15/12.

## Kit de vendas de dezembro — 12/12/2026 (Claude)

- **Oferta decidida pelo Gabriel (11/12):** Página para clínica por R$ 1.497 (depois R$ 2.497), válida para fechamentos até 22/12/2026; no ar em até 7 dias; 2 rodadas de ajuste; 50% no início e 50% na entrega pelo Pix; primeiro ano de hospedagem incluído; domínio no nome da clínica; **sem mensalidade** (ele seguiu o conselho de que manutenção mensal não compensa para quem trabalha sozinho). Proposta em PDF: `docs/comercial/proposta-dezembro/`.
- **Kit:** `docs/comercial/KIT-FECHAMENTO-DEZEMBRO.md` (sequência de 4 toques, roteiro da ligação, conversa de 15 minutos, respostas prontas, sinal, boas-vindas, recibo sem MEI, hospedagem), `CONTRATO-PAGINA-CLINICA.md` e `CHECKLIST-CFM-CFO.md`.
- **Ferramenta:** prévia automática da página do lead (botão no lead e `node tools/prospeccao/cli.js previa <leadId>`), sequência dia 2 prévia / dia 4 ligação com aviso no Pulso, e a dor "muitas avaliações no Google e nenhum site" (campo no lead). Detalhes em `tools/prospeccao/ARQUITETURA.md`.
- **Leads antigos (setembro–outubro):** a retomada saiu do plano. Os sites daquela época eram amadores e quase todos pararam em silêncio depois de follow-ups. Pedir indicação aos amigos e mandar uma única mensagem a quem disse que gostou.
- **Lição do histórico:** as vendas travaram no fechamento, não no preço (três opções, pedido de material antes do sinal, sem prazo, protótipos grandes antes do sim). Regra agora: uma opção, sinal primeiro, data fixa, pedir a decisão.
- **Hospedagem:** o plano grátis da Vercel é só para uso não comercial; cliente vai para Cloudflare Pages grátis (conferir os termos antes do primeiro cliente) ou um plano pago.
- **Atualização de 12/12, de manhã:**
  - **Rotação:** aprovada pelo Gabriel; o Claude desligou o bloco dos EUA a pedido dele (foco em clínicas no Brasil em dezembro).
  - **Perfil do WhatsApp:** em ajuste pelo Gabriel. Foto do rosto mantida, descrição nova, cobertura de 200 km, um item só de "Página para clínica" no catálogo, sem preço. O link do perfil aponta para o site principal, não para a /clinicas.
  - **/clinicas:** decisão do Gabriel de deixar como está. Só ajustar (oferta, "projeto conceito", aviso de cookies) se o Google Ads voltar.
  - **MEI:** web design não pode ser MEI (conferido na lista oficial). Dezembro como pessoa física, com recibo e renda declarada; em janeiro, ME no Simples Nacional com contador. O Gabriel vai pesquisar.
## Segundo dia de anunciantes do Meta — 11/12/2026 (Claude)

- **3 de 3 envios no WhatsApp**, todos de anunciantes de "lipo de papada", registrados à mão (nomes só na ferramenta). Nos três, a recepção ou a equipe respondeu em minutos, e seguiu a versão "tem secretária":
  - SP: a secretária disse que o doutor já tem equipe de marketing, vai repassar e perguntou se pode chamar o Gabriel. Ele respondeu que sim e que a página no Google complementa a divulgação. Resultado "respondeu outra coisa".
  - RS: a recepção vai passar para a doutora, que retorna quando puder. A dor foi enviada como recado para ela ler.
  - MG: a equipe tratou como paciente; foi a dor do Google e da dependência do anúncio pago (o anúncio leva direto ao WhatsApp).
- Uma conversa do dia anterior respondeu ("usamos todos os 5 Instagram"); a resposta saiu às 9h com a dor do endereço fixo e a pergunta "anúncio, indicação ou Google?".
- **Aprendizados:** com recepção, a mensagem curta funciona (repasse em 1 a 3 minutos). Agência sozinha não descarta; descarta estrutura completa (site, funil, equipe grande, agenda cheia, 40 mil+). Os bons alvos ficaram entre 4 mil e 33 mil seguidores, sem site. Mensagem automática de "retomar agendamento" de quem já recusou não se responde.
- **Ferramenta (11/12):** `d221cdc` contador do WhatsApp conta envios à mão, prenome sozinho pede o @, perfil parado perde 8 pontos e com mais de 1 ano é descartado; `1c38ae1` busca abre com fontes do buscador desmarcadas e Cidade "Brasil"; `ad7a002` abre no Chrome; `6c47d48` o primeiro nome do anúncio precisa bater no perfil; `69867fd` mais motivos de descarte. Reiniciar o servidor com `npm.cmd run prospeccao -- --sem-navegador`.
- **Pendência do Gabriel:** aprovar a rotação nova em Configurações (desde 09/12 as rodadas não buscam nada novo do Instagram).

## Primeiros envios para anunciantes do Meta — 10/12/2026 (Claude)

- **3 de 3 envios no WhatsApp**, todos para leads vindos da Biblioteca de Anúncios (os primeiros de anúncio; antes, todos vinham da busca do Instagram). Nomes e números só na ferramenta. Registrados pelo Claude como enviados à mão (escritor `manual`, ator `claude-code`).
  - Clínica com recepção (BH): versão "tem secretária". A recepção respondeu em 1 minuto e, às 12h06, "encaminhou ao gestor; ele entra em contato se houver interesse". Resultado: "respondeu outra coisa". Lembrete único em 7 dias.
  - Profissional no PR (perfil com cara de agência): a 3ª mensagem trocou "Você mesma cuida do Instagram?" por "quem pesquisa harmonização em <cidade> no Google consegue chegar até você, ou as pacientes novas vêm só pelo Instagram?". Motivo: com agência, a pergunta sobre o Instagram encerra a conversa.
  - Estética no CE (cidade a confirmar no destaque "Localização"): 3ª mensagem com prova vista: "quando procurei você no Instagram, apareceram cinco perfis com o seu nome. As pacientes novas chegam fácil no perfil certo…?". Se responder "são reserva", a dor é a mesma: o perfil pode cair e todo paciente novo depende dele.
- **Lição do Gabriel:** a dor "depende do Instagram" estava fraca, sem peso. Com a recepção, a mensagem fica curta (só para repassar). Com a dona ou o dono, mostrar a perda em vários sentidos: clique de anúncio pago que não chega ao WhatsApp; quem pesquisa no Google vai para a concorrência; tudo depende de uma conta só. Nunca um número de perda sem os dados da clínica (CFM; o Diagnóstico do especialista faz a conta com os números dela).
- **Ferramenta (`3e87baf`):** unidade de rede cuja bio não cita as irmãs agora sai quando a marca já foi descartada como rede (nunca para @dr…); palavras do nicho (cirurgia, plástica, dentista, oficial, Brasil…) não casam mais o nome do anúncio com um perfil. 241 testes.
- **Ajustes feitos em 11/12 (pedido do Gabriel):** o contador "WhatsApp x/3" e o limite do dia passam a contar os envios registrados à mão; anunciante só com prenome ("Dra Maria Clara") não é procurado, a ferramenta pede o @; perfil parado de 6 a 12 meses perde 8 pontos (antes ganhava 3) e, sem publicação há mais de 1 ano, é descartado na conferência (menos quem anuncia com destino fraco). 244 testes.
- Termos da Biblioteca: "bioestimulador" trouxe fabricante e franquias, 0 leads; "preenchimento labial", 1 (achado à mão).
## Primeiro dia de prospecção pelo WhatsApp — 07/12/2026 (Claude)

- **Meta do dia batida:** 3 de 3 primeiras mensagens, enviadas à mão pelo chip de prospecção, entre 9h31 e 11h34. Foram para três clínicas de harmonização facial em BH, todas achadas pelo Instagram, sem site próprio e com o WhatsApp no link da bio. Nomes e números ficam só na ferramenta, porque o repositório é público.
- **Sequência que funcionou:**
  1. Abertura com o nome da pessoa: "Oi, Dra. X, tudo bem? Aqui é o Gabriel. Vi seu WhatsApp no link da bio do Instagram."
  2. Elogio específico, a partir do que o Gabriel viu no perfil.
  3. "Você mesma cuida do Instagram? Se não for o momento, é só me dizer que eu não escrevo mais."
- **Respostas:**
  - Uma clínica respondeu em 1 minuto, com respostas prontas da secretária, tratando o Gabriel como paciente. Ele respondeu que não é paciente e perguntou quem cuida da divulgação; a secretária vai passar para a doutora.
  - As outras duas ainda não responderam.
  - Quando a doutora escrever, entra a dor comprovada: quem pesquisa o procedimento em BH só encontra o perfil do Instagram, sem site próprio. Nada de preço antes disso.
- **Ferramenta:**
  - Os rascunhos foram editados pelo Claude (`editarRascunho`, ator `claude-code`) para bater com o que foi enviado, e os nomes foram confirmados (`confirmarNome`).
  - A nova conversa da ferramenta publicou os ajustes `fee3069`, `1d23c2a` e `d8081bd`: abertura com o nome, elogio gramatical, recusa "é só me dizer" aceita e "!" só como aviso no WhatsApp.
  - **Não usar "Salvar elogio"** num rascunho já enviado: o botão reescreve as mensagens.
- **Pendências do Gabriel na ferramenta:**
  - marcar as três como enviadas (estão em "Aprovado");
  - registrar a resposta da clínica que respondeu;
  - decidir o lembrete único por e-mail de Pro Cleaning e Green Alternative, que estão em "Lembrete devido".

## Retomada do Codex: Higgsfield e experiência de scroll — 07/12/2026 UTC

Gabriel pediu salvar tudo para o Claude prosseguir. Leia [o handoff completo](docs/research/higgsfield-2026-12-06/RETOMADA-CLAUDE.md): recarga de US$5, preços reais, três vídeos originais, testes Seedance/Seedream/Grok/Wan Prime, limites da análise e experiência estática em `docs/preview/sala-scroll/`. **Prioridade: conseguir mostrar a experiência ao Gabriel**, que não conseguiu baixar o ZIP nem ter player no chat. Não houve prévia acessível: Cloud sem portas HTTP configuradas, servidor3099 encerrado. Não há deploy, alteração da main, licença comercial confirmada ou gasto adicional autorizado. Não confundir MP4 original com gravação do scroll.

**Atualização do Claude, 07/12:** o bloqueio de visualização foi resolvido. O Claude serviu `docs/` só em 127.0.0.1:4390 e abriu `preview/sala-scroll/` no navegador do app. Gabriel viu, **aprovou a qualidade** e quer continuar com a Higgsfield. Ainda não houve teste em celular físico nem nova geração. A licença comercial segue pendente.

## Sugestão do Codex para avaliação — 06/12/2026

A pedido do Gabriel, ler [a proposta de rota](docs/comercial/SUGESTAO-ROTA-CODEX-2026-12-06.md) junto ao handoff de 04–06/12 abaixo. Manter clínicas nos EUA por e-mail; LinkedIn gratuito como apoio manual opcional; validar seleção/mensagem com respostas reais antes de novos custos ou expansão. Comparar com fila/Pulso e automação já autorizada, sem substituir a arquitetura nem executar mudanças por esta nota. Não houve envio, gasto ou publicação. Atualização do Claude recebida até `f709ffb`; workspace privado do Windows não foi acessado.

## Regra do Gabriel (06/12/2026): sempre salvar para o Codex ler

O Codex lê o repositório no GitHub, então commit local não basta. Depois de cada commit importante, e sempre depois de atualizar este arquivo ou o `AGENTS.md`:
1. Rode `npm.cmd run prospeccao:segredos`.
2. Se estiver limpo, faça push da `revisao-site`. O repositório é público.
3. Nunca faça push da `main` nem deploy sem ordem explícita.

## Ferramenta de prospecção: o que mudou de 04 a 06/12/2026 (Claude)

Tudo está na `revisao-site`, sem deploy. São 205 testes (`npm.cmd run prospeccao:test`), e a verificação de segredos está limpa. Detalhe técnico em `tools/prospeccao/ARQUITETURA.md`.

**Decisões do Gabriel nesse período**
- **04/12:**
  - a ferramenta deve automatizar ao máximo a conversa, e o tempo dele vai para a criação;
  - pode "arriscar mais" na prospecção;
  - os pacotes de preço ficam para depois do teste.
- **05/12:** o agente de IA da Meta no chip de prospecção passa a responder os prospects. Kit em `docs/comercial/AGENTE-CHIP.md` e `agente-chip-base.txt`, com placar de teste de duas semanas. Isso substitui a nota de 02/12 que mandava deixar o agente desligado no chip.
- **06/12:**
  - quer notificações constantes de metas, diagnóstico e rendimento, por prioridade de dor;
  - escolheu Windows, e-mail (Gmail) e Telegram; WhatsApp para ele mesmo exigiria automação do WhatsApp Web ou a API paga;
  - frequência: manhã, fim do dia e urgências;
  - usar as metas sugeridas.

**O que foi construído (commits)**
- **04–05/12**, de `e5da69b` a `40cf7af`:
  - Brasil prioriza clínicas sem site (Instagram primeiro);
  - primeiro contato no WhatsApp como sequência curta (elogio e curiosidade agora; a dor com prova só depois que a pessoa responde);
  - tela **Fila do dia** (enviar, aprovar, escrever, conferir);
  - elogio sem IA, marcando o que ele viu, com print como prova;
  - descarte do lead com motivo;
  - a página do lead mostra as etapas e o próximo passo.
  - Documento `docs/comercial` com o sistema de comunicação comercial (`7c65fd0`).
- **`f75e688`:** leitura do perfil do Instagram ao colar o texto (Ctrl+A, Ctrl+C) ou um print. O print é lido pelo OCR do próprio Windows (pt-BR, grátis, offline, `nucleo/ocr-windows.js`). Os campos só são preenchidos para ele conferir e salvar.
- **`7f7afbb`:** **Diagnóstico do especialista** por lead (`/lead/<id>/diagnostico`, `diagnostico/especialista.js`).
  - 27 pontos de perda em 5 etapas: ser encontrada, primeira impressão no Instagram, caminho até o contato, conversa no WhatsApp, depois do contato. O commit diz 26; são 27.
  - Cada ponto traz o que a clínica perde, como resolver, qual serviço, a frase para a conversa e a pergunta que confirma.
  - Cada ponto é medido, marcado à mão ou perguntado à clínica.
  - Inclui um roteiro, um resumo para o cliente e a conta da perda, que usa só os números da própria clínica (nunca inventa número nem promete resultado).
- **`70fe712`:**
  - página de construtor (Canva, Wix grátis, Carrd, Google Sites, Notion), conferida no endereço final depois do bit.ly, virou **dor alta**;
  - janela que cobre 60% ou mais da primeira tela no celular também, com aviso quando está em inglês;
  - o nome do construtor nunca vira nome do lead;
  - textos v9.
  - Motivo: um lead real com link da bio num design do Canva, coberto por um aviso de cookies em inglês, tinha sido descartado como "só detalhe".
- **`247e2f8` e ajustes até `377c976`:** **Pulso** (tela `/pulso`, pasta `pulso/`).
  - **Metas do dia:**
    - envios pelo chip, nunca acima do limite do WhatsApp; zero enquanto o Brasil não estiver liberado;
    - perfis conferidos;
    - fila de aprovação zerada.
  - **Alertas:**
    - 1 agora: respondeu, lembrete vencido, envio atrasado, rodada falhou;
    - 2 hoje: trabalho parado;
    - 3 melhorar: o que os números indicam.
  - **Rendimento:** funil, semana, total e rodadas.
  - **Avisos:** às 8h30 (plano), às 18h (resultado) e nas urgências; cada um sai uma vez, nunca no horário de silêncio (21h–8h), e os resumos só em dias úteis.
  - Os Números passaram a contar os envios importados à mão; antes mostravam 1 de 3.

**07/12 (Claude):**
- A pedido do Gabriel, o Brasil foi liberado para WhatsApp com limite 3 e ensaio desligado (`salvarRegras`, no Registro).
- O campo Elogio lê o print colado (OCR do Windows, `escrita/sugerir-elogio.js`, rota `/api/sugerir-elogio`) e marca as opções que o texto sustenta, com o motivo. Ele confere e salva. "Consultório bonito" nunca é sugerido, porque depende da foto. 209 testes.
- **Primeira mensagem do WhatsApp, textos v10 (`67f8510`):**
  - a saudação usa o nome só quando confirmado: "Oi, Dra. Patrícia, tudo bem?";
  - nome de pessoa sem conferência vira "Oi, tudo bem?";
  - a origem do número fica sem parênteses: "Vi seu WhatsApp no link da bio do Instagram.";
  - os 6 rascunhos prontos foram reescritos, e os enviados não foram tocados. 210 testes.
- **Elogio, textos v11:**
  - a frase passa a ser "Gostei muito do seu perfil: os procedimentos bem organizados, o consultório lindo e o jeito próximo como você fala com os pacientes.";
  - não repete a origem do número;
  - cada opção é um trecho com artigo, e o teste cobre as 41 combinações;
  - elogios salvos por opções são remontados com os textos atuais;
  - os 6 rascunhos prontos foram reescritos de novo. 212 testes.
- **09/12, por pedido do Gabriel:** seguir o link da bio até o site final passou a ser **obrigatório** na conferência do Instagram (`busca/seguir-link.js`):
  - bit.ly é seguido até o destino; o Linktree, o pink.med e afins são lidos em busca do site próprio, e é o site achado que é medido;
  - endereço do Meta nunca é aberto;
  - sem conseguir abrir, ou numa bio com "e mais 1" que só tem o WhatsApp anotado, a ferramenta pede o campo "Site do link" (site ou "nenhum").

  Motivo: a Dra. Marcela tinha pink.med e um site de venda completo, e a abordagem saiu sem saber disso. 220 testes.
- **09/12, também por pedido do Gabriel: variante "tem secretária"** (marca no lead; textos v13). A 2ª mensagem passa a ser: "Na verdade não sou paciente…", depois a dor com prova como aviso ("Escrevo para avisar uma coisa que notei: …"), o pedido para repassar à Dra./ao Dr. ou a quem cuida do Instagram, e a recusa. A oferta fica para depois da resposta.
  - Motivo: em 09/12, três cirurgiões plásticos de BH (Marcela, Ana Carvalho e Kevin) recusaram pela equipe logo depois de "trabalho com páginas".
  - Já o aviso sem oferta sobre o site da Ana com erro foi repassado à médica ("vou orientar a Dra.").
  - Também em 09/12: Ana e Kevin ficaram como recusou, com o número suprimido; Marcela foi descartada (estrutura completa); Paulo Vale foi enviado.
- **09/12, pedido do Gabriel: diversificar os nichos e priorizar quem fala direto com o dono.** Foi feita uma proposta de rotação nova, que aguarda a aprovação dele em Configurações; até lá, a rodada só mede a fila de novo.
  - MG ligado: harmonização facial, biomédica esteta, esteticista, nutricionista, fisioterapeuta e psicologia.
  - Dentista e cirurgia plástica seguem ligados no bloco "com secretária", mas aparecem menos: 1 item a cada 3 dos outros (correção do Gabriel: "não se trata de desligar").
  - Na nota, conta o acesso ao dono, sem descartar ninguém: bio com "agende comigo" ou "fale comigo" sobe (+8); bio com equipe ou secretária desce (−10); a marca "tem secretária" desce (−12); nicho de clínica com recepção desce um pouco (−6).
  - Os EUA não mudaram.
  - Dados que levaram à mudança: em harmonização, 2 de 5 responderam; em cirurgia plástica, 3 de 3 recusaram pela equipe.
- A pergunta extra de curiosidade ficou de fora: a 2ª mensagem já é uma ("hoje os pacientes chegam mais pelo direct ou pelo WhatsApp?").
- **09/12, por pedido do Gabriel: filtro de perfil.** Motivo: o lote de prints de 09/12 tinha 8 descartes em 11 perfis, entre perfis pequenos, recentes e de ticket baixo.
  - Descarta, sempre com o motivo:
    - menos de 1.000 seguidores, pelo buscador ou na conferência;
    - bio que só oferece serviço barato (sobrancelha, cílios, unhas, massagem, limpeza de pele…) sem procedimento caro.
  - Quem paga anúncio com destino fraco fica.
  - Publicações não descartam: com menos de 100, a nota cai 8 pontos. O Gabriel tinha dúvida sobre o corte de 100, e o Claude avaliou que profissional com poucos posts e muitos seguidores ainda é um bom lead.
  - A conferência ganhou o campo "Publicações".
- **09/12, por pedido do Gabriel: vários anúncios de uma vez.** A ferramenta continua sem abrir a Biblioteca. O Gabriel abre a busca pronta em Buscar, copia a página inteira (Ctrl+A, Ctrl+C) e cola no quadro novo.
  - A ferramenta monta uma linha por página que anuncia, com o anúncio mais antigo dela.
  - O que o texto não mostra fica com "?" para ele completar. O caso mais comum é o anúncio de WhatsApp sem número.
  - Primeira colagem real, 09/12 às 22h19, busca "harmonização facial" no Brasil, com cerca de 30.000 resultados: 30 anúncios lidos, de 19 páginas.
  - O formato bateu. Mas os anúncios que levam ao Instagram mostram só "INSTAGRAM.COM", e a ferramenta juntaria todos num lead só. Corrigido: o perfil é achado pelo nome da página.
  - **Busca ampla, a pedido do Gabriel:** em Buscar, escreva "Brasil" no campo Cidade. Cada lead nasce sem cidade, com "cidade a conferir".
    - A conferência do Instagram passa a exigir o campo "Cidade". Leads sem Instagram têm um campo "Cidade" na página.
    - Sem cidade, nenhuma mensagem é escrita (`exigirCidade`), nem pelo modelo, nem pela rodada, nem pela API.
  - **Primeira busca ampla real (22h39), interrompida por erro.** O lead sem cidade quebrava a leitura do nome. Corrigido junto com outros pontos:
    - um erro num site não derruba mais a busca;
    - nome de página genérico ("J.A", "Harmonização Facial") não é procurado e pede o @;
    - o perfil achado só vale se o @ ou o nome tiver uma palavra própria da página;
    - WhatsApp sem número fica com "?".
  - Os 3 leads que a busca interrompida deixou foram descartados com motivo.
  - **Segunda tentativa (23h13): 17 encontrados, 0 aproveitados.** O DuckDuckGo estava bloqueando as consultas automáticas, o que foi conferido à mão logo depois. Por isso nenhum perfil foi achado.
    - Agora o motivo diz "bloqueou", e a busca para de consultar depois do bloqueio.
    - **Próximo passo:** colar a mesma página de novo depois de algumas horas, por exemplo em 10/12 de manhã.
    - **Ponto fraco:** a procura do perfil pelo nome depende do DuckDuckGo. Se o bloqueio se repetir, pensar em outro caminho, como o Gabriel colar o @ que aparece nas sugestões de anunciante da própria Biblioteca.
  - **Terceira tentativa (10/12, 9h50): bloqueio de novo.** Três consultas sem perfil, e na quarta o DuckDuckGo bloqueou; 17 descartes, 0 leads. A procura pelo nome não é confiável. Por isso a colagem passou a aceitar o @ direto:
    - `@usuario` no lugar de `instagram` no destino vira o perfil, sem buscador;
    - página cujo nome já é um @ (minúsculo, sem espaço, com ponto, sublinhado ou número, como "nome.sobrenome_") vira o perfil direto.
    - Caminho recomendado: na Biblioteca, digitar o nome da página na busca (sem Enter) e ler o @ na sugestão.
  - Teste do Claude por busca na web (10/12): dos 10 anunciantes, só 3 foram achados com segurança. Esses 3 foram colocados na ferramenta com o @ (nomes só na ferramenta).
  - **Tavily (10/12):** o Gabriel quer que a ferramenta ache o @ sozinha, porque são cerca de 30 mil anúncios no filtro.
    - Com a chave em Configurações (campo "Chave da Tavily", guardada cifrada em `privado.dpapi`), a procura do perfil vai pela API da Tavily, sem pausa nem bloqueio.
    - Se a chave for recusada ou a cota acabar, avisa uma vez e segue pelo DuckDuckGo.
    - Plano grátis: 1.000 buscas por mês, sem cartão, conferido em 10/12. A API de busca do Google está fechada para contas novas; a Brave pede cartão.
    - A conta da Tavily é o Gabriel quem cria.
    - Limite que continua: nome da página diferente do nome no Instagram não é achado por nenhum buscador.
    - **Primeira busca real com a Tavily (10/12, 10h39):** 17 anúncios, 7 perfis achados, 6 leads, contra 0 antes. Ajustes depois da conferência do Claude:
      - com nome e sobrenome na página, os dois precisam bater (um sobrenome igual trazia outra médica);
      - rede ou franquia, cuja bio cita duas ou mais contas com o mesmo começo do @, é descartada (4 unidades de uma rede entraram e foram descartadas à mão);
      - perfil pessoal que cita o @dra… na bio vira o perfil profissional (uma lead foi trocada à mão);
      - os números passam a citar "trecho do resultado da Tavily".
    - **Conferência do Gabriel dos 5 anunciantes (10/12, 11h):** 3 com estrutura grande (site, funil ou quiz) e acima de 100 mil seguidores, descartados; um @ desatualizado, trocado pelo perfil novo da clínica; um ótimo (14,7 mil seguidores, só WhatsApp na bio).
    - **Pedidos do Gabriel (10/12):**
      - perfil com 100 mil seguidores ou mais perde 20 pontos (`PERFIL_GRANDE`, `busca/pontuacao.js`);
      - os leads de anúncio do Meta ficam **sempre no topo** das listas de prospectar (Fila do dia, Hoje e as colunas Conferir à mão, Analisado e Aprovado do Funil);
      - um lead do Instagram só sobe para esse topo quando parece se enquadrar totalmente no perfil, o que hoje é nota 70 ou mais (`PERFIL_COMPLETO`, `nucleo/prioridade.js`).
      - Até 10/12, todos os enviados e respondidos vieram da busca do Instagram; nenhum de anúncio.

**Estado em 06/12, à noite**
- **Canais de aviso:**
  - Windows e Telegram funcionando, com teste recebido.
  - O bot do Telegram foi criado pelo Gabriel. Token e conversa ficam só em `privado.dpapi`, nunca no Git. O token foi trocado duas vezes porque apareceu em print; se aparecer de novo, `/revoke` no BotFather.
  - E-mail desligado até ele criar uma senha de app do Gmail.
- **Tarefa do Windows** "GB Prospeccao - Avisos do Pulso", criada com autorização dele:
  - roda a cada 15 minutos e ao entrar no Windows: `conhost --headless node tools/prospeccao/cli.js avisos`, na cópia principal (`gabrielbatistadigital-clone`, branch `revisao-site`);
  - o servidor da ferramenta e o fim de cada rodada também conferem os avisos.
  - Se a pasta mudar de lugar, recriar a tarefa.
- **Dados reais:**
  - 123 leads, 104 descartados (85%; o motivo mais comum é "site bom").
  - 3 e-mails enviados aos EUA, nenhuma resposta. Os lembretes de 7 dias vencem em 07/12.
  - 5 mensagens prontas esperam aprovação; 10 perfis esperam conferência.
  - Nenhum WhatsApp enviado. **O Brasil ainda não está liberado para WhatsApp nas Configurações.**
- **Próximos passos do Gabriel:**
  1. 07/12: liberar o Brasil para WhatsApp nas Configurações e fazer os 3 primeiros envios pela Fila do dia.
  2. Entrar na lista de espera do agente da Meta.
  3. 11/12: trazer os números da semana.
- **Regras que continuam valendo:**
  - nada é enviado sozinho; a ferramenta nunca abre páginas da Meta;
  - sem automação do WhatsApp Web; API do Claude desligada;
  - nada pago sem aprovação;
  - preço, contrato e prazo são sempre do Gabriel;
  - o número do chip e os segredos ficam fora do Git e da memória.

## Ferramenta de prospecção: fontes novas e próximos passos — 03/12/2026, noite (Claude)

- **Commits da ferramenta na `revisao-site`:**
  - `17cd190`: a busca no Brasil volta a achar clínicas (região pt-BR, nova tentativa em bloqueio, perfis de diretório); toda busca com zero resultado explica o porquê; o resumo da rodada mostra o estado real da aprovação.
  - `00569be`: fontes novas e 179 testes.
- **Regra das fontes da Meta:** os termos da Meta proíbem coleta automática. A ferramenta nunca abre sozinha páginas da Meta (Biblioteca de Anúncios, Instagram, Facebook).
  - **Anúncios:** na tela Buscar ficam os links prontos da Biblioteca para cada linha da rotação. O Gabriel cola `link do anúncio | destino | página | ativo desde`; a ferramenta mede o destino, e anúncio com destino fraco vira o lead mais quente.
  - **Instagram:** os perfis vêm do buscador e entram na coluna "Conferir à mão" do Funil. O Gabriel abre cada perfil e anota bio, link da bio, data do último post e seguidores.
  - **Maps:** parado até aprovação, porque a API Places é paga.
  - Duplicatas entre site, anúncio e Instagram são unidas.
- **Amostra ao vivo (estética, BH):** 8 sites analisados, 0 qualificados (5 só com problemas de aparência, 2 bons, 1 sem WhatsApp). 10 perfis do Instagram aguardam a conferência do Gabriel. Nenhum anúncio colado ainda.
- **Próximos passos do Gabriel:**
  1. 04/12: conferir os 10 perfis e colar anúncios a partir dos links da tela Buscar.
  2. 06–08/12, depois do aquecimento do chip: liberar o Brasil para WhatsApp nas Configurações e enviar as primeiras mensagens à mão.
  3. Antes de religar Ads: publicar o aviso inline da /clinicas (Codex, `617d73f`), migrar o 7717 para o WhatsApp Business e revisar o anúncio junto com a /clinicas.
- O ajuste do aviso de cookies **não está em produção**. Ainda nada foi enviado por WhatsApp.

## Revisão de consentimento — 03/12/2026

Leia [a revisão e os limites dos testes](docs/campanhas/clinicas/REVISAO-CONSENTIMENTO-2026-12-03.md). Ads consolidado: **13 cliques, 72 impressões, R$83,64 gastos, saldoR$16,36 dosR$100depositados; zero conversas confirmadas**. GA4 identifica apenas2sessões google/cpc em /clinicas; fluxo correto G-WRGB672YF4, sem alerta de diagnóstico. Tags carregam só após aceitar; aviso anterior esperava scroll/25s. Ajuste /clinicas: aviso inline ao entrar, sem cobrirCTA, mesma exigência de aceite. Build/lint/dois testes390/1440 passaram comIDsfictícios e redeGoogleinterceptada; isso não valida atribuição real nem explica quantitativamente toda discrepância. Capturas em docs/preview/consentimento-clinicas/. Versionamento autorizado na revisao-site, sem main/deploy. Não publicar build local de teste: produção deve reconstruir com variáveis reais.

## Passagem do Claude para o Codex — 02/12/2026, por volta das 23h45

O usuário vai continuar no Codex por limite de uso do Claude. Estado:
- **WhatsApp Business no chip de prospecção (Claro pré-pago) pronto em 02/12:**
  - nome "Gabriel Batista Digital", categoria "Serviços de marketing na internet", foto do site;
  - descrição "Sites, campanhas e atendimento para clínicas e negócios locais.";
  - região Montes Claros, MG, sem rua, e cobertura em km em vez de localização exata;
  - seg–sex 9h–18h, e-mail comercial, site;
  - mensagem de ausência configurada no celular;
  - conectado ao app WhatsApp do Windows.

  O número fica só nas Configurações da ferramenta, fora do Git. Antes de prospectar: 3 a 5 dias de uso normal. Depois disso, na ferramenta: preencher o número, aprovar a rotação nova (commit `60732d2`) e liberar o Brasil para WhatsApp. Ainda nada enviado por WhatsApp.
- **7717 continua WhatsApp comum** (site, botão do anúncio e conversão do Google Ads apontam para ele). Não trocar o contato do site para o chip de prospecção. Antes de religar anúncios, migrar o 7717 para o WhatsApp Business: o número é o mesmo, então os links continuam valendo; fazer backup antes.
- **Agente de IA da Meta no WhatsApp Business** (gratuito, liberação gradual; informações vindas de um vídeo, não verificadas):
  - no chip de prospecção, deixar desligado por enquanto, porque a primeira resposta a quem foi abordado tem que ser pessoal;
  - no 7717, depois da migração: responder só "conversas individuais, exceto contatos", desligar "usar conversas anteriores" (são conversas pessoais), nunca informar preço, prazo ou desconto e passar para o Gabriel quando perguntarem preço, prazo ou contrato, ou houver reclamação; sem promessa de resultado;
  - a fase 2 da ferramenta deve usar esse agente, e não construir um motor de respostas próprio;
  - oportunidade de serviço: configurar o agente da Meta para clínicas (base de conhecimento, regras dentro do CFM/CFO, agenda, passagem para a recepção) como porta de entrada da prospecção.
- **Campanha:** termina em 03/12. Não é preciso depositar os R$ 40 antes do fim. Depois, analisar no GA4 o comportamento dos 11 cliques e revisar o anúncio e a /clinicas antes de religar. Prospecção direta parece mais barata para os primeiros clientes.
- **Ferramenta:** o agente agendado `prospeccao-rodada` roda nos dias úteis às 9h, 13h e 17h. Até a rotação nova ser aprovada, ele só mede de novo a fila. Na amostra ao vivo de 40 sites, nenhum se qualificou na nota nova, porque as fontes que trazem dor forte (Biblioteca do Meta, Instagram, Maps) ainda não estão ligadas. Elas são a próxima etapa.

## Retomada de Ads e ferramentas — evidência até 02/12/2026

Leia [o registro atualizado](docs/campanhas/clinicas/RETOMADA-2026-12-02.md) antes de retomar Ads. Últimos dias mostrados somam **11 cliques, R$ 70,12 de gasto e nenhuma conversa recebida no WhatsApp final 7717**. Um evento Ads de clique no botão não virou contato confirmado. Depósitos totais **R$ 100**, saldo mostrado **R$ 29,88**; os R$ 40 restantes completariam o financiamento original de R$ 140 e ainda não foram comprovados como depositados. Encerramento previsto 03/12; sem ordem de prorrogar ou alterar campanha. Verificação: declarações concluídas, telefone em análise (3–5 dias úteis), prazo geral atualizado para 01/01/2027. Ferramentas MAGI/Higgsfield avaliadas apenas por materiais, sem compra ou geração própria validada. Preserve a continuidade de prospecção registrada abaixo pelo Claude.

## Estado mais recente — 29/11/2026

**Publicado em produção pelo Claude, por ordem do usuário ("Sim, publicar"), em 28/11/2026:** `45d41e8` (/clinicas com retrato compacto e projetos na primeira tela; banner de cookies depois da rolagem; grade de serviços da home), `a3c6dd6` (Sutil na direção "Gesso", recuperação em cinco fases) e `ca20c7a` (Aura com topo reenquadrado, texto maior, cena mais curta e questionário escuro). Detalhes no fim da seção da Sutil em `docs/DESIGN-SYSTEM.md`. A frase do handoff abaixo, "último commit 3c7add0 / retrato na landing", ficou desatualizada. As mudanças da /en (contato por e-mail, proposta escrita em USD) chegaram no commit `46cd3ac` do Codex. Por regra do usuário de 29/11, o Codex sempre faz commit e push para `revisao-site` quando atualiza o handoff. Desde 29/11, `ContactTracking` registra o clique em mailto como `email_click`, sem conversão Ads; a conversão segue só no WhatsApp. A /en com e-mail ainda não foi publicada em produção.

Leia primeiro [Retomada consolidada para Claude](docs/internacional/RETOMADA-2026-11-29.md). Esse registro prevalece sobre pendências antigas abaixo: Brasil com 13 impressões, zero cliques e gasto; CPC máximo de R$ 7 confirmado; diagnósticos de qualidade sem dados. Pesquisas EUA não validaram nicho barato com tráfego útil; prospecção personalizada em preparação, nenhuma mensagem enviada. PayPal permite invoice em USD; Santander adicionado e aguardando confirmação por dois microdepósitos em até 3 dias úteis. Oferta de US$ 750 é proposta, não preço aprovado. Alterações inglesas/documentos continuam locais, sem novo push/deploy.

## Ferramenta de prospecção (30/11/2026)

Fase 1 construída pelo Claude em `tools/prospeccao/` (README em português, `npm run prospeccao`, `npm run prospeccao:test`). Local, só em 127.0.0.1, PIN, nada é enviado sozinho, modo de ensaio ligado por padrão. Dados pessoais fora do repositório, em `%USERPROFILE%\GB-Digital\prospeccao` (workspace `gabriel`, 01/12/2026). Não usar AppData: o app Claude redireciona o AppData dos processos que abre e isso criou dois workspaces; foram unidos em 01/12. Publicado em `revisao-site` por ordem do usuário em 01/12/2026. API do Claude desligada até aprovação; preço continua fora. Fases 2 e 3 só no modelo de dados (`tools/prospeccao/ARQUITETURA.md`).

Atualização de 02/12/2026:
- `npm.cmd run prospeccao:rodada` roda uma rodada sem interface (busca, análise, nova medição e briefs; nunca envia).
- O agente agendado `prospeccao-rodada` (tarefa do app Claude no computador do usuário, não do repositório) roda nos dias úteis às 9h, 13h e 17h e escreve até 5 rascunhos por rodada.
- Tela **Funil** (CRM) com indicador de colunas fora da tela.
- Próximas etapas pedidas pelo usuário, nesta ordem:
  1. canal WhatsApp para o Brasil: link `wa.me` aberto à mão, a partir de um **chip separado** pré-pago Claro, que o usuário compra em 02/12. O 38 99826-7717 fica bloqueado para prospecção. Sem automação de WhatsApp Web;
  2. fontes Biblioteca do Meta (anunciantes com página fraca), Google Maps (só API Places, com aprovação) e Instagram (só leitura, sem DM automática);
  3. fechamento em um clique, a partir de pacotes pré-aprovados, com agenda, modelo de contrato e PayPal; o agente nunca fecha sozinho;
  4. agente do Google e do Meta Ads, que analisa e propõe; decidir após o fim do teste em 03/12.
- **02/12, por volta das 21h40, decisão do usuário: troca de alvo.** Limpeza residencial nos EUA é nicho fraco (ticket baixo, e o portfólio é de clínicas), e "melhorar site existente" é uma dor fraca.
  - Rotação nova **aguardando aprovação dele em Configurações**:
    - Brasil, pelo WhatsApp: clínicas de estética, odontologia, harmonização, cirurgia plástica e psicologia; BH e Montes Claros primeiro;
    - EUA, por e-mail: med spa, dentista estético e clínica odontológica em Raleigh, Charlotte, Austin e Tampa.
  - Nota nova: pesa mais "anuncia com página fraca ou só WhatsApp", "sem site" e "site quebrado", mais o valor do nicho; problemas de aparência pesam pouco.
  - Até a aprovação, a rodada só mede de novo a fila.
  - Pedido feito à sessão da ferramenta; conferir o commit dela.
  - Chip de prospecção: Claro pré-pago, cadastrado no WhatsApp Business em 02/12. O número fica só nas Configurações da ferramenta, fora do Git.
  - Nenhum e-mail enviado em 02/12; Clean Chicks segue como rascunho opcional.

Atualização da noite de 02/12/2026 (decisão do Gabriel, commit em `revisao-site`, sem push): limpeza residencial nos EUA saiu da rotação; rotação nova (Brasil/MG por WhatsApp para clínicas, capitais desligadas, EUA por e-mail para med spa e odontologia) **aguardando aprovação dele em Configurações**. Até aprovar, a rodada só mede de novo a fila. Nota 2: só dor muito alta ou alta qualifica (anúncio conferido à mão com destino fraco, sem site, SSL, link de agendamento quebrado, site abandonado, quebrado no celular, reputação forte com site fraco); detalhe cosmético nunca qualifica sozinho. Mensagens com ângulo da perda concreta. Rascunho do Clean Chicks intocado (envio opcional). Detalhes em `docs/ferramenta-prospeccao/ESPECIFICACAO.md`, seção 9.

# Continuidade do projeto

Leia `AGENTS.md` e depois **Ponto de retomada para Claude: serviços, site e campanha**, no início de `docs/DESIGN-SYSTEM.md`.

- Branch atual: `revisao-site`. Home brasileira e `/clinicas` ajustadas localmente para serviços e presença pessoal; mudanças e capturas incluídas no envio autorizado para `revisao-site`. Nenhum merge em main ou deploy de produção foi solicitado.
- Campanha já foi publicada pelo usuário. Conversão direta Ads foi testada no Tag Assistant. Os registros antigos de campanha não ativada e primeiro teste de medição pendente foram superados.
- Últimos resultados observados: quatro impressões, zero cliques/gasto em 27/11. CPC R$7 foi preenchido na tela correta; falta confirmação após Salvar. Não afirmar mudança efetivada ou operar conta sem evidência/autorização.
- Originais do Planejador preservados em `docs/campanhas/clinicas/pesquisa-2026-11-27/`. Não confundir cliques, conversas e vendas.
- Reutilize `.agents/product-marketing.md` e carregue somente skills pertinentes de `.agents/skills/`. Arquivos de skills não significam contas conectadas.
- Main é produção; publicação, push/merge e gastos novos dependem de instrução explícita. Preservar alterações existentes e a pasta de pesquisa de avatar fora do escopo.

Pedido para retomar: “Leia CLAUDE.md e o ponto de retomada no design system; revise os ajustes locais da home e /clinicas antes de continuar.”

## Preparação internacional e e-mail comercial

- Usuário aprovou preparar atendimento a americanos em inglês por e-mail e mensagens, sem ativar anúncios. Materiais: `docs/internacional/LEIA-ME.md`, `ATENDIMENTO-E-PROPOSTA.md` e `EMAIL-DOMINIO.md`.
- E-mail próprio separado solicitado. Sugestão `hello@gabrielbatistadigital.com.br`, ainda não criado. DNS público indicou NS Registro.br, sem resposta MX/TXT no raiz. Zoho gratuito é candidato, disponibilidade de data center deve ser confirmada no cadastro. Não contratar, apagar DNS do site ou publicar e-mail inexistente.
- Preço USD, região, recebimento e custos dos EUA ainda não aprovados; somente modelos/simulações internas. Nenhuma alteração na /en nesta etapa.
- Atualização da campanha por prints posteriores: CPC R$7 confirmado ao reabrir; 27/11 quatro impressões e 28/11 três, zero cliques/gasto. Duas palavras de frase adicionadas: criação para psicólogos pendente/em análise, landing page para clínicas não qualificada por baixo volume/em análise. Este registro supera a pendência antiga de confirmação de CPC.

## Revisão inglesa e recebimento adiado

- Gmail comercial criado: `gabrielbatista.digital@gmail.com`. Teste de envio/resposta adiado. Não há assinatura Zoho nem caixa hello no domínio.
- /en ajustada localmente: mailto principal com brief, processo por escrito e proposta USD sem preço fixado. Filmes/diagnóstico mantêm WhatsApp. Conferir `docs/internacional/PRECO-USD.md`. Sem formulário ou envio automático.
- Payoneer era a conta vinculada à ClickBank, acesso depende de recuperar número antigo. Usuário tem PayPal, sem MEI/CNPJ declarado, mas adiou nova configuração e verificação. Não criar outra conta nem contratar ou cobrar.
- Mudanças inglesas ainda sem novo commit/push/deploy.

## Mapeamento de aquisição EUA

Pesquisa pública em `docs/internacional/pesquisa-aquisicao/MAPEAMENTO.md`, fontes com trechos em fontes-publicas.json, nove sementes e planilha de comparação por município. Terapia é primeira hipótese de adequação; Raleigh/Austin/Tampa são recortes para pesquisa, não vencedores nem CPC baixo demonstrado. Volumes/CPC/concorrência Google/contatos interessados MISSING, dependem dos exports do Planejador. Sem gasto, prospecção ou contato com fornecedores.

## Correção de dados de aquisição EUA

Primeiros exports estavam com geografia misturada e/ou idioma Português, comprovado nos prints 08h02/08h04. Retirada a conclusão Raleigh+dental e a atribuição R$3,60–13,33 à cidade. Export 08h05 em pesquisa-aquisicao/raleigh-dental-080516.tsv enviado após ajuste de idioma, sem lances. Export não identifica filtros. Refazer comparação; não montar mídia sobre resultados iniciais.
