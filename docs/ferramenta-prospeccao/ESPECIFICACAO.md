# Ferramenta de prospecção e atendimento: design, segurança e garantias (30/11/2026)

Especificação pedida pelo usuário para a ferramenta do cartão "Ferramenta de prospecção e atendimento multilíngue". Complementa o briefing do cartão e prevalece sobre ele em design, segurança e garantias. **Garantia aqui significa regra que o sistema impõe e um teste confere, não promessa de resultado.** Ninguém garante resposta de clientes nem entrega na caixa de entrada.

## 1. Princípio

É um **instrumento de trabalho**, não uma vitrine. O usuário abre, vê o que precisa dele hoje, aprova e fecha. Toda tela responde três perguntas:
- o que precisa de mim agora;
- por que a ferramenta sugere isso (prova);
- o que acontece se eu clicar.

Nada é enviado sem que isso esteja dito na tela.

## 2. Design system: sim, um próprio e pequeno

**Por que ter um:** a ferramenta vai virar produto para clínicas (white-label por empresa). Com tokens, cada empresa troca cor, logo e fonte sem mexer nos componentes. Também mantém a ferramenta coerente com a marca do usuário.

**Base, a marca Gabriel Batista Digital** (`app/editorial.module.css`):

| Token | Valor | Uso |
| --- | --- | --- |
| `--paper` | `#faf6ef` | fundo |
| `--ink` | `#514b47` | texto |
| `--soft` | `#716963` | texto secundário (conferir AA em cada fundo) |
| `--copper` | `#994b2b` | ação principal, foco |
| `--peach` | `#ffbc95` | destaque suave, seleção |

- **Cores de estado** sempre com rótulo e ícone, nunca só a cor: automático (verde-oliva), precisa de você (cobre), só você (vinho), bloqueado (grafite), erro (vermelho).
- **Tipografia:** a sans do site para interface. Números em fonte tabular, para medições e métricas alinharem.
- **Densidade:** confortável em tabelas e listas, porque é ferramenta de uso diário. Mínimo de 14 px no texto, alvos de 44 px.
- **Tema claro e escuro;** contraste AA medido (axe) nos dois.
- **Movimento:** só onde informa (chegada de resposta, progresso da análise), sempre respeitando o movimento reduzido.

**Componentes:**
- **Cartão de lead:** nome, cidade, nota, motivo da nota e estado.
- **Painel de prova:** captura no celular e no PC, medições (largura, posição do botão) com data e hora.
- **Editor de rascunho com prova por frase:** cada frase factual sublinhada; ao passar o mouse, mostra a medição ou captura que a sustenta. A frase sem prova aparece riscada em vermelho e não sai.
- **Lista de verificação do envio:** prova ✓, revisão de vícios de IA ✓, idioma ✓, linha de recusa ✓, endereço ✓, país liberado ✓, dentro do limite do dia ✓. O botão Aprovar só acende com tudo ✓.
- **Selo de nível:** "Automático", "Aprovação" ou "Só você", em toda mensagem e conversa.
- **Barra de ação fixa:** Aprovar / Editar / Descartar, com o atalho visível.
- **Fila "enviando em breve":** contagem regressiva com Cancelar.
- **Interruptor geral "Pausar tudo",** sempre visível no topo.

## 3. Telas

1. **Hoje:** o que precisa do usuário (aprovações, respostas, lembretes do dia), o limite diário usado (ex.: 2/3) e alertas.
2. **Buscar:** nicho, cidade/país e idioma. Leads com nota, motivo e o que foi descartado e por quê.
3. **Lead:** prova (capturas, medições, elogios das avaliações), rascunho com prova por frase, lista de verificação e histórico.
4. **Conversas:** cada conversa com o selo de nível, o idioma detectado e a resposta sugerida.
5. **Respostas aprovadas:** biblioteca por categoria e idioma, com o interruptor "liberar automático" por categoria. Mostra quantas vezes cada resposta foi usada e editada.
6. **Números:** envios, taxa de resposta e de "yes" por nicho, cidade, idioma e variante. Relatório semanal.
7. **Registro:** tudo o que saiu, quando, por qual regra e quem aprovou. Só se acrescenta; nada se apaga.
8. **Configurações:** empresa (workspace), limites, horários de silêncio, países liberados, assinatura e endereço (guardados fora do Git), conexões e botão de revogar.

## 4. Segurança

- **Só no computador:** o servidor escuta apenas `127.0.0.1`. A interface pede PIN ao abrir.
- **Credenciais:** a autorização do Gmail (OAuth) fica cifrada com a proteção do próprio Windows (DPAPI), nunca em texto. A ferramenta nunca vê nem guarda senha. Botão "Revogar acesso" em Configurações.
- **Permissões mínimas:** rascunho e leitura; envio só para o nível automático. Cada permissão é explicada na tela antes de o usuário autorizar.
- **Repositório público:** dados, endereço, tokens e leads ficam numa pasta fora do Git. Um teste falha se algo dessa pasta estiver no Git, e uma verificação antes do commit bloqueia e-mails, endereços e tokens no código.
- **IA:** recebe só o necessário (fatos do site público, idioma e modelo), nunca tokens, senhas ou o histórico completo. O texto final sempre passa pelas camadas de qualidade.
- **Cópia de segurança** cifrada dos dados locais, com restauração testada.
- **Para o produto de clínicas (LGPD):** cada empresa só vê os próprios dados. Consentimento e finalidade registrados, prazo de retenção, exportação e exclusão a pedido do titular, e papéis distintos (dono, recepção). Nada de dado de saúde em mensagem automática.

