# Retomada para Claude: Higgsfield e sala por scroll

Registrado em 07/12/2026 UTC. As capturas dos testes mostram 06/12 à noite no Brasil. Gabriel pediu salvar tudo e enviar para o Claude prosseguir. Branch revisao-site; nenhuma publicação ou alteração da main autorizada.

## Objetivo e decisões

Gabriel cria sites de padrão visual alto, com imagens e vídeos controlados pelo scroll, frames estratégicos e sequências mais longas. Quer custo por resultado utilizável, alternativas econômicas e novas possibilidades de conteúdo/renda. Já usa ChatGPT/Codex e Claude; não quer contratar outro assistente de texto apenas para substituir Gemini Pro. Uso irregular favorece testar API pré-paga em vez de assinatura. Não há teste que prove receita, superioridade universal de um modelo ou aprovação comercial da plataforma inteira.

Ele pediu testes exigentes, depois rejeitou continuar com perfume e escolheu outra cena. Não voltar a insistir no perfume. Foi criada uma sala com vista para o mar. Após o vídeo, autorizou montar experiência de scroll, concluída como HTML independente. Agora quer continuidade pelo Claude.

## Conta, saldo e preços observados

Gabriel comprou US$5 de créditos na Higgsfield API (open.higgsfield.ai), checkout Stripe mostrou R$29,65 (R$5,93/USD). Recarga mínima US$5. Não foi confirmada recarga automática; salvar cartão não equivale a habilitá-la. Não houve geração paga executada pelo Codex: Gabriel operou o Playground.

Oferta de US$15 por cartão + e-mail empresarial exige endereço de trabalho; o formulário explicitamente exclui e-mail pessoal. Não foi resgatada. Oferta gastar US$100/receber US$15 e cashback de US$5000 são outras promoções, não motivo para aumentar depósito. Não criar/contratar e-mail só pelo bônus sem avaliar. Nenhuma chave de API foi criada ou fornecida nesta sessão.

| Etapa | Configuração | Preço observado / situação |
|---|---|---|
| Retrato Gabriel / Seedance 2.5 I2V | 5s,720p,Draft off,áudio off | US$1,32 arredondado; saldo US$3,68 confirmado em print |
| Perfume / Seedream 5.0 Pro T2I | 2K,16:9 | US$0,108; saldo US$3,57 confirmado |
| Perfume / Seedance 2.5 I2V | 5s,720p,áudio off | ~US$1,32; saldo US$2,25 confirmado |
| Sala / Grok Imagine 2.0 | medium,2K,16:9 | US$0,08; saldo US$2,17 confirmado |
| Sala / Wan 3.0 Prime I2V | 5s,720p,16:9 | tabela US$0,105/s → US$0,525 esperado; não há print posterior de saldo/débito |

Não declarar saldo final confirmado. Estimativa ~US$1,64. Os arredondamentos dos prints não permitem somar centavos como extrato exato.

Seedance tabela padrão: 480p US$0,1177/s;720p US$0,2647/s;1080p US$0,6518/s. Portanto 5s1080p ~US$3,26, não US$0,59. Este último era mínimo baseado no anúncio, posteriormente corrigido. Wan Prime:480p0,0510/s;720p0,1050/s;1080p0,2100/s. Não testamos Wan comum. Antes de qualquer geração, ver preço da configuração na conta; não usar “from” como orçamento final.

## Documentação pública consultada

- https://docs.higgsfield.ai/docs/help/faq : pré-pago/pay-as-you-go padrão; disponibilidade de modelos depende da conta.
- https://docs.higgsfield.ai/docs/concepts/billing-and-retention : saldo expira 1 ano após adição; failed/nsfw não cobrados e reserva devolvida; cancelamento antes de processar; baixar outputs em 7 dias. Vídeo concluído mas esteticamente ruim não significa reembolso.
- Mesmo documento: endpoint autenticado de estimate com os parâmetros da geração; resposta em USD, estimativa autenticada deve orientar preço.
- https://docs.higgsfield.ai/docs/models/seedance-2-5/image-to-video : imagem inicial e final opcional, duração4–30s,480/720/1080p, generate_audio padrão true. Playground existe.
- https://docs.higgsfield.ai/docs/enterprise/model-training : opção Exclude data from training em Settings, desligada por padrão; pode ser ativada em conta pessoal/organização. Não verificamos estado da conta.
- Páginas públicas de pricing/termos retornaram403 na pesquisa. Licença comercial, marca-d'água e condições completas não foram confirmadas. Não prometer liberação comercial apenas por ter saldo.

## Testes e limites da avaliação

MP4s originais enviados pelo usuário preservados em media/. Não há imagens estáticas originais de perfume/sala como arquivos locais: vieram embutidas na conversa. Poster da sala extraído do vídeo, não é o original 2K do Grok.

