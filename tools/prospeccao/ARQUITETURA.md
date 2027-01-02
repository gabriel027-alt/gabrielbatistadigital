# Arquitetura e modelo de dados

Ferramenta local de prospecção e resposta. Node 22+ puro, sem framework e sem dependência nova: usa `playwright-core` e `axe-core`, que já estão no `node_modules` da raiz do repositório.

## Camadas

```
iniciar.js / cli.js            ponto de entrada (um comando)
interface/                     servidor HTTP em 127.0.0.1, páginas renderizadas no servidor, CSS com tokens
nucleo/                        caminhos, armazenamento JSON atômico, registro só de acréscimo, workspaces
seguranca/                     PIN, sessão, DPAPI, cópia cifrada, verificação de segredos antes do commit
regras/                        países, limite diário, supressão, nível, agenda, pausa, lista de verificação
busca/                         fontes públicas (DuckDuckGo HTML, Expertise.com, URLs coladas), franquias, sinais, nota
analise/                       Playwright no PC e em 375x812, medições, capturas, achados com prova
escrita/                       brief por lead, escritores (modelo por lacunas, Claude Code, API desligada)
qualidade/                     prova por frase, copywriting, humanizer, guia por idioma, exemplos de ouro, aprendizado
metricas/                      números por nicho/cidade/idioma/variante e resumo semanal
modelos/                       workspace-modelo sem dados pessoais (tema, regras, textos por idioma)
```

## Workspaces (white-label)

Cada empresa é uma pasta em `<dados>/workspaces/<id>/`. Nada é compartilhado entre workspaces: tema, regras, textos, biblioteca de respostas, leads, registro e métricas ficam dentro da pasta da empresa. O servidor abre um workspace por vez; a troca exige PIN de novo. O modelo `modelos/workspace-gabriel/` é copiado na primeira execução.

`<dados>` é `%USERPROFILE%\GB-Digital\prospeccao` no Windows (fora do AppData, que apps empacotados redirecionam), `tools/prospeccao/.dados/` (ignorada pelo Git) nos outros sistemas, ou o caminho em `PROSPECCAO_DADOS`. Um teste falha se qualquer arquivo dessa pasta estiver no Git.

## Modelo de dados

Todos os registros têm `id`, `criadoEm` e `atualizadoEm` (ISO 8601, UTC). Datas exibidas no fuso do workspace.

### Fase 1 (construída)

| Coleção | Arquivo | Campos principais |
| --- | --- | --- |
| workspace | `workspace.json` | `nome`, `fuso`, `idiomaInterface`, `tema` (tokens claro/escuro), `regras` (`limiteDiario`, `ensaio`, `pausado`, `pausaMotivo`, `horarioSilencio`, `paisesLiberados`, `janelaEnvio`), `remetente` (`nome`, `email`), `ia` (`escritorPadrao`, `apiAprovada`) |
| privado | `privado.dpapi` | endereço postal e assinatura, cifrados com DPAPI do Windows |
| segurança | `seguranca.json` | hash scrypt do PIN, sal, tentativas |
| leads | `leads.json` | `empresa`, `empresaFonte` (lista do diretório, schema.org, og:site_name, logo, título), `empresaConfianca` (`alta`, `media`, `baixa`), `empresaConferida`, `site`, `dominio`, `cidade`, `regiao`, `pais`, `idioma`, `nicho`, `emails[]`, `contatoNome`, `fonte`, `sinais` (`avaliacoes`, `notaMedia`, `anunciaGoogle`, `contratando`, `anosNoMercado`, `franquia`), `nota`, `motivos[]`, `estado`, `descarte` (`motivo`, `detalhe`), `analiseId`, `rascunhoId`, `resultado` |
| buscas | `buscas.json` | `nicho`, `cidade`, `regiao`, `pais`, `idioma`, `fontes[]`, `encontrados`, `descartados[]` (com motivo), `leadIds[]` |
| análises | `analises.json` | `leadId`, `url`, `urlFinal`, `data`, `medicoes` (`pc`, `celular`), `capturas[]`, `achados[]`, `veredito` (`abordar`, `motivo`) |
| provas | `provas.json` | `leadId`, `codigo` (achado), `tipo` (`medicao`, `captura`, `texto-site`, `avaliacao`, `sinal`), `rotulo`, `valor`, `url`, `captura` (recorte que mostra o achado), `conferida`, `conferidaEm`, `data` |
| rascunhos | `rascunhos.json` | `leadId`, `idioma`, `variante` (A/B), `escritor`, `assunto`, `frases[]` (`texto`, `tipo`, `provaIds[]`), `qualidade` (resultado por camada), `nivel`, `estado`, `versoes[]`, `edicoes` |
| fila | `fila.json` | `rascunhoId`, `leadId`, `agendadoPara` (UTC), `fusoDestino`, `estado` (`agendado`, `cancelado`, `enviado`), `aprovadoPor`, `ensaio` |
| supressão | `supressao.jsonl` | `valor` (e-mail ou domínio), `motivo`, `data`; só acréscimo, nunca se remove |
| registro | `registro.jsonl` | `seq`, `data`, `acao`, `regra`, `ator`, `alvo`, `detalhe`, `hashAnterior`, `hash`; cadeia de hash, só acréscimo |
| aprendizado | `aprendizado.json` | substituições de frase feitas pelo usuário, contagem por idioma |

