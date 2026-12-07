# Sala controlada pelo scroll

Abra index.html com a pasta frames e poster.webp ao lado. Pode ser servido como página estática; não depende de Next, API, fontes externas nem credenciais.

Fonte: vídeo enviado pelo Gabriel, playground-result-1796605368562.mp4, Wan 3.0 Prime, 1280×720, 30fps, 5s. Conversão: 120 frames WebP a 24fps, qualidade 76. A experiência distribui esses frames por 320svh de deslocamento (seção de 420svh). Não cria novas perspectivas nem estende o percurso original.

Direção: palco fotográfico, azul profundo #192f36, texto #f4eee1, indicador #c9b994, títulos Georgia e corpo Arial sem downloads. No desktop imagem preenche o palco; no celular fica inteira, horizontal, acima do texto. Três estados: sala, aproximação, horizonte. Scroll reverso percorre os mesmos frames; navegação permite saltar entre os estados. Pausa congela a cena. Movimento reduzido e ausência de JS mostram imagem estática e os três textos em fluxo.

Verificação em Chromium headless local, viewports 1440×900 e 390×900: início/meio/fim e retorno ao início, índice de frame, pausa, ausência de overflow horizontal, movimento reduzido, console sem erros; três textos disponíveis sem JavaScript. Capturas nesta pasta. Não foi medido desempenho em telefone físico ou rede móvel. A sequência pesa cerca de 7,6 MiB e é pré-carregada em quatro requisições simultâneas; produção exige escolher orçamento e tamanhos móveis. Os frames são mantidos decodificados na memória, outro ponto a medir antes de produção.

Não houve integração à home, publicação, geração paga adicional ou mudança de campanha. O comportamento óptico permanece o do vídeo gerado; não é reconstrução 3D.
