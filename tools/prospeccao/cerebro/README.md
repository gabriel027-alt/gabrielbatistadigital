# Cérebro

O cérebro é o que a ferramenta sabe e como ela decide. Ele tem três partes:

1. **Memória** (`memoria/`): o que já aprendemos, escrito em regras. Todos os agentes leem daqui antes de trabalhar.
2. **Raciocínio**: o coordenador (a sessão do Claude Code, ou a tarefa das 7h) lê a memória e os dados da ferramenta e decide o plano do dia e quais agentes chamar.
3. **Mãos** (`.claude/agents/`): os especialistas. Cada um faz uma parte, devolve o resultado e não conversa com os outros.

## Regra de ouro

- O cérebro **aprende porque registra**. Cada envio, resposta, descarte e venda fica na ferramenta (`leads.json`, `registro.jsonl`). Na sexta, o analista compara os números e **propõe** mudanças na memória. Nada muda sem o ok do Gabriel.
- Repositório público: a memória guarda **regras e padrões**, nunca nome, número, e-mail ou print de lead. Esses ficam só na ferramenta, em `%USERPROFILE%\GB-Digital\prospeccao`.

## Os agentes e quando cada um entra

| Agente | Arquivo | Modelo | Entra quando |
|---|---|---|---|
| Caçador | `cacador.md` | haiku | precisa de candidatos novos (um por cidade, ao mesmo tempo) |
| Qualificador | `qualificador.md` | sonnet | há candidatos para filtrar |
| Redator | `redator.md` | sonnet | precisa de primeira mensagem, resposta ou objeção |
| Produtor | `produtor.md` | opus | lead quente: página-prévia e vídeo de apresentação |
| Revisor | `revisor.md` | opus | antes de qualquer entrega ser chamada de pronta |
| Analista | `analista.md` | sonnet | sexta-feira, ou quando o Gabriel pede os números |
| Radar | `radar.md` | sonnet | segunda às 7h40 (tarefa agendada "cerebro-radar"): políticas e leis, ferramentas e upgrades, modelos, tendências; deixa propostas na tela Cérebro |
| Jurídico | `juridico.md` | opus | antes de mandar contrato ou proposta, oferta nova, dúvida de LGPD, consumidor, Meta, CFM/CFO (não substitui advogado) |

O agente que responde no WhatsApp (`tools/prospeccao/agente/`) é outro tipo: um programa de regras fixas, sem IA. Não faz parte desta lista.

## Tarefas e quem chamar

- **"N abordagens para amanhã"**: caçadores em paralelo, depois qualificador, depois redator. Saída: cartões na Fila do dia.
- **"Lead quente, quero fechar"**: produtor, depois revisor. Redator para a mensagem que leva a prévia.
- **"Responder isto"** (print de conversa): só o redator.
- **Sexta**: só o analista.
- **Segunda às 7h40**: o radar (duas vezes por semana quando houver clientes de atendente rodando). Fora da rotina: vídeo ou ferramenta nova, antes de contrato novo, e-mail de mudança da Meta, Google ou governo, algo que quebrou sem explicação. Se ele achar lei ou política que mexe em contrato ou oferta, o jurídico revisa em seguida.
- **"Cliente vai fechar" / contrato novo / oferta nova**: jurídico, antes de mandar o contrato.

Chamar só o necessário: cada agente gasta cota da assinatura. Modelo leve para tarefa simples; Opus só para o que exige qualidade visual ou de julgamento.

## Limites que nenhum agente cruza

- Nada é enviado a lead sozinho. O Gabriel envia.
- A ferramenta e os agentes nunca abrem páginas da Meta (Instagram, Facebook, Biblioteca de Anúncios) por automação.
- Nada pago sem aprovação (API do Google Places, créditos da Higgsfield, planos).
- Preço, prazo e contrato são do Gabriel. Sem promessa de resultado. Regras do CFM/CFO para saúde.
- IA nunca gera o rosto de uma pessoa real. Fotos de pessoas e espaços são as reais do cliente.
- Nenhuma página de cliente vai a público sem autorização dele.
