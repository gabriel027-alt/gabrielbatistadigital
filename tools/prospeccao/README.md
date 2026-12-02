# Ferramenta de prospecção e resposta (fase 1)

Ferramenta local para achar pequenas empresas com site fraco no celular, provar o que foi visto e preparar um primeiro e-mail honesto, em en, es, pt-BR ou pt-PT. **Ela não envia nada sozinha.** Você aprova, copia o texto e envia pelo Gmail.

Especificação: [`docs/ferramenta-prospeccao/ESPECIFICACAO.md`](../../docs/ferramenta-prospeccao/ESPECIFICACAO.md). Arquitetura e modelo de dados (inclui fases 2 e 3): [`ARQUITETURA.md`](ARQUITETURA.md).

## Abrir

Na raiz do repositório:

```powershell
npm run prospeccao
```

Se o PowerShell disser que a execução de scripts está desabilitada (`npm.ps1 não pode ser carregado`), use `npm.cmd run prospeccao`: é o mesmo comando, sem mexer na política de segurança do Windows.

Abre `http://127.0.0.1:4317/` no navegador. Se a ferramenta já estiver aberta, o comando só abre o navegador nela. No primeiro acesso, crie um PIN de 6 a 12 números. Depois, em **Configurações → Assinatura e endereço**, preencha o e-mail do remetente e o endereço postal (exigido nos EUA). Sem isso, nenhum e-mail pode ser aprovado.

