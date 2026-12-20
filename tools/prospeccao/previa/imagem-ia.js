// Gera uma imagem pelo Codex CLI logado na conta do ChatGPT do Gabriel (conta no limite do plano, sem chave de API).
// Só ambiente e detalhes (consultório, texturas, produtos): nunca o rosto de uma pessoa real.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PASTA_CODEX = path.join(os.homedir(), '.codex', 'generated_images');
const PROIBIDO = /\b(rosto|retrato|selfie|foto d[ae] (dra|dr|doutor)|a pr[oó]pria|parecid[ao] com)\b/i;

/** O pedido não pode pedir o rosto ou a imagem de uma pessoa real. */
export function pedidoPermitido(pedido = '') {
  return Boolean(String(pedido).trim()) && !PROIBIDO.test(pedido);
}

/** PNGs que o Codex criou depois de `desde` (ms), do mais novo ao mais velho. */
export function imagensNovas(desde, pasta = PASTA_CODEX) {
  if (!fs.existsSync(pasta)) return [];
  const achadas = [];
  for (const sub of fs.readdirSync(pasta, { withFileTypes: true })) {
    const dir = path.join(pasta, sub.name);
    const arquivos = sub.isDirectory() ? fs.readdirSync(dir).map((n) => path.join(dir, n)) : [dir];
    for (const a of arquivos) {
      if (!/\.(png|jpe?g|webp)$/i.test(a)) continue;
      const t = fs.statSync(a).mtimeMs;
      if (t >= desde) achadas.push({ a, t });
    }
  }
  return achadas.sort((x, y) => y.t - x.t).map((x) => x.a);
}

/** Script do Codex instalado pelo npm, rodado direto pelo Node (sem shell, para o pedido não ser quebrado nos espaços). */
function scriptCodex() {
  const js = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
  if (!fs.existsSync(js)) throw new Error('Codex CLI não instalado (npm install -g @openai/codex).');
  return js;
}

/** Pede uma imagem ao Codex e copia para `saida`. Devolve o caminho. */
export async function gerarImagemIA(pedido, saida, { tempoMax = 6 * 60 * 1000 } = {}) {
  if (!pedidoPermitido(pedido)) throw new Error('Pedido recusado: só ambiente e detalhes, nunca o rosto de uma pessoa real.');
  const inicio = Date.now() - 1000;
  const texto = `$imagegen Gere UMA imagem fotográfica realista. ${pedido} Sem pessoas, sem texto e sem logotipo. Não salve, não copie nem mova arquivos: só gere a imagem.`;
  await new Promise((ok, falha) => {
    const p = spawn(process.execPath, [scriptCodex(), 'exec', '--skip-git-repo-check', '-s', 'read-only', '-C', os.tmpdir(), texto], { windowsHide: true });
    p.stdin.end(); // sem isso o Codex espera texto pela entrada padrão
    let saidaTxt = '';
    p.stdout.on('data', (b) => { saidaTxt += b; });
    p.stderr.on('data', (b) => { saidaTxt += b; });
    const relogio = setTimeout(() => { p.kill(); falha(new Error('O Codex demorou demais para gerar a imagem.')); }, tempoMax);
    p.on('close', () => { clearTimeout(relogio); ok(saidaTxt); });
  });
  const [nova] = imagensNovas(inicio);
  if (!nova) throw new Error('O Codex não gerou imagem (login do ChatGPT, limite do plano ou imagem fora do plano).');
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.copyFileSync(nova, saida);
  return saida;
}
