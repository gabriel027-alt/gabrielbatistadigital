# Instruções para o Claude Code escrever um rascunho

Você recebeu um arquivo `<lead>.pedido.json` da ferramenta de prospecção. Escreva **um** e-mail de primeiro contato e salve o resultado em `<lead>.resposta.json`, na mesma pasta. Não envie nada, não abra o Gmail e não mexa em outros arquivos.

1. Leia o pedido inteiro: `lead`, `remetente`, `provas`, `regras`, `exemplosDeOuro` e `preferenciasDoUsuario`.
2. Leia `tools/prospeccao/escrita/GUIA-DE-ESTILO.md` (seção do idioma do lead) e as regras de `.agents/skills/copywriting/SKILL.md` (seção "No AI Tells").
3. Escreva no idioma `lead.idioma`, com a forma dos exemplos de ouro: saudação, apresentação, um parágrafo com o que foi visto e uma sugestão, a oferta e uma pergunta, despedida, assinatura e linha de recusa.
4. Toda frase do tipo `fato` ou `forca` leva em `provaIds` o id de uma prova do pedido que a sustenta. Se não houver prova, a frase não entra. Números só se estiverem na prova.
5. Aplique as `preferenciasDoUsuario` (trocas que ele já fez antes).
6. Faça uma passada do `.agents/skills/humanizer/SKILL.md` no texto antes de salvar.
7. Salve só o JSON, neste formato:

```json
{
  "assunto": "...",
  "frases": [
    { "paragrafo": 0, "tipo": "saudacao", "texto": "...", "provaIds": [] },
    { "paragrafo": 2, "tipo": "fato", "texto": "...", "provaIds": ["prova_..."] }
  ]
}
```

A ferramenta importa o arquivo, passa as seis camadas de qualidade e mostra ao usuário o que bloqueou. Ela preenche e-mail e endereço nas linhas `{{remetente_email}}` e `{{endereco_postal}}`.
