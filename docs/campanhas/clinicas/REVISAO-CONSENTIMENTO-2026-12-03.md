# Revisão do consentimento e medição — evidências de 03/12/2026

## Campanha e GA4

Captura consolidada Ads de 26/11 a 03/12 (campanha iniciada em 27/11): 72 impressões, 13 cliques, CTR18,06%, CPC médio R$6,43, gasto R$83,64. R$100 depositados, saldo mostrado R$16,36; nenhuma comprovação de recarga dos R$40 restantes. Evento de clique WhatsApp:1; usuário informou zero conversas reais no final7717. Não equiparar evento a lead. Encerramento programado03/12; status efetivo de encerrada ainda precisa ser confirmado na conta. Não houve ação do agente para pausar/prorrogar/recargar/religar.

GA4, período27/11–03/12:16 sessões,10 engajadas,76 eventos e zero eventos principais. Por origem/mídia: ads.google.com/referral4; ig/social4; direct/none3; google/cpc2; tagassistant.google.com/referral2; google/organic1. As duas google/cpc entraram em /clinicas, uma engajada,13s médios por sessão. Há acessos compatíveis com testes; não somá-los como clientes pagos. Diferença13cliques/2sessões não prova11abandonos nem defeito comercial. Captura anterior em período diferente mostrava4sessõesPaidSearch/6s e não deve ser misturada.

Fluxo Site confirmado na UI: G-WRGB672YF4, URL correta, coleta nas48h anteriores, Diagnóstico Nenhum problema detectado. Isso não garante captura de toda visita. Sem acesso autenticado pelo agente; números baseados nas capturas do usuário.

## Causa técnica confirmada e limites

Código ConsentBanner carrega gtag somente após aceitar. Na /clinicas usava afterHero: banner após scroll maior que metade da altura da tela OU25segundos. Usuário observou aparecimento ao rolar, em janela anônima. Quem sai antes do aceite ou recusa pode não ser medido: limitação confirmada do fluxo, não explicação quantificada de toda discrepância. Consentimento não foi removido e não se adotou coleta sem aceite.

ContactTracking mantém parâmetros UTM/gclid em sessionStorage para evento de contato; isso não recria sessão não medida. Teste confirma que parâmetro gclid permanece na URL ao aceitar/recarregar. Não houve verificação de atribuição real nem envio ao Google; não prometer recuperação retroativa.

Captura publicada mostrava banner fixo sobre parte do CTA principal. Ajuste restrito à rota /clinicas: ConsentBanner com prop inline, renderizado entre cabeçalho e main, visível ao entrar para visitantes sem escolha; aviso em fluxo normal, não sobreposto. Recusar/Aceitar com mesma hierarquia, política e preferências preservadas. Home e demais rotas mantêm comportamento anterior. Não mudou texto da oferta, preço, número ou regra de conversão. O aviso ocupa altura própria e desloca conteúdo abaixo enquanto aberto; avaliar composição antes de produção.

## Arquivos e validação

- app/clinicas/page.tsx: aviso inline sem afterHero.
- components/ConsentBanner.tsx: opção inline; comentário eslint para uso intencional de arguments na fila gtag, sem alterar semântica.
- components/consent.module.css: estilo em fluxo restrito à prop inline.
- tests/e2e/clinics-consent.spec.ts: duas larguras390/1440; ausência de chamadasGoogleantesaceite/apósrecusa; abertura por preferências; aceite; persistência ao recarregar; gclid na URL; sem overflow e sem interseção geométrica comCTA.
- Capturas iniciais em docs/preview/consentimento-clinicas/clinicas-390.png e clinicas-1440.png; visual inspecionado. Captura móvel foi obtida antes de carregar o retrato lazy; não é evidência de falha de imagem nem auditoria completa da página.

Build de produção passou. Primeiro teste encontrou banner ausente porque cópia local não tinha IDs públicos configurados; não era falha de consentimento. Rebuild com IDs fictícios de teste G-CONSENTTEST/AW-000000000/labelconsent-test; requisiçõesGoogleinterceptadas e respondidas localmente porPlaywright. Dois testes passaram; lint dos três arquivosTypeScript passou e diffcheck limpo. IDs de teste apenas no processo de build, não em arquivo de ambiente nem código versionado. Build local atual é de teste, não usar seu artefato para deploy. Produção deve reconstruir com variáveis corretas no ambiente real.

Comandos usados:

```sh
NEXT_PUBLIC_GA_ID=G-CONSENTTEST NEXT_PUBLIC_ADS_ID=AW-000000000 NEXT_PUBLIC_ADS_CONVERSION_LABEL=consent-test npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npx playwright test tests/e2e/clinics-consent.spec.ts
npx eslint components/ConsentBanner.tsx app/clinicas/page.tsx tests/e2e/clinics-consent.spec.ts --max-warnings=0
```

Limites: teste intercepta carregamento externo, não valida cookies/requisições/atribuição reais do Google depois do script executar. Não testa revogar e reaceitar depois de uma primeira aceitação na mesma página; não anunciar cobertura desse fluxo. Não garante aumento de leads nem recuperação das visitas antigas.

## Continuação

Usuário autorizou versionar ajuste/capturas/handoff e push revisao-site; não autorizou main/deploy. Mudança permanece fora da produção até publicação explícita. Conferir visual (aviso desloca hero) e depois decidir publicação separadamente. Conferir campanha encerrada e aguardar dados finais antes de renovar mídia. Próxima auditoria em ambiente publicado pode testar rede real consentida e preservação da atribuição; não mudar consentimento para forçar mais sessões.