### Fases 2 e 3 (só modelo; não construído)

| Coleção | Campos principais |
| --- | --- |
| `conexoes.json` | `provedor` (`gmail`), `escopos[]` (`gmail.compose`, `gmail.readonly`; `gmail.send` só se houver categoria automática liberada), `tokenCifrado` (DPAPI), `expiraEm`, `revogadoEm` |
| `conversas.json` | `leadId`, `threadId`, `idiomaDetectado`, `nivel` (`automatico`, `aprovacao`, `so-voce`), `estado`, `ultimaMensagemEm` |
| `mensagens.json` | `conversaId`, `direcao`, `de`, `assunto`, `resumo`, `categoria`, `classificacao` (nível e motivo), `respostaSugeridaId` |
| `respostas-aprovadas.json` | `categoria`, `idioma`, `texto`, `nivel`, `autoLiberado` (por categoria), `usos`, `edicoes`, `aprovadaEm` |
| `negocios.json` | `leadId`, `etapa` (`yes`, `esboco-enviado`, `proposta`, `fechado`, `perdido`), `valor` (vazio até a oferta ser aprovada), `proximosPassos` |
| `entregas.json` | `negocioId`, `tipo` (`antes-depois`, `esboco`, `relatorio-mensal`), `arquivo`, `enviadoEm` |
| `dominio-envio.json` | `dominio`, `spf`, `dkim`, `dmarc` (só documentação, sem mexer em DNS) |
| `whatsapp-leads.json` | Brasil, fase 3: `origem`, `consentimento`, `finalidade`, `retencaoAte` |

Regras de nível (já implementadas em `regras/nivel.js` e usadas no rascunho): preço, desconto, contrato, pagamento, garantia ou compromisso → **Só você**; dúvida sobe de nível, nunca desce; primeiro contato é sempre **Aprovação**.

LGPD para o produto de clínicas: cada workspace tem dados isolados; `consentimento`, `finalidade` e `retencaoAte` ficam no registro do titular; exportação e exclusão a pedido entram no registro; papéis `dono` e `recepcao` (fase 3).

## Canais

| Canal | Contato exigido | Envio | Limite | Países |
| --- | --- | --- | --- | --- |
| `email` | e-mail público do site | o usuário envia pelo Gmail comercial | `limiteDiario` (3, teto 10) | `paisesLiberados` (EUA, CAN-SPAM) |
| `whatsapp` | WhatsApp público do site, com prova `whatsapp-publico` (número, onde: cabeçalho, rodapé, botão flutuante, página de contato; link ou texto) | link `wa.me` aberto e enviado à mão no WhatsApp Business do chip de prospecção | `limiteDiarioWhatsapp` (5, teto 20) | `paisesLiberadosWhatsapp` (Brasil, LGPD) |

Campos: `lead.canal`, `lead.whatsapp` (`numero`, `onde`, `origem`, `href`), `rascunho.canal` (WhatsApp sem assunto e sem endereço postal), `fila.canal`, `privado.numeroProspeccao` (cifrado). O número principal (`NUMERO_PRINCIPAL` em `regras/whatsapp.js`) é recusado como chip. Supressão por telefone: `tel:55DDNNNNNNNNN`. Futuro: respostas recebidas pela Cloud API oficial, só para quem escreveu primeiro e dentro de 24 h, com os mesmos três níveis.

## Análise: o que vira achado

Só problema que aparece na página renderizada (Chrome, 375x812, identificação de celular, depois de a página assentar):

| Achado | Severidade | Quando |
| --- | --- | --- |
| `sem-site` | 3 (muito alta) | o endereço achado é Linktree/link na bio, wa.me, Instagram ou Facebook (`plataformaSemSite`) |
| `site-fora-do-ar` | 3 | o site não abriu; sem página não há contato, então o lead é descartado. Exceção (09/12/2026): na conferência do Instagram, o Gabriel marca "abri no meu navegador e ele não abre" (um 403 que também aparece no Chrome dele); com o WhatsApp da bio ou da página de links, o lead qualifica (`analiseForaDoAr`). Sem essa marca, 401/403/429/503 continuam sendo bloqueio de robô |
| `ssl-invalido` | 3 | erro de certificado; mede de novo ignorando o aviso e guarda o erro |
| `link-pedido-quebrado` | 3 | link de pedido/agendamento responde 404 ou 410 a um GET simples (403/429/5xx não contam) |
| `site-abandonado` | 3 | rodapé © de 4+ anos **e** outro achado de severidade 2+ |
| `sem-viewport` | 3 | viewport ausente ou de largura fixa **e** a página aparece reduzida |
| `overflow-horizontal` | 3 | `device-width`, mas a página é mais larga que o aparelho |
| `pagina-construtor` | 3 (alta) | o endereço final, depois dos redirecionamentos (bit.ly), é um design do Canva, Wix grátis, Carrd, Google Sites, Notion etc. (`plataformaConstrutor`); a página é medida mesmo quase vazia; o nome do construtor nunca vira o nome do lead |
| `tela-bloqueada` | 3 (alta) | janela (cookies, chat, pop-up) cobre 60% ou mais da primeira tela no celular; diz quando está em inglês. Abaixo de 60% continua `sobreposicao` (detalhe) |
| `sem-cta`, `menu-cortado`, `texto-pequeno` | 2 (médio) | ajudam, não qualificam sozinhos; "não existe" só depois de medir duas vezes e cruzar com o PC |
| `cta-abaixo-da-dobra`, `cta-so-no-menu`, `cta-outra-pagina`, `sem-telefone-clicavel`, `sobreposicao`, `overflow-leve` | 1 (detalhe) | apoiam a mensagem; nunca qualificam sozinhos |
| `copyright-antigo`, `medicao-incerta` | 0 | registro; não entra no texto |

