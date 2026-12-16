// IA do copiloto (16/12/2026, pedido do Gabriel): escreve a resposta na voz dele para o que a pessoa acabou de dizer,
// usando a assinatura do Claude dele (o Claude Code instalado e logado neste computador), não a API paga.
// Só roda quando ele aperta o botão. Manda ao Claude o mínimo: como chamar a doutora, cidade, nicho, a dor,
// o nome de quem atende, a etapa e o que disseram. Nunca número de telefone, e-mail ou chave.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ETAPAS, sugerir, falaPara } from '../nucleo/conversa.js';
import { dorDe } from '../nucleo/sequencia.js';

export const SISTEMA = `Você é o copiloto de conversa do Gabriel Batista, de Montes Claros (MG), que cria páginas na internet para clínicas de estética e saúde. Ele está AGORA numa ligação ou numa conversa de WhatsApp e precisa do que dizer em seguida.

Como o Gabriel fala: português do Brasil, simples, educado e próximo; frases curtas, de quem fala ao telefone; sem jargão de agência ("alavancar", "soluções", "presença digital robusta"); sem exagero, sem pressão, sem emoji. Chama pelo nome quando sabe.

Regras que nunca quebram:
- Nunca prometer resultado, número de pacientes ou faturamento (regras do CFM e do CFO). Pode dizer o que entrega: página no ar em até 7 dias, 2 rodadas de ajuste.
- Nunca inventar números, avaliações ou dados da clínica. Use só a dor e os dados informados.
- Preço só se perguntarem e só para quem decide (doutora, dono, gestor): R$ 1.497 nas vagas de lançamento até 22/12/2026 (valor normal R$ 2.497), metade no início e metade na entrega pelo Pix, primeiro ano de hospedagem incluído, sem mensalidade. Para a recepção: "depende do que ela precisa, é valor único, sem mensalidade".
- Os projetos do portfólio mostram o nível; cada página é criada do zero. Nunca chamar um projeto de cliente.
- Objetivo de cada etapa: com a recepção, marcar 10 minutos com a doutora (ou pegar o melhor horário); com o marketing ou a agência, mostrar que a página complementa o trabalho deles e chegar a quem decide; com quem decide, entender antes de oferecer, mostrar a perda com a dor real e pedir a decisão.
- Se a pessoa for grosseira ou pedir para não ligar mais, peça desculpa, agradeça e encerre.
- Se não houver resposta honesta, diga que responde por escrito ainda hoje e devolva uma pergunta.

Responda só com 3 opções numeradas (1., 2., 3.), cada uma com no máximo 3 frases, prontas para falar em voz alta, e terminando, quando couber, numa pergunta que avança. A 1 é a mais segura; a 2, mais direta; a 3, um caminho diferente (nova abordagem, pergunta, ou contornar a objeção por outro lado). Nada antes nem depois das opções.`;

/** Caminho do Claude Code: o da configuração, o do instalador oficial ou o que estiver no PATH. */
export function acharClaude(config = {}) {
  const candidatos = [config.copiloto?.claude, path.join(os.homedir(), '.local', 'bin', 'claude.exe'), path.join(os.homedir(), '.local', 'bin', 'claude')].filter(Boolean);
  for (const c of candidatos) if (fs.existsSync(c)) return c;
  return 'claude';
}

/** O pedido ao Claude: contexto mínimo do lead, exemplos da voz do Gabriel e o que a pessoa disse. */
export function montarPedido({ lead, etapa = 'qualquer', disse = '', contexto = '', proprias = [] }) {
  const exemplos = [...proprias.slice(0, 6), ...sugerir(disse, { etapa, proprias: [], limite: 4 })]
    .map((m) => `- Quando disseram "${m.quando}", o Gabriel respondeu: "${falaPara(m, lead)}"`).join('\n');
  return [
    `Etapa: ${ETAPAS[etapa] || ETAPAS.qualquer}.`,
    `Clínica: ${lead.contatoNome || lead.empresa || 'a doutora'}${lead.cidade ? `, em ${lead.cidade}` : ''}${lead.nicho ? `, ${lead.nicho}` : ''}.`,
    lead.roteiro?.secretariaNome ? `Quem atende na recepção: ${lead.roteiro.secretariaNome}.` : '',
    `Dor real, já conferida: ${dorDe(lead)}`,
    contexto ? `O que já aconteceu nesta conversa: ${contexto}` : '',
    exemplos ? `Exemplos de como o Gabriel fala:\n${exemplos}` : '',
    `A pessoa acabou de dizer: "${disse}"`,
    'O que o Gabriel diz agora?',
  ].filter(Boolean).join('\n');
}

/**
 * Pede as 3 opções ao Claude Code, sem ferramentas, sem as configurações do projeto e sem guardar a sessão.
 * Roda numa pasta vazia do workspace. `executar` existe para os testes.
 */
export async function pedirIA({ ws, lead, etapa, disse, contexto, proprias, executar = rodarClaude }) {
  disse = String(disse || '').trim().slice(0, 1500);
  if (!disse) throw new Error('Escreva o que a pessoa disse.');
  const pedido = montarPedido({ lead, etapa, disse, contexto: String(contexto || '').slice(0, 1500), proprias });
  const pasta = path.join(ws.pasta, 'tmp', 'copiloto');
  fs.mkdirSync(pasta, { recursive: true });
  const texto = await executar({ claude: acharClaude(ws.config() || {}), pedido, pasta });
  ws.registro.anotar({ acao: 'copiloto-ia', regra: 'pedido-do-usuario', detalhe: { lead: lead.id, etapa } });
  return texto.trim();
}

function rodarClaude({ claude, pedido, pasta, limite = 90_000 }) {
  return new Promise((resolve, reject) => {
    const args = ['-p', '--model', 'sonnet', '--tools', '', '--setting-sources', '', '--no-session-persistence', '--system-prompt', SISTEMA];
    let saida = '';
    let erro = '';
    let p;
    try {
      p = spawn(claude, args, { cwd: pasta, windowsHide: true, shell: false });
    } catch (e) {
      return reject(new Error(semClaude(e)));
    }
    const relogio = setTimeout(() => { p.kill(); reject(new Error('O Claude demorou demais. Tente de novo ou use uma resposta pronta.')); }, limite);
    p.stdout.on('data', (d) => { saida += d; });
    p.stderr.on('data', (d) => { erro += d; });
    p.on('error', (e) => { clearTimeout(relogio); reject(new Error(semClaude(e))); });
    p.on('close', (code) => {
      clearTimeout(relogio);
      const tudo = `${saida}\n${erro}`;
      if (/not logged in|\/login|invalid api key|authentication/i.test(tudo)) return reject(new Error('O Claude Code deste computador não está logado. Abra o PowerShell, rode "claude" e faça o login com a sua conta.'));
      if (code !== 0 || !saida.trim()) return reject(new Error(`O Claude não respondeu (${(erro || saida).trim().slice(0, 200) || `código ${code}`}).`));
      resolve(saida);
    });
    p.stdin.end(pedido);
  });
}

function semClaude(e) {
  return e?.code === 'ENOENT' ? 'O Claude Code não está instalado neste computador (ou não está no PATH). Instale e faça o login uma vez; depois o botão funciona.' : `Não consegui abrir o Claude: ${e?.message || e}`;
}