## 5. Garantias: regras impostas pelo sistema e cobertas por teste

| Regra | Como é imposta |
| --- | --- |
| Primeiro contato nunca sai sozinho | vira só rascunho no Gmail; o envio é sempre um clique do usuário |
| Preço, desconto, contrato, pagamento, garantia ou compromisso nunca são automáticos | classificador manda para "Só você"; na dúvida, sobe de nível, nunca desce |
| Nada de frase sem prova | o rascunho é bloqueado até a frase ganhar prova ou sair |
| Quem disse "no" nunca mais recebe nada | lista de supressão permanente, conferida no envio |
| Limite diário | teto rígido; sem exceção pela interface |
| País sem regra conferida | bloqueado |
| Automático pode ser desfeito | fica alguns minutos na fila "enviando em breve" com Cancelar |
| Pausa automática por risco | muitas devoluções, reclamação de spam, autorização expirada ou erro repetido pausam tudo e avisam |
| Modo de ensaio | ao instalar e a cada regra nova, a ferramenta mostra o que faria, sem enviar |
| Tudo auditável | registro só de acréscimo, com regra, horário e aprovação |

## 6. Acompanhamento

- **Resumo diário** na tela Hoje (opcional por e-mail para o próprio usuário): pendências, respostas novas e lembretes vencendo.
- **Relatório semanal:** envios, respostas, "yes", melhor nicho/cidade/variante e o que foi descartado.
- **Alertas:** resposta que precisa do usuário, autorização expirando, pausa automática, taxa de devolução alta, envio fora do horário bloqueado.
- **Saúde da entrega:** devoluções, respostas automáticas e ausência de respostas por domínio. É um indicador, não uma prova de inbox.
- **Qualidade dos textos:** quantas edições o usuário faz por rascunho. Se sobe, os modelos precisam de ajuste.

## 7. O que fica de fora até ser decidido

- Preço na mensagem ou na proposta (US$ 750 não aprovado).
- API paga de IA (desligada até aprovação).
- Prospecção na União Europeia (regras a conferir).
- Domínio próprio de envio (só a documentação, sem mexer em DNS).
- Venda para clínicas (só depois de a ferramenta funcionar no uso do próprio usuário).

## 8. Canal WhatsApp (Brasil), 02/12/2026

Pedido do usuário depois de ativar o chip de prospecção (Claro pré-pago, SIM 2). Construído em `tools/prospeccao/` (detalhes em `ARQUITETURA.md` e no README).

| Regra | Como é imposta |
| --- | --- |
| Nunca envia sozinho | "Enviar" é um link `wa.me` que o usuário abre e envia à mão; sem automação do WhatsApp Web, sem bibliotecas não oficiais, sem mensagem fria pela API oficial |
| Número principal nunca prospecta | o número do site e da conversão do Google Ads é recusado como chip, em Configurações e na lista de verificação |
| Chip certo | celular brasileiro com 9 dígitos; com 8 dígitos a ferramenta pede o número exato que o WhatsApp Business mostra |
| Número do lead só público e com prova | link wa.me ou número ao lado de "WhatsApp" no site; onde foi achado fica guardado, com recorte, e precisa de "Conferi na captura" |
| País com regra própria do canal | Brasil conferido sob a LGPD (número comercial público, fonte registrada, identificação pelo nome, linha de recusa); União Europeia a conferir |
| Limite separado | 5 por dia no começo, teto 20, independente do e-mail |
| Recusa permanente | "não" ou spam põe o número na lista de recusa; ele nunca mais recebe nada |
| Fora do repositório | o número do chip fica cifrado na pasta de dados; a verificação antes do commit bloqueia celular brasileiro no código |

## 9. Rotação proposta, nota 2 e ângulo da perda, 02/12/2026

Decisão do Gabriel, construída na noite de 02/12 (commit em `revisao-site`, sem push).