### Nota 2 (02/12/2026): dor forte primeiro

`busca/pontuacao.js`: `qualificar()` decide o veredito e `pontuar()` dá a nota com motivo, peso e nível de cada ponto.

- Muito alta: anúncio conferido à mão (`busca/anuncio.js`, prova `anuncio-ativo` com o link da Biblioteca do Meta ou da Transparência do Google) com destino fraco (+45); `sem-site` (+40).
- Alta: fora do ar, SSL, link quebrado, sem viewport (+30), rola para o lado, abandonado (+25); reputação forte (40+ avaliações visíveis, nota 4,5+) ao lado de site fraco (+20).
- Médio: sem botão (+12), menu cortado e texto pequeno (+8). Detalhe: +3 cada, teto 9.
- Nicho: ticket alto (clínica, estética, odonto, harmonização, cirurgia plástica, med spa) +15; médio (psicologia, terapia) +8; baixo (limpeza, jardinagem etc.) −15.

Lead é recomendado só com dor muito alta ou alta, contato público do canal e sem sinal de franquia. Medir de novo sem mudança nos achados não descarta pela regra nova (rascunho guardado continua opcional). Regressão com réplicas dos sites checados à mão em `testes/fixtures/regressao.js`.

### Rotação proposta

`rodada/rodada.js`: `migrarRotacao` (uma vez, versão 2) tira limpeza residencial da rotação ativa (vai para `rodada.retirados`; leads e histórico ficam) e grava `rodada.proposta` com estado `aguardando`. Enquanto aguardar, a rodada não busca nem grava brief: só mede de novo a fila e o resumo diz "rotação nova aguardando sua aprovação". `aprovarProposta` (botão em Configurações) e `alternarBloco` (capitais, desligadas por padrão). `proporRotacao` grava a rotação padrão atual como nova proposta num workspace já migrado (mesma regra: até aprovar, só mede). Desde 09/12/2026 o Brasil prioriza nichos em que o próprio profissional atende o WhatsApp (harmonização, biomédica esteta, esteticista, nutricionista, fisioterapeuta, psicologia); dentista e cirurgia plástica, que filtram pela secretária, ficam no bloco `brasil-secretaria`, ligado, com 1 item a cada 3 dos outros. Na nota, `acessoAoDono` (busca/pontuacao.js) só ordena, sem descartar: bio de quem atende direto +8; bio de equipe −10; lead marcado "tem secretária" −12; nicho de clínica com recepção −6.

**Filtro de perfil (09/12/2026, `filtroDePerfil` em busca/pontuacao.js).** Aqui o filtro descarta, sempre com o motivo, o código em `descarte.filtro` e uma linha no registro (`filtro-de-perfil`):
- **Perfil pequeno:** menos de 1.000 seguidores. Vale na criação do lead, pelo número do buscador, e na conferência à mão.
- **Ticket baixo:** a bio só oferece serviço barato, como sobrancelha, cílios, unhas, massagem, drenagem ou limpeza de pele, sem nenhum procedimento caro, como harmonização, botox, preenchimento, laser ou dentista. Só vale na conferência, porque o trecho do buscador é parcial.

Quem paga anúncio com destino fraco nunca é descartado por esse filtro. Publicações (campo novo na conferência, lido também do texto ou do print) não descartam: menos de 100 dá −8 na nota, porque um profissional com poucos posts e muitos seguidores ainda é um bom lead.

## Fontes (03/12/2026)

Todas entram por `executarBusca` (`busca/buscar.js`) como `fontes` e seguem o mesmo caminho: nota 2, provas, conferência humana, rascunho com ângulo da perda. Termos conferidos em 03/12/2026: o `robots.txt` do facebook.com proíbe todos os robôs e remete aos Termos de Coleta Automatizada do Meta (permissão escrita); a API `ads_archive` só cobre anúncios políticos e os da União Europeia. Por isso **nenhuma página do Meta (Biblioteca, Instagram, Facebook, wa.me) é aberta por automação**: `analisarSite` devolve `analiseSemVisita` para esses endereços (sem navegador, "sem site próprio", número do próprio link).

