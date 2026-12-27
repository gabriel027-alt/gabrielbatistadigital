# Plano de encerramento (kit de emergência)

Para o dia em que o Gabriel precisar parar, por um motivo bom ou ruim, sem deixar cliente sem página, sem número ou sem resposta.

**Este arquivo é o modelo e fica no Git, sem nenhum dado.** A versão preenchida (clientes, contatos, onde está cada acesso) fica **fora do Git**, em `%USERPROFILE%\GB-Digital\encerramento\`, com uma cópia impressa em casa e outra com a pessoa de confiança. Nunca escrever senha ou token na versão preenchida: ela diz só **onde** estão.

---

## 1. Regras que fazem a saída ser simples (valem desde o primeiro cliente)

1. **Tudo do cliente no nome do cliente:** domínio, hospedagem, chip, conta do WhatsApp Business, Gerenciador de Negócios da Meta, perfil do Google, conta de anúncio. O Gabriel entra só como administrador ou parceiro.
2. **Contrato com aviso de 30 dias e cláusula de entrega na saída** (`CONTRATO-PAGINA-CLINICA.md`, `CONTRATO-ATENDENTE-WHATSAPP.md`).
3. **Sem compromisso anual e sem dívida** no negócio: assinaturas mês a mês, nada de empréstimo nem equipamento parcelado por causa dele.
4. **Teto de clientes de mensalidade** (uns 10 a 12 de atendente), para a carga nunca prender.
5. **Esta pasta atualizada** a cada cliente novo ou encerrado.

## 2. A pessoa de confiança

- Uma pessoa (família ou amigo próximo) que sabe que este plano existe e onde ele está. Nome e contato: só na versão preenchida.
- **Acesso de emergência às senhas:** usar um gerenciador de senhas com acesso de emergência (a pessoa pede acesso e, se o Gabriel não recusar em alguns dias, ela entra).
- **Google:** configurar o "Gerenciador de contas inativas" da conta Google do negócio, apontando para essa pessoa.
- **Parceiro que assume os clientes:** uma agência ou profissional combinado antes (por exemplo, a do Oliveira), que pode continuar os atendimentos e as páginas. Nome e contato: só na versão preenchida.

## 3. Lista de clientes (preencher fora do Git)

Para cada cliente:

| Cliente | O que tem | Onde está (conta e em nome de quem) | Contato do dono | Pendência (sinal, entrega, mensalidade) |
|---|---|---|---|---|
| [nome] | página / atendente / acompanhamento | [hospedagem, domínio, BM da Meta, chip] | [WhatsApp] | [o que falta] |

## 4. Se for de repente (doença, acidente, pior): passo a passo para a pessoa de confiança

1. **Avisar cada cliente** com a mensagem do item 6, pelo WhatsApp ou e-mail do dono.
2. **Desligar o atendente** de quem tiver:
   - no notebook, no Agendador de Tarefas do Windows, desativar a tarefa "GB Prospeccao - Agente que responde";
   - se o atendente estiver num servidor, o parceiro desliga lá.
   O número continua do cliente e a equipe dele passa a responder.
3. **Retirar os acessos do Gabriel** das contas dos clientes (ou pedir ao cliente que retire), depois de devolver o que estiver com ele.
4. **Devolver sinais** de páginas que não foram entregues (o contrato manda devolver).
5. **Passar ao parceiro** os clientes que quiserem continuar.
6. **Cancelar as assinaturas** do item 7.
7. **Avisar quem tem dados** (LGPD): apagar os dados de leads e clientes do notebook em até 30 dias, ou entregar ao parceiro se o cliente continuar com ele.

## 5. Se for por escolha (emprego, outro projeto, venda da carteira)

1. **Decidir:** encerrar, passar ao parceiro ou vender a carteira de mensalidades (uma agência paga por clientes com contrato limpo e contas no nome deles).
2. **Avisar os clientes com 30 dias**, com a data e quem assume (ou que o serviço termina).
3. **Terminar o que está em andamento** ou devolver o sinal.
4. **Entregar acessos, arquivos e roteiros**; retirar os próprios acessos.
5. **Parar a prospecção:** desativar as tarefas do Windows ("GB Prospeccao - …") e as tarefas agendadas do app Claude; sem novas primeiras mensagens.
6. **Cancelar as assinaturas** (item 7) e o chip de prospecção, quando não houver mais conversa aberta.
7. **Impostos:** declarar o que recebeu. Se houver ME, falar com o contador para a baixa (tem trâmite, mas não é prisão).
8. **Dados:** apagar o workspace da ferramenta (`%USERPROFILE%\GB-Digital\prospeccao`) depois de entregar o que for de cada cliente. O repositório público não tem dado pessoal e pode ser arquivado.

## 6. Mensagem de aviso aos clientes (modelo)

> Oi, [nome]! Aqui é [Gabriel / nome da pessoa, em nome do Gabriel]. Preciso te avisar que vou encerrar o atendimento [a partir de data / por um motivo de saúde]. Fica tudo no seu nome: [página no ar / o número continua seu]. [O atendente automático será desligado em data, e a sua equipe volta a responder normalmente.] [Se quiser continuar, o(a) [parceiro] pode assumir: contato.] Qualquer dúvida, me chama.

## 7. Custos a cancelar (preencher com os atuais)

| Serviço | Para que serve | Como cancelar |
|---|---|---|
| [assinatura de IA] | criação e ferramenta | na conta, plano mensal |
| [chip de prospecção / chip do agente] | WhatsApp | parar a recarga |
| [servidor, se houver] | atendentes dos clientes | painel do provedor, depois de migrar ou desligar |
| [cartão na Meta] | cobrança das mensagens do número do Gabriel | WhatsApp Manager → Pagamentos |
| [domínio do site] | site gabrielbatistadigital | registro, renovação automática desligada |
