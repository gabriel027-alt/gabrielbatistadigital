# Cliente ideal e descarte

Atualizado em 24/12/2026, a partir das prospecções de 07 a 23/12.

## Quem é

- **Negócio local com reputação e sem página própria.** A prova mais forte: ficha do Google com muitas avaliações (30 ou mais, nota 4,5 ou mais) e sem botão "Site", ou com "site" que é Canva, Linktree, construtor ou link quebrado.
- **O dono está perto da conversa.** Profissional que atende sozinha, WhatsApp direto na bio, "agende comigo", ou negócio em que o dono fica no balcão (academia de bairro, estúdio).
- **Perfil caprichado, mas pequeno:** de 1.000 a uns 9.000 seguidores no Instagram, com publicações recentes (até 6 meses).
- **Ticket que paga a página:** procedimento ou plano com valor alto o bastante para que poucas vendas paguem R$ 1.497.

## Nichos

- **Ativos:** harmonização facial, estética avançada, odontologia (clareamento, facetas, HOF), biomedicina estética.
- **Testado com sinal bom (23/12):** academias de bairro em Montes Claros. Uma academia feminina chegou ao dono e ao pedido de fechamento no mesmo dia.
- **Delivery (hamburgueria, pizzaria):** quase todos já têm cardápio digital (Anota Aí, Brendi, CardápioWeb). Só entra quem não tem nada.
- **Descartados em lote:** nutrição (perfis fracos, ticket baixo), cirurgia plástica com equipe (3 de 3 recusaram pela equipe), Portugal (8 perfis, nenhum qualificado).

## Descarta, sempre com o motivo

- Estrutura completa: site próprio bom, funil, quiz, equipe grande, várias unidades, franquia ou rede.
- Mais de uns 10.000 seguidores, perfil verificado, "pioneira", curso ou mentoria, "academy".
- Menos de 1.000 seguidores.
- Bio que só oferece serviço barato (sobrancelha, cílios, unhas, massagem, limpeza de pele).
- Sem publicação há mais de 1 ano.
- Já aparece bem no Google em "procedimento + cidade" (perde prioridade; não é descarte automático).
- Atende online ou em outra cidade principal.

## Teste dos criadores de conteúdo (de 28/12/2026 a 08/01/2027)

Pedido do Gabriel em 26/12: testar, em paralelo e sem trocar o foco local, criadores que vendem produto digital.
- **Quem é:** canal do YouTube no Brasil com 10 mil a 150 mil inscritos, ativo, que vende curso, mentoria ou e-book.
- **A dor:** manda o público direto para o checkout cru da plataforma (Hotmart, Kiwify, Eduzz…) ou para uma página de links, sem página de vendas própria. É o equivalente à clínica sem site.
- **Descarta:** acima de 150 mil (equipe), abaixo de 10 mil, já tem página de vendas própria, sem produto, canal parado há mais de 6 meses.
- **Fonte:** `node tools/prospeccao/cli.js criadores "<tema>" --registrar 2` (API oficial do YouTube, chave em Configurações). Temas: finanças pessoais, concursos, inglês, confeitaria, marketing digital, fitness em casa, maquiagem, violão.
- **Contato:** o e-mail comercial da descrição do canal, enviado à mão pelo Gmail comercial. Nunca DM automática.
- **Meta do teste:** 10 criadores em 2 semanas, cerca de 1 por dia útil. Comparar a taxa de resposta e de conversa com o dono contra clínicas e academias.

## Teste dos negócios recém-abertos (de 28/12/2026)

- Fonte: base aberta de CNPJ da Receita (mensal). `cli cnpjs --varrer` lê o mês uma vez; `cli cnpjs --cidades "<A>,<B>" --registrar N` põe os do dia em conferir.
- Filtro: ativo, matriz, MG, aberto há até 90 dias, atividade principal academia/pilates, estética, odontologia, biomedicina/harmonização ou práticas integrativas.
- Meta do teste: 2 por dia útil, comparar resposta com os outros leads até 08/01.

## Onde achar

- **Google Maps aberto à mão** (melhor fonte em 23/12): fichas com avaliações e sem "Site" já trazem a dor e o telefone. 2 boas em 14 fichas, contra 3 em 27 pela Tavily.
- **Quem abre o Maps é o coordenador** (navegador do app), pela lista de resultados de "<nicho> <cidade> MG": nome e nota com avaliações saem de uma vez. Os agentes de busca na web não carregam as fichas (24/12). Redes (Smart Fit, Pratique, Sky Fit, Via Fitness, Contorno do Corpo, unidades numeradas) saem já na lista.
- **Estúdios de pilates com a dona à frente** (Montes Claros e Divinópolis, 24/12): notas 5,0 com 20 a 90 avaliações, nicho novo a testar.
- **Biblioteca de Anúncios da Meta:** quem anuncia nesses nichos quase sempre já tem estrutura (1 de cerca de 300 anúncios passou em 22/12). Usar só para nichos menores.
- **Tavily** (caça diária às 7h): acha o nicho, não a qualidade. Gabriel descartou 24 de 27.
- **Sempre abrir o link da bio até o fim** antes de passar um perfil: Linktree, bit.ly e afins escondem site próprio (erro de 23/12 com uma doutora de Divinópolis).

## Conferência antes da primeira mensagem

1. Ficha do Google: avaliações, nota, botão "Site".
2. Link da bio aberto até o destino final.
3. Busca "procedimento + cidade" e pelo nome. Se não aparece, isso vira a prova da pergunta sobre o Google.
4. Olhada humana rápida no Instagram (Gabriel): qualidade e o post do elogio.