| Fonte | Código | Como entra | O que vira |
| --- | --- | --- | --- |
| Busca (`duckduckgo`) | `busca/fontes.js` | DuckDuckGo HTML com `kl` do país, 2 consultas no Brasil, pausa e nova tentativa no bloqueio; diretórios (lista → perfil → site da clínica) | site medido no PC e no celular |
| Anúncios colados | `busca/anunciantes.js` | Gabriel abre a busca pronta da Biblioteca (`linkBibliotecaMeta`, por linha da rotação) e cola `link do anúncio \| destino \| página \| ativo desde` em Buscar. Desde 09/12/2026 também pode colar a página inteira da busca (Ctrl+A, Ctrl+C no navegador dele): `lerPaginaBiblioteca` (rota `/api/ler-biblioteca`, sem salvar) monta uma linha por página anunciante, com o anúncio mais antigo, e deixa "?" no destino que o texto não mostra (ex.: anúncio de WhatsApp sem número). Anúncio que leva ao Instagram (a Biblioteca mostra só "INSTAGRAM.COM") vira destino `instagram`. A busca acha o perfil pelo nome da página no resultado do buscador (`buscarPerfilPorNome`), e o lead nasce em "conferir à mão" com o anúncio anexado, sem passar pelo filtro de perfil pequeno. Sem perfil achado, a linha é descartada com o pedido do @. Busca ampla: "Brasil" no campo Cidade (`CIDADE_AMPLA`) faz o lead nascer com `cidade: null`. `conferirInstagram` exige o campo Cidade, `anotarCidade` (rota `/lead/<id>/cidade`) grava "Cidade, UF", e `exigirCidade` bloqueia toda mensagem sem cidade | destino medido; `destinoPelaAnalise` diz só o que a medição prova (não abre, agendar com erro, não se ajusta ao celular, sem botão); wa.me/Instagram/Facebook/link na bio pelo próprio link; prova `anuncio-ativo` com id, página e data Desde 10/12/2026, `@usuario` no destino, ou uma página cujo nome já é um @ ("nome.sobrenome_"), vira o perfil direto, sem buscador (o DuckDuckGo bloqueia a procura pelo nome com frequência). |
| Instagram | `busca/instagram.js` | `site:instagram.com nicho cidade` no buscador; título e trecho (seguidores, publicações, bio) | lead `conferir` (coluna "Conferir à mão" no Funil); Gabriel abre o perfil no navegador dele e anota bio, link da bio, última publicação, seguidores e chamada para agendar (`conferirInstagram`, prova `instagram-perfil` conferida). Para não digitar: ele cola na página do lead o texto do perfil (Ctrl+A, Ctrl+C) ou um print; `POST /api/ler-perfil` lê o texto (`busca/ler-perfil.js`) ou passa o print pelo OCR do próprio Windows (`nucleo/ocr-windows.js`, pt-BR, sem internet nem custo) e só preenche o formulário; nada é salvo até ele conferir e salvar. **Seguir o link da bio é obrigatório** (09/12/2026, `busca/seguir-link.js`): encurtador (bit.ly e afins) é seguido até o destino, como um visitante, sem nunca abrir endereço do Meta; página de links (Linktree, pink.med e afins) é lida em busca do site próprio (botão "Website" primeiro). Achando site, é ele que é medido (ou unido ao lead que já o tem). Se não der para abrir, a conferência não termina: o Gabriel escreve o site no campo "Site do link", ou "nenhum". O caminho fica na prova `instagram-perfil` e em `instagram.linkSeguido`. Bio com vários links ("e mais 1") e só o WhatsApp anotado: a conferência pede o outro link, porque o WhatsApp sozinho não prova "sem site" (caso Dra. Marcela: o pink.med e o site estavam no segundo link) |
| Google Maps | `busca/maps.js` | não construído | precisa da aprovação do Gabriel (API Places, chave e faturamento); a rotação recusa `maps` com esse motivo |

- **Sem duplicar** (`acharExistente`): mesmo domínio, mesmo WhatsApp ou mesmo perfil = mesmo negócio. Anúncio de lead conhecido mede só a página de destino e é unido ao lead (vários anúncios: fica o de destino mais fraco). Perfil cujo link da bio é um site conhecido é unido a ele. Análise que acha o WhatsApp de outro lead une os dois (`unidoA`).
- **Nota**: anúncio com destino fraco (+45, muito alta) vem antes de tudo; seguidores (+10 com dor forte, +3 sem), perfil parado de 6 a 12 meses (−8; mais de 1 ano descarta) e bio sem agendar (+3) são só sinais, nunca qualificam sozinhos. Formulário do Meta não é destino fraco.
- **Texto**: o número diz de onde veio (`origemAnuncio`, `origemInstagram` em `textos.json` v6). Sem visita, a prova da visita é o próprio link do "sem site".
- **Diagnóstico do especialista** (`diagnostico/especialista.js`, tela `/lead/:id/diagnostico`): catálogo escrito, sem IA, do caminho do paciente em 5 etapas (ser encontrada, primeira impressão no Instagram, do interesse ao contato, conversa no WhatsApp, depois do contato). Cada ponto traz o que a clínica perde (o mecanismo, sem número inventado), como resolver e o serviço, a frase para a conversa e a pergunta que confirma. Detecção: medida pela ferramenta (análise, perfil colado, anúncio), marcada à mão pelo Gabriel (`lead.diagnostico.marcados`) ou pergunta para a clínica. A conta da perda usa só os números que a clínica disser.
- **Rotação por linha**: sétima coluna opcional, `busca+instagram` ou `expertise`; sem ela, o padrão (EUA: busca + Expertise; resto: busca). O resumo da rodada traz os perfis para conferir e a busca pronta da Biblioteca da linha.
- Testes: `testes/fontes-novas.test.js` (parsers com fixtures, nenhuma visita ao Meta, pausa e nova tentativa, sem duplicar, ordem da nota, rotação).