Requisitos: Node 22+, `npm install` já feito na raiz (usa `playwright-core` e `axe-core` de lá) e o Google Chrome instalado. Outro caminho do Chrome: variável `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Como se usa (um dia normal)

1. **Hoje** mostra o que precisa de você: rascunhos para revisar, a fila "enviando em breve", quem não respondeu há uma semana e o limite do dia (ex.: 1/3).
   **Funil** mostra todos os leads por etapa (Analisado → Aprovado → Enviado → Respondeu → Lembrete devido → Encerrado; Proposta, Fechado e Cliente "em breve"), com dias na etapa e a próxima ação. Filtros por canal, nicho, cidade, idioma e "só o que precisa de mim". Não há arrastar: um cartão só muda de etapa pelas ações da tela do lead, e "Aprovar" só aparece no cartão quando a lista de verificação inteira passa.
2. **Buscar**: nicho, cidade, estado e país. A ferramenta consulta o DuckDuckGo e a lista da Expertise.com (ou os sites que você colar), tira diretórios e franquias, abre cada site no PC e num celular de 375 px, mede e guarda capturas. Site bom e site sem e-mail ficam de fora, com o motivo.
3. **Lead**: a prova (capturas, medições, ano de fundação, avaliações) e a nota com o motivo de cada ponto. Para escrever:
   - **Pedir ao Claude Code** (padrão, na sua assinatura): a ferramenta grava um brief só com fatos do site e mostra uma instrução para colar no Claude Code. Quando ele salvar a resposta, clique em **Importar resposta**.
   - **Modelo por lacunas**: frases prontas por idioma, só com as provas que existem. Serve de reserva.
   - **API do Claude**: desligada até você aprovar (custa por uso).
   - **Confira cada achado na captura.** Cada achado vem com o recorte da tela que o mostra. Olhe e clique em **Conferi na captura**. A ferramenta prova que a frase bate com a medição; só você garante que a medição está certa. Sem isso, Aprovar não acende.
   - **Confira o nome da empresa.** O título da página quase nunca é o nome. A ferramenta tenta a lista do diretório, o schema.org, o `og:site_name` e o logo; se não tiver certeza, usa saudação neutra ("Hi there,") e pede para você confirmar o nome.
4. O rascunho aparece com **prova por frase**: frase sublinhada tem prova (passe o mouse para ver a medição ou a captura); frase riscada em vermelho não tem e não sai.
5. A **lista de verificação** precisa ficar toda ✓ (prova, vícios de IA, idioma, linha de recusa, endereço, país liberado, limite do dia, lista de recusa, nível). Só então **Aprovar** acende. Atalhos: **A** aprovar, **E** editar, **D** descartar.
6. Aprovar **não envia**: agenda um lembrete para a manhã de lá (ex.: 08:30 em Raleigh = 10:30 em Brasília) e mostra o texto pronto para copiar. Envie pelo Gmail e clique em **Já enviei**.
7. Quando a pessoa responder, registre no lead: "yes", "no", outra coisa, devolvido ou spam. **"no" entra na lista de recusa para sempre.** Duas devoluções em 7 dias ou uma reclamação de spam pausam tudo.

**Modo de ensaio** vem ligado: aprovar só registra o que faria. Desligue em Configurações quando quiser usar de verdade. Liberar um país novo religa o ensaio. **Pausar tudo** fica sempre no topo.

## WhatsApp (Brasil)

1. Em **Configurações**, preencha **Número de prospecção (WhatsApp Business)**: o chip separado, exatamente como o WhatsApp Business mostra, com o 9. A ferramenta recusa número com 8 dígitos depois do DDD (o gerenciador do chip às vezes mostra assim) e recusa o número principal do site. Ele fica cifrado, fora do Git.
2. Ainda em Configurações, marque **Brasil** em "Países liberados para WhatsApp" (regra da LGPD registrada) e confira o limite próprio: **5 por dia** no começo, separado do e-mail. Liberar um país religa o modo de ensaio.
3. Em **Buscar**, escolha o canal **WhatsApp** (ou ponha `whatsapp` como canal numa linha da rotação). Só entra lead com WhatsApp **público** no site (link wa.me ou número ao lado da palavra "WhatsApp"), e a ferramenta guarda onde achou, com recorte. Confira esse recorte com "Conferi na captura".
4. A mensagem sai em pt-BR, curta, citando o achado real, com seu nome e a linha de recusa.
5. Aprovar não envia: mostra o link **wa.me** com o texto pronto. Abra no **WhatsApp Business do chip** (nunca no número principal), confira e toque em enviar. Depois, **Já enviei**.

Nada de automação do WhatsApp Web, bibliotecas não oficiais ou mensagem fria pela API oficial: isso bane o número. Quem responder "não" vai para a lista de recusa pelo número e nunca mais recebe nada.

## O que a ferramenta garante (regra imposta + teste)

| Regra | Teste |
| --- | --- |
| Primeiro contato nunca sai sozinho (fase 1 não envia nada) | `checklist.test.js` |
| Frase factual sem prova bloqueia; afirmação exige a prova certa; número tem de estar na prova | `prova.test.js` |
| Texto passa pelas 6 camadas: prova, copywriting, humanizer, guia do idioma, exemplos de ouro, suas edições | `ouro.test.js` |
| Os três e-mails aprovados de 29–30/11 passam; sem as provas, são bloqueados | `ouro.test.js` |
| Aprovar só com a lista toda ✓, conferida de novo no servidor | `checklist.test.js`, `interface.test.js` |
| Quem disse "no" nunca mais recebe (por e-mail e por domínio) | `regras.test.js` |
| País sem regra conferida fica bloqueado (só EUA conferido) | `regras.test.js` |
| Limite diário rígido (padrão 3, teto 10) | `regras.test.js` |
| Pausa automática por devoluções ou spam | `regras.test.js` |
| Análise no PC e em 375x812 com capturas; site bom, sem e-mail, franquia e fora do ar descartados | `analise.test.js` |
| Só problema que aparece na tela vira achado: botão, formulário ou calculadora na primeira tela contam como pedido; viewport de largura fixa que não reduz a página não é problema; popup e chat são achado próprio | `regressao.test.js` |
| Regressão com réplicas dos sites checados à mão (3 de Charlotte com falsos achados corrigidos, 3 de Raleigh dos e-mails de ouro) | `regressao.test.js` |
| Cada achado tem recorte da captura; Aprovar exige "Conferi na captura" e nome da empresa confiável | `checklist.test.js`, `regressao.test.js` |
| Nota transparente; franquias e diretórios fora | `busca.test.js` |
| Servidor só em 127.0.0.1, PIN, proteção de Host/Origin/CSRF | `interface.test.js` |
| Dados fora do Git; código sem e-mail, endereço ou token | `seguranca.test.js` |
| Cópia cifrada restaura igual; frase errada e adulteração falham | `seguranca.test.js` |
| Registro só de acréscimo (cadeia de hash) | `seguranca.test.js` |
| Contraste AA (axe) nas telas principais, tema claro e escuro | `axe.test.js` |
| WhatsApp: número principal nunca prospecta; chip validado (9 dígitos); limite próprio de 5/dia; só país com regra do canal (Brasil, LGPD); número do lead com prova de onde foi achado; "envio" é só o link wa.me; "não" suprime o número | `whatsapp.test.js` |
| Celular brasileiro escrito no código é bloqueado antes do commit | `whatsapp.test.js`, `seguranca.test.js` |

Rodar tudo (cerca de 1 a 2 minutos, abre o Chrome sem janela):

```powershell
npm run prospeccao:test
```

## Dados e segurança

- Tudo o que é seu (leads, provas, capturas, registro, lista de recusa, PIN, endereço) fica **fora do repositório**, em `C:\Users\<você>\GB-Digital\prospeccao` no Windows (fora do AppData de propósito: o app Claude redireciona o AppData dos programas que ele abre, o que criava dois workspaces) (em outros sistemas, `tools/prospeccao/.dados/`, ignorada pelo Git). A pasta não muda quando você troca de branch ou de cópia do repositório. Outro lugar: variável `PROSPECCAO_DADOS`.
- Endereço postal e e-mail do remetente ficam cifrados com a proteção do Windows (DPAPI). Só entram no texto na hora de copiar.
- A IA recebe só fatos do site público, idioma e modelo. Nunca senha, token, endereço ou histórico completo.
- Verificação antes do commit (bloqueia e-mails, endereços e tokens no código da ferramenta):

```powershell
npm run prospeccao:hook
```

- Cópia cifrada (pede uma frase; guarde-a):

```powershell
npm run prospeccao:backup
```

Restaurar numa pasta nova: `npm run prospeccao:restaurar -- <arquivo.backup> <pasta-nova>`. O endereço cifrado com DPAPI só abre nesta conta do Windows; em outro computador, digite de novo.

## White-label (produto para clínicas, depois)

Cada empresa é um workspace em `.dados/workspaces/<id>/` com tema (tokens claro/escuro), regras, textos por idioma, lista de recusa, registro e métricas próprios. Modelo sem dados pessoais em `modelos/workspace-gabriel/`. Abrir outro workspace: `PROSPECCAO_WORKSPACE=<id>`.

## Fora desta fase

Gmail (OAuth com rascunho e leitura), conversas com os três níveis, biblioteca de respostas aprovadas, sim/esboço para quem disse "yes", funil de negócios, domínio de envio, WhatsApp no Brasil e relatório mensal. O modelo de dados está em `ARQUITETURA.md`. Preço (US$ 750 não aprovado), API paga e prospecção na União Europeia continuam bloqueados até decisão.
