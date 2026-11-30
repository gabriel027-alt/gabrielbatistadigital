/**
 * Adaptador da API do Claude. DESLIGADO até o usuário aprovar (custo por uso).
 * Para ligar: aprovar em Configurações (ia.apiAprovada = true), instalar o SDK oficial
 * (`npm install @anthropic-ai/sdk` na raiz, decisão do usuário) e ter credencial no ambiente.
 * O texto que voltar passa pelas mesmas seis camadas de qualidade.
 */
export const MODELO_API = 'claude-opus-5-5';

export function apiLigada(config) {
  return config?.ia?.apiAprovada === true;
}

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['assunto', 'frases'],
  properties: {
    assunto: { type: 'string' },
    frases: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['paragrafo', 'tipo', 'texto', 'provaIds'],
        properties: {
          paragrafo: { type: 'integer' },
          tipo: { type: 'string', enum: ['saudacao', 'apresentacao', 'fato', 'forca', 'sugestao', 'oferta', 'pergunta', 'despedida', 'assinatura', 'recusa'] },
          texto: { type: 'string' },
          provaIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

export async function escreverComApi(brief, config) {
  if (!apiLigada(config)) throw new Error('API do Claude desligada até aprovação do usuário (Configurações). Use o Claude Code ou o modelo por lacunas.');
  let Anthropic;
  try {
    ({ default: Anthropic } = await import('@anthropic-ai/sdk'));
  } catch {
    throw new Error('SDK @anthropic-ai/sdk não instalado. Instalar só com aprovação do usuário.');
  }
  const client = new Anthropic();
  const resposta = await client.beta.messages.create({
    model: MODELO_API,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA } },
    system: 'Você escreve e-mails curtos de primeiro contato para um web designer independente. Siga o brief à risca: só fatos com prova, no idioma do lead, sem preço nem promessa. Responda só com o JSON pedido.',
    messages: [{ role: 'user', content: JSON.stringify(brief) }],
  });
  if (resposta.stop_reason === 'refusal') throw new Error('A API recusou o pedido; use o modelo por lacunas.');
  const texto = resposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { ...JSON.parse(texto), escritor: 'api' };
}