## Garantias e onde são impostas

| Garantia | Código | Teste |
| --- | --- | --- |
| Primeiro contato nunca sai sozinho | `regras/checklist.js` (aprovar só gera texto e lembrete; não há envio na fase 1) | `checklist.test.js` |
| Frase sem prova bloqueia | `qualidade/prova.js` | `prova.test.js` |
| Achado citado precisa de "Conferi na captura" | `regras/checklist.js` | `checklist.test.js` |
| Nome com cara de título de página não vai na saudação | `busca/nome.js`, `regras/checklist.js` | `busca.test.js`, `checklist.test.js` |
| Falso achado dos sites checados à mão não volta | `analise/` | `regressao.test.js` |
| Supressão permanente | `regras/supressao.js` | `supressao.test.js` |
| Limite diário rígido | `regras/limite.js` | `limite.test.js` |
| País sem regra conferida bloqueado | `regras/paises.js` | `paises.test.js` |
| Modo de ensaio ligado por padrão | `modelos/workspace-gabriel/workspace.json` | `checklist.test.js` |
| Registro só de acréscimo | `nucleo/registro.js` (cadeia de hash) | `registro.test.js` |
| Dados fora do Git | `.gitignore`, `seguranca/verificar-segredos.js` | `segredos.test.js` |
| Servidor só local e com PIN | `interface/servidor.js` | `interface.test.js` |
| Contraste AA nos dois temas | `interface/estatico/estilo.css` | `axe.test.js` |

## Pulso: metas, alertas e avisos (06/12/2026)

- `pulso/pulso.js` só lê. A partir de leads, fila, rascunhos, rodadas e registro, monta:
  - **metas do dia:** envios pelo chip (nunca acima do limite do WhatsApp; zero enquanto o Brasil não estiver liberado), perfis conferidos e fila de aprovação zerada;
  - **alertas por prioridade de dor:**
    - 1 agora: respondeu, lembrete vencido, envio atrasado, rodada que falhou;
    - 2 hoje: aprovar, conferir, escrever, rotação, pausa, rodada que não rodou;
    - 3 melhorar: descarte alto com o motivo dominante, envios sem resposta, muitas edições, gargalo na aprovação;
  - **operação:** funil, semana, total, rodadas de 14 dias, motivos de descarte.
- `pulso/avisos.js` (`verificarAvisos`) pode ser chamado a qualquer hora; cada aviso sai uma vez (estado em `avisos-estado.json`, sob trava).
  - **Resumos:** manhã e fim do dia, só em dias úteis se configurado.
  - **Urgências:** saem na hora.
  - **Silêncio:** no horário de silêncio, nada sai.
- **Quem chama `verificarAvisos`:**
  - o servidor, a cada 5 minutos;
  - o fim de cada rodada;
  - `npm run prospeccao:avisos`, que serve para uma tarefa do Windows.
- `pulso/canais.js`: nenhuma dependência nova.
  - **Windows:** notificação WinRT pelo PowerShell.
  - **Gmail:** SMTP 465 com senha de app.
  - **Telegram:** bot do @BotFather.
  - Segredos ficam em `privado.dpapi` e nunca voltam para a tela.
  - Não há canal de WhatsApp para o próprio Gabriel, porque exigiria automação do WhatsApp Web ou a API paga da Meta.
- **Tela `/pulso`:** metas, as três prioridades, a operação e "Como avisar" (canais, horários, metas, teste e conexão do Telegram).
- **Métricas:** envios anteriores à fila (importados à mão) agora contam nos Números.

## Pedidos em plataformas de freelancer (29/12/2026)

- `busca/pedidos.js` e `node tools/prospeccao/cli.js pedidos [--avisar]`: lê listas públicas do 99Freelas e do PeoplePerHour (6 páginas, com pausa), filtra o serviço, até 72 horas e até 100 propostas, e avisa no Telegram só o que é novo (`pedidos-vistos.json`, no workspace). Nunca envia proposta e não entra em conta nenhuma.
- **Fora, de propósito:** GetNinjas (termos proíbem leitura automática), Freelancer.com (robots.txt barra), Workana, Upwork, Malt e Bark (recusam a leitura). Nessas, só à mão ou pelos alertas da própria plataforma.
- Roda junto com a tarefa `prospeccao-rodada`, nos dias úteis às 9h, 13h e 17h.
## Prévia, sequência de toques e avaliações do Google (12/12/2026)