- **Rotação.** Limpeza residencial nos EUA saiu da rotação ativa (leads e histórico ficam). Proposta aguardando aprovação em Configurações, com um clique: Brasil · Minas Gerais por WhatsApp (clínica de estética, dentista, harmonização facial, cirurgia plástica, psicologia; Belo Horizonte, Montes Claros, Uberlândia, Juiz de Fora, Contagem), Brasil · capitais (SP, RJ, Curitiba, Brasília, Goiânia; desligado) e EUA por e-mail (med spa, cosmetic dentist, dental clinic; Raleigh, Charlotte, Austin, Tampa). Cada bloco mostra o canal e a situação da regra do país; o Brasil segue bloqueado para envio até o número de prospecção e a liberação. Até a aprovação, a rodada só mede de novo a fila.
- **Nota 2.** Dor forte primeiro; só dor muito alta ou alta qualifica. Pesos e motivos na tela do lead e em `tools/prospeccao/ARQUITETURA.md`.
- **Sinais novos.** Sem site (link na bio, wa.me), certificado inválido, link de agendamento quebrado (404/410), site abandonado (© 4+ anos com outro problema), fora do ar. Anúncio: conferido à mão na Biblioteca de Anúncios do Meta ou na Transparência do Google, com o link de onde foi visto; nada é lido dessas páginas automaticamente até os termos serem conferidos. Google Maps sem site fica para a API Places, com aprovação; Instagram fica para a etapa de fontes (só leitura).
- **Mensagens.** Ângulo da perda concreta, só com prova; clínicas com linguagem de agendar, sem promessa de resultado, antes e depois ou registro profissional. WhatsApp: um fato só, origem do número e linha de recusa.
- **Formulário que dá erro** não é testado: testar exigiria enviar um formulário a terceiros.

## 10. Fontes novas: anúncios, Instagram e Maps, 03/12/2026

Pedido do Gabriel em 03/12, depois da amostra ao vivo em BH (22 encontrados, 8 analisados, 0 qualificados): a dor forte só aparece por estas fontes. Detalhe técnico em `tools/prospeccao/ARQUITETURA.md`, seção "Fontes".

- **Termos.** O Meta proíbe coleta automatizada sem permissão escrita (robots.txt do facebook.com e Termos de Coleta Automatizada, conferidos em 03/12). A API oficial da Biblioteca não cobre anúncio comercial no Brasil. Então a ferramenta nunca abre Biblioteca, Instagram, Facebook nem wa.me; o Gabriel abre e cola, e o que ele cola vira prova.
- **Anúncios (Biblioteca do Meta).** Em Buscar, links prontos por linha da rotação e uma caixa: uma linha por anúncio (`link do anúncio | destino | nome da página | ativo desde`). O destino é medido como qualquer site (não abre, agendar com erro, não se ajusta ao celular, sem botão de pedido); WhatsApp, Instagram, Facebook e link na bio contam como "sem site próprio". "Anuncia + destino fraco" é o sinal mais forte da nota. A captura do anúncio fica na própria Biblioteca (link "onde vi"); a do destino, na ferramenta.
- **Instagram (só leitura).** Perfis vêm do buscador (`site:instagram.com` + nicho + cidade), com seguidores e publicações do trecho do resultado (a fonte do número fica anotada). Cada perfil vai para a coluna "Conferir à mão" do Funil; o Gabriel abre o perfil no navegador dele (sem login automático, DM, seguir ou curtir) e anota bio, link da bio, última publicação, seguidores e se a bio chama para agendar. Com site próprio na bio, o site é medido; sem site, vale "sem site próprio" com o WhatsApp da bio e de onde ele veio.
- **Google Maps.** Não iniciado: só pela API Places oficial, com chave e faturamento, depois da aprovação do Gabriel.
- **Sem duplicar.** Site, anúncio e perfil do mesmo negócio (mesmo domínio, mesmo WhatsApp, mesmo perfil) viram um lead só. O Funil mostra a fonte de cada cartão.
- **Rotação.** Fontes por linha (sétima coluna: `busca+instagram`); Maps e anúncios são recusados na rotação com o motivo. O resumo da rodada lista os perfis para conferir e o link da Biblioteca da linha.
- **Prioridade "sem site" no Brasil (decisão do Gabriel, 04/12/2026).** O buscador de sites só traz quem já tem site; quem não tem está no Instagram e nos anúncios. Então, no Brasil:
  - linha da rotação sem fontes próprias = `instagram+busca` (EUA continuam busca + Expertise);
  - o Instagram roda antes dos sites; na tela Buscar ele vem marcado quando o país é Brasil, e a Expertise só nos EUA;
  - entre os resultados do buscador, quem não tem site próprio (perfil de diretório só com WhatsApp, link na bio) ocupa as vagas antes dos sites;
  - o buscador de sites continua, em segundo plano: só qualifica site com problema grave.
- **Trabalhar sem o Gabriel, até o último clique (04/12/2026).**
  - A rodada escreve os rascunhos pelo modelo (sem IA, sem tokens), no lugar dos briefs para o Claude Code. O Claude Code fica opcional, na tela do lead.
  - Primeiro contato pelo WhatsApp em sequência (`docs/SISTEMA-COMERCIAL.md`): elogio escrito pelo Gabriel e pergunta agora; dor com prova e solução só depois da resposta.
  - Tela **Fila do dia**: enviar, aprovar (com o campo do elogio), escrever e conferir perfis, em ordem de nota; cerca de 1 minuto por lead.
  - O envio frio continua manual: automação do WhatsApp (Web ou cliente não oficial) bane o número, e a API oficial não permite mensagem fria.