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
| `site-fora-do-ar` | 3 | o site não abriu; sem página não há contato, então o lead é descartado |
| `ssl-invalido` | 3 | erro de certificado; mede de novo ignorando o aviso e guarda o erro |
| `link-pedido-quebrado` | 3 | link de pedido/agendamento responde 404 ou 410 a um GET simples (403/429/5xx não contam) |
| `site-abandonado` | 3 | rodapé © de 4+ anos **e** outro achado de severidade 2+ |
| `sem-viewport` | 3 | viewport ausente ou de largura fixa **e** a página aparece reduzida |
| `overflow-horizontal` | 3 | `device-width`, mas a página é mais larga que o aparelho |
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

`rodada/rodada.js`: `migrarRotacao` (uma vez, versão 2) tira limpeza residencial da rotação ativa (vai para `rodada.retirados`; leads e histórico ficam) e grava `rodada.proposta` com estado `aguardando`. Enquanto aguardar, a rodada não busca nem grava brief: só mede de novo a fila e o resumo diz "rotação nova aguardando sua aprovação". `aprovarProposta` (botão em Configurações) e `alternarBloco` (capitais, desligadas por padrão).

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