- **Prévia da página** (`previa/modelo-clinica.js`, `previa/gerar.js`): monta um HTML sozinho (sem fonte externa nem script) com o nome, a cidade, a área (estética, odontologia, cirurgia) e até 4 procedimentos, o do anúncio e os da bio primeiro. Sem promessa nem superlativo; com recepção, não promete "você fala direto". O gerador grava o HTML em `previas/<lead>/index.html` (ponto de partida da entrega) e três imagens em `capturas/<lead>/` (celular, página inteira e computador), com o navegador da ferramenta. Custo zero. Botão "Gerar prévia" no lead; `node cli.js previa <leadId>...`.
- **14/12/2026:** a prévia gerada ficou abaixo do padrão do design system (decisão do Gabriel). O dia 2 passou a mandar o link de um projeto público do portfólio (Aura para estética e cirurgia, Cerne/implantes para odonto; `EXEMPLOS` em `nucleo/sequencia.js`). O gerador continua como botão opcional, agora só com a primeira tela, foto colada (`salvarFotoPrevia`) e frase de destaque sem superlativo.
- **Sequência de toques** (`nucleo/sequencia.js`): depois do WhatsApp (dia 0), dia 2 um projeto de exemplo (antes, a prévia) e dia 4 uma ligação de 2 minutos para a recepção; o dia 7 é o lembrete único que já existia. Só para WhatsApp enviado sem resposta; qualquer resposta registrada para a sequência. O lead mostra o toque devido com o texto pronto ("Já mandei", "Já liguei", "Pular"); o Pulso avisa como prioridade 1. Nada é enviado sozinho.
- **16/12/2026, copiloto da conversa** (pedido do Gabriel: todos os caminhos, inclusive "transferido para o gestor, dono ou marketing", e uma IA para improvisar com os créditos da assinatura dele).
  - `nucleo/conversa.js`: 51 falas em 6 etapas (recepção, gestor/dono/sócio, marketing ou agência, a doutora, preço e decisão, improviso), com palavras-chave; `sugerir()` acha as que servem para o que a pessoa disse (sem acento, sem IA). Respostas próprias do Gabriel ficam em `conversa.json` no workspace, nunca no Git, e aparecem primeiro.
  - Página do lead, cartão **Copiloto da conversa** (`interface/cartao-copiloto.js`, `estatico/copiloto.js`): busca enquanto ele digita, biblioteca por etapa, "Salvar uma resposta minha" com `{nome}`, `{dor}`, `{secretaria}`, `{cidade}`, `{nicho}`.
  - **Pedir à IA** (`escrita/copiloto-ia.js`, rota `/api/copiloto`): chama o **Claude Code instalado e logado neste computador** (`claude -p`, Sonnet, sem ferramentas, sem configurações do projeto, sem guardar sessão), ou seja, a assinatura dele e não a API paga. Devolve 3 opções na voz dele, com as regras (CFM/CFO, preço do kit só para quem decide). Vai ao Claude só o nome de tratamento, cidade, nicho, a dor, quem atende, a etapa e o que disseram; nunca telefone ou e-mail. Sem o Claude Code logado, o botão explica o que fazer. Caminho opcional em `workspace.json`: `copiloto.claude`.
  - `preencher()` passa para o masculino quando o nome começa com "Dr." ("recepção do Dr.", "ele", "o doutor").
- **15/12/2026, áudio e ligação por lead** (pedido do Gabriel: "tudo num local, ajustado em cada lead"). Motivo: em 33 abordagens no Brasil (07–15/12), cerca de 14 tiveram resposta, mas nenhuma conversa chegou à doutora; tudo parou em "vou repassar".
  - Toques: dia 2 projeto de exemplo; depois o **áudio de 30 segundos** gravado pelo Gabriel (voz real, nunca clonada); dia 4 a **ligação para marcar 10 minutos com a doutora**; um toque por dia (18 h depois do último toque ou tentativa); dias pelo calendário de Brasília; acaba no dia 14. Lead atrasado (dia 4 ou mais) vai direto para a ligação.
  - **Recepção parada** (`paradoNaRecepcao`): "respondeu outra coisa" com a marca "tem secretária" continua na sequência só com a ligação, 2 dias depois da resposta.
  - Por lead (`lead.roteiro`, `salvarRoteiro`): nome de quem atende, a dor em uma frase (entra depois de "Notei que", sem "você" nem "ela") e textos escritos à mão para o áudio e a ligação, que trocam o modelo. `ROTEIRO_LIGACAO` traz cada caminho da ligação preenchido.
  - **Ligação registrada** (`registrarLigacao`, `lead.ligacoes`): marcou (guarda `conversaMarcada`, aviso no Pulso), vai repassar, sem interesse (vira "no" e entra na recusa) ou ninguém atendeu (tenta de novo no dia seguinte; duas tentativas encerram).
  - Telas: cartão "Áudio e ligação" no lead (`interface/cartao-roteiro.js`) e a seção "Primeiro: conversas, ligações e áudios" no topo da Fila do dia, com botão de ligar (`tel:`).
- **Avaliações no Google sem site** (`pontuacao.js`, `anotarGoogle` em `busca/anuncio.js`): o Gabriel anota no lead o total de avaliações e a nota do Perfil da Empresa no Google. Com 30 ou mais e o achado `sem-site`, a nota sobe 20 (dor alta) e o lead qualifica (`google-avaliacoes-sem-site`).
- Textos de venda, contrato e lista do conselho: `docs/comercial/KIT-FECHAMENTO-DEZEMBRO.md`, `CONTRATO-PAGINA-CLINICA.md`, `CHECKLIST-CFM-CFO.md`.
## Caça diária de perfis — 19/12/2026 (Claude)