1. retrato-seedance.mp4:1514×610,24fps,5,04s,2,87MB. Foto própria wide do site, aproximação sutil, respiração/piscada. Frames amostrados mantiveram identidade/roupa/fundo sem grandes deformações. Zoom poderia ser CSS; ganho IA é movimento facial. Não é validação de cena complexa.
2. perfume-seedance.mp4:1276×720,24fps,5,04s,4,63MB. Base Seedream: frasco retangular,vidro grosso,líquido âmbar,tampa dourada,GB,rótulo claro,mármore preto,faixa dourada atrás,gota no ombro direito. Vídeo solicitado: arco15°+dolly leve,luz deslizante,gota descendo,geometria/nível constantes. Frames mostram gota descendo e GB consistente, aproximação; arco15° e varredura de luz não claramente comprovados. Aparência plausível não prova precisão óptica.
3. sala-wan-prime.mp4:1280×720,30fps,5s,9,88MB. Base Grok: sala costeira,sofá linho à esquerda,mesa travertino+tigela,cadeira madeira à direita,cortinas,porta envidraçada,varanda/mar ao fundo. Avanço aparente com profundidade; termina ainda na sala. Possível variação de proporção da tigela. Nenhuma conclusão de superioridade ao Seedance: cena e prompt diferentes.

Avaliação visual feita por extração de frames (2fps e recortes), não teste óptico quantitativo nem garantia de ausência de defeitos entre amostras. Não anunciar nível máximo de mercado, geometria exata ou garantia em 2–3 tentativas.

Prompt da sala para vídeo (usado):

> A single continuous five-second architectural walkthrough based on the reference image.
> The camera starts at a height of 1.6 meters and moves slowly forward toward the terrace through the central open doorway. Its path passes well above the low coffee table and bowl, without touching or intersecting any object.
> Maintain a fixed wide-angle focal length, level horizon and straight vertical architectural lines. This is a physical forward camera movement, not a digital zoom. Show clear depth parallax: the nearby table and sofa move out of frame faster than the distant doorway and ocean.
> All furniture, the bowl, door frames and glass railing remain rigid and stationary. The central doorway is open; glass panels stay at the sides. Preserve the room layout, materials, sunlight direction and ocean horizon.
> Finish near the doorway with a gentle stop. No cuts, no transitions, no new objects, no furniture morphing, no bending walls, no exposure flicker.

A imagem de origem não comprovava vão aberto; câmera não chegou a atravessar. Não afirmar walkthrough completo.

## Experiência implementada

Pasta: ../../preview/sala-scroll/ (index.html,poster.webp,frames/001.webp–120.webp,README e capturas). Independente de Next, sem dependências externas, rastreamento ou credenciais. Pode abrir local com pasta intacta ou servidor estático.

- 120 frames WebP,24fps extraídos do vídeo,1280px,quality76 (~7,6MiB total).
- Canvas controlado pelo scroll; seção420svh → deslocamento320svh; três capítulos textuais e navegação de saltos. Voltar o scroll retorna os mesmos frames.
- Desktop imagem cobre palco; mobile imagem inteira horizontal acima do texto, preserva ambiente. Não foi criada versão vertical nem novos movimentos.
- Pausa, navegação por links, foco visível; movimento reduzido e sem JS mostram poster+textos em fluxo. Header foi fixado para manter controle de pausa acessível durante scroll.
- Sem vídeo autoplay, sem API em runtime. Quatro downloads de frames simultâneos; imagens ficam decodificadas em memória. Produção requer orçamento de memória, carga progressiva/tamanhos móveis e teste real em rede/telefone. Não chamar de otimização final.
- Chromium headless /usr/bin/chromium,1440×900 e390×900: índices início/meio/fim/reverso,pausa,sem overflow horizontal,sem pageerror,movimento reduzido e3textos visíveis semJS passaram. Capturas inspecionadas desktop/mobile. Script temporário /tmp/check-sala.cjs pode não persistir; testes não dependem de build Next. Sem gravação do scroll: tentativa de recordVideo falhou por ffmpeg do Playwright ausente; não confundir MP4 original com gravação da página.
- Não houve modificação na home/rotas do site nem deploy. Não é 3D reconstruído. Duração de scroll pode esticar reprodução mas não acrescenta conteúdo/perspectiva ao vídeo.

## Bloqueio de visualização para Gabriel — próximo passo prioritário

Gabriel não conseguiu baixar o ZIP e pediu player na conversa. Um HTML <video> em resposta NÃO renderizou player. Codex explicou que não tem ferramenta para incorporar MP4 local no chat. Não repetir a tentativa nem prometer player inline.

Foi criado /workspace/sala-scroll.zip, mas download falhou para o usuário. Não é solução suficiente entregar ZIP novamente.

Servidor Python em3099 funcionou e respondeu200 no caminho /docs/preview/sala-scroll/, mas sessão terminou; não está garantido ativo. Environment status confirmou portals:[] (nenhum HTTP preview) e não havia open_cloud_preview/open_in_codex disponíveis. Foi orientado Editar ambiente → HTTP Previews →3099 →Aplicar a esta conversa; usuário NÃO confirmou configuração. Não inventar URL acessível nem tratar localhost Cloud como localhost Windows. Na última resposta não se conseguiu dar prévia usável.

Claude deve priorizar abrir a pasta no computador local do Gabriel com servidor e navegador disponíveis, ou configurar uma prévia autenticada real. Pode servir somente docs/preview/sala-scroll e abrir index.html, evitando expor repositório inteiro. Se quiser apenas ver o filme, media/sala-wan-prime.mp4 está salvo. Diferenciar vídeo original da experiência interativa.

Próxima decisão depois da revisão real: fluidez e nitidez mobile/desktop, navegação reversa, duração por capítulo, memória/rede. Só depois gerar trechos ou frames de início/fim planejados para narrativa longa. Não gastar saldo adicional por rotina. Licença comercial continua pendente antes de uso em entrega de cliente.