- `node tools/prospeccao/cli.js caca` (`busca/caca-diaria.js`): uma vez por dia útil, pela Tavily, sem IA. `--teste` mostra sem gravar; `--forcar` roda de novo no mesmo dia.
- Rotação: 5 nichos (harmonização, biomédica esteta, dentista HOF, dentista clareamento/facetas, estética avançada) × 6 cidades de MG × 2 variantes = 60 consultas; 16 por dia (~350/mês, dentro das 1.000 grátis). O ponto da rotação fica em `caca-estado.json`, na pasta de dados.
- Filtro (`avaliarCandidato`), com o que as prospecções ensinaram: só perfil de pessoa (Dra./Dr./biomédica); procedimento de ticket alto ou agendamento direto; 1.500 a 60 mil seguidores; fora rede, franquia, unidades, curso/mentoria, site próprio no trecho, só serviço barato, nutrição, psicologia, plástica e registro de outro estado. No máximo 15 perfis novos por dia, os de mais pontos.
- Perfis tirados à mão: campo `ignorar` de `caca-estado.json` (fora do Git).
- Avisa no Windows e no Telegram o que entrou em "Conferir à mão", ou que a cota da Tavily acabou (aí a rotação não avança).
## Caça do exterior e nichos novos no Brasil — 31/12/2026 (Claude)

- **`busca/entrada.js`:** a entrada do cliente. `linksDoTexto` (endereços citados, sem e-mail nem @), `testarLink` (só diz "quebrado" se o domínio não existe, se a página dá 404/410 ou se cai na capa do serviço de links; bloqueio e demora são "incerto"; endereço do Meta nunca é aberto), `siteDoNegocio` (site próprio nos resultados da busca, sem diretórios), `marcasDoArroba` (site do salão onde a pessoa trabalha) e a releitura do perfil na confirmação (seguidores, "my website"; sem seguidores legíveis, sai), `siteDoArroba` (testa o @ com .com, .com.br e afins, sem gastar consulta), `ultimaPublicacao` e `seguidoresDoTexto`. Site com nome bem diferente do perfil ainda escapa: por isso a tarefa das 7h confere de novo e o Gabriel abre a bio.
- **`busca/caca-exterior.js`, `cli caca-exterior [--pais US|PT|AU] [--teste] [--forcar]`:** um país por dia útil. 12 buscas de perfis e até 18 confirmações na web. O estado fica em `caca-exterior-estado.json`, com a rotação de cada país. O lead entra em "conferir", canal `instagram`, com a prova e a mensagem base nas notas (`[elogio]` por preencher). Não envia nada.
- **O mês na consulta** ("followers following December 2026") traz perfis ativos: sem ele, 97 de 124 caíram por data.
- **Portugal** só passa com sinal de empresa (Lda, unipessoal). A consulta já leva "Lda" (1 aprovado em 68 no teste). Depois de 2 dias em Portugal com menos de 3 leads no total, terça e sexta viram EUA sozinhas (`portugalRendeMal`, contagem em `caca-exterior-estado.json`).
- **Brasil (`caca-diaria.js`):** mesmas 16 buscas, com nichos de `ramo` (noivas, cabelo, reformas, móveis planejados) julgados por `avaliarNegocio`; o endereço citado é testado. O filtro das clínicas (`avaliarCandidato`) continua no código, sem nicho ativo.
- **Cota da Tavily:** 46 consultas por dia útil, até 966 por mês de 21 dias úteis, de 1.000. Buscas grandes à mão podem estourar.
- Leads com canal `instagram` não aparecem na cadência de retorno.

## Teste link x prévia e revisão semanal — 19/12/2026 (Claude)

- **Teste a partir de 21/12:** metade dos envios leva o link da página "Como funciona" (`/caminho?...&ref=`), a outra metade leva a imagem da prévia da página da própria lead (`node tools/prospeccao/cli.js previa <leadId>` gera `capturas/<leadId>/previa-celular.png`; com a foto da lead colada na página do lead, fica pessoal). O grupo vai no campo `teste` ('link' ou 'previa') do rascunho registrado.
- **`avisar <arquivo> [título]`:** manda um texto pelos canais do Pulso (Windows e Telegram).
- **Revisão semanal:** tarefa agendada do app Claude `prospeccao-revisao-semanal` (não é do repositório), sextas às 18h. Lê `leads.json`, `rascunhos.json`, `registro.jsonl` e `caca.log` sem alterar nada, escreve `%USERPROFILE%\GB-Digital\prospeccao\revisoes\AAAA-MM-DD.md` e manda pelo `avisar`. Não lê o GA4.
## Prévia personalizada pelo print — 20/12/2026 (Claude)

- **Formato:** a prévia (`previa/modelo-clinica.js`) segue o esqueleto aprovado em 10/11 (sites de cliente da evopixel): foto larga retangular, promessa com a última linha em itálico ("<procedimento> em <cidade>"), quem atende com miniatura, botão escuro mais link, três itens de confiança, faixa de 5 diferenciais, profissional com selo e lista, tratamentos centralizados, faixa escura, dúvidas e rodapé. O arco saiu (rejeitado pelo Gabriel como "imagem de IA amadora").
- **Leitura do print:** `node tools/prospeccao/cli.js previa <leadId> --dados <arquivo.json>` com `{ rotulo, frase, registro, cores: { fundo, destaque, escuro }, procedimentos: [{ titulo, descricao }], foto: <caminho de um recorte> }`. Fica em `lead.previaMarca`; cores só em #rrggbb; frase com promessa é ignorada (CFM/CFO). Quem lê o print e escreve o arquivo é o Claude, na conversa.
- **Limites:** o rosto vem só de foto real da pessoa (nunca gerado por IA); a foto do círculo do perfil sai borrada, o ideal é o print de um post com a foto grande.- **Imagem de ambiente pela assinatura do ChatGPT (20/12):** Codex CLI oficial (`npm install -g @openai/codex`, login do Gabriel com a conta do ChatGPT; instalado e testado em 20/12). `node tools/prospeccao/cli.js imagem "<pedido>" <saida.png>` (`previa/imagem-ia.js`) roda `codex exec` com `$imagegen` pelo Node (sem shell, com a entrada fechada) e copia a imagem nova de `~/.codex/generated_images`. Conta no limite do plano (cerca de 10 mil tokens por imagem no teste), sem chave de API. Pedido com rosto ou pessoa real é recusado. No `--dados` da prévia, `ambiente: <caminho>` vai no topo e a foto real fica em "Quem atende".- **Topo da prévia (20/12, pedido do Gabriel):** com foto nítida da pessoa (480 px ou mais de largura, medido no arquivo; vem do print de um post), a foto dela ocupa o topo sem miniatura repetida e o ambiente gerado vai para o fundo da faixa escura. Sem foto nítida, o ambiente fica no topo com a miniatura em "Avaliação com". Motivo: ela se reconhece na hora, e é o formato aprovado (profissional no topo).
- **Diagnóstico personalizado (20/12, produto pago da esteira):** `node tools/prospeccao/cli.js diagnostico <leadId> [--perdidos N] [--ticket VALOR]` gera um PDF (`capturas/<id>/diagnostico.pdf`) a partir do Diagnóstico do especialista: capa, resumo com as 3 prioridades, a conta só com os números que a cliente informou, as 5 etapas com o que foi visto, por que custa pacientes e como resolver, a prévia da página dela (se existir) e o próximo passo com a oferta. `diagnostico/relatorio.js`. Antes de gerar, conferir o perfil e marcar os pontos manuais; o Gabriel revisa antes de mandar.

## Diagnóstico com prova real (21/12/2026)

A pedido do Gabriel, o diagnóstico deixou de ser um texto de modelo e virou ferramenta de fechamento (grátis, para quem respondeu), que passa no "teste da troca" do design system. `node tools/prospeccao/cli.js diagnostico <leadId> [--perfil print] [--busca print] [--nota id=texto] [--marcar id] [--sem-busca-web] [--perdidos N --ticket V]`:

- **A busca:** o print do Google que o Gabriel tirou (`--busca`) e os 5 primeiros resultados de uma busca na web (Tavily, 1 crédito, guardada em `previas/<id>/busca-web.json`) para "procedimento em cidade" (`procedimentoDaLead`: da bio e do nicho). Redes sociais e a própria lead ficam de fora.
- **O perfil marcado:** o print do perfil (`--perfil`) é lido pelo OCR do Windows com a posição de cada linha (`lerLinhasComCaixas`, guardado em `prova-perfil.ocr.json`). Só o cabeçalho do perfil conta (dos números até o fim da bio), então a barra e os favoritos do navegador nunca recebem marca; vários pontos na mesma linha dividem a marca. O recorte mostra só esse cabeçalho, em largura total, para ler no PDF.
- **Textos:** para quem não tem recepção (`lead.secretaria`), "a recepção" vira "você"; o exemplo de mensagem vira o procedimento dela; sem "landing page". O que o Gabriel viu à mão entra com `--nota id=texto` (nunca mais "Você marcou que viu isso").
- **Visual:** Bricolage Grotesque e Manrope (as da página "Como funciona"), sem serifa com itálico nem rótulo acima de todo título (proibições da régua).
- A prévia de computador tinha um corte no rosto e uma faixa solta quando a foto da pessoa está no topo: corrigido em `modelo-clinica.js`.

## Aprovar o lead (21/12/2026)

- **Defeito corrigido:** a conferência do Instagram descartava o lead quando não achava o WhatsApp, mesmo se o print tinha sido lido errado (o OCR leu "wa.me/" como "wa-nV"). Dois leads bons caíram nisso e foram recuperados.
- **Agora:** `consertarLink` reconhece essas leituras quando há um número logo depois; e a falta de contato nunca descarta sozinha: o lead fica em "Conferir à mão" com `faltaContato` e pede o número. O filtro de perfil (pequeno, ticket baixo) continua valendo.
- **Quadro "Este lead serve?"** no topo da página (`cartaoDecisao`): **Aprovar este lead** só pede o WhatsApp (link da bio ou número) e chama `aprovarLead`; a decisão do Gabriel vale mais que o filtro e a nota. Num lead descartado, o mesmo quadro desfaz o descarte. Aprovar o lead não envia nada nem aprova mensagem.

## Criadores: canal ativo e quem ainda não vende (02/01/2027)

`atividadeDoCanal` (`busca/criadores.js`) lê os 6 vídeos mais recentes: dias desde o último e mediana de visualizações, 2 unidades de cota por canal, só para quem passou no resto. `ATIVO` guarda os limites (45 dias, 500 visualizações). `cli criadores "<tema>" --sem-produto` inverte a regra do produto: fica quem ensina e não vende.
