import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ_FERRAMENTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAIZ_REPO = path.resolve(RAIZ_FERRAMENTA, '..', '..');

/**
 * Pasta de dados pessoais/operacionais, sempre fora do Git.
 * Windows: %LOCALAPPDATA%\GB-Digital\prospeccao (sobrevive a qualquer checkout ou worktree).
 * Outros sistemas: tools/prospeccao/.dados (ignorada pelo Git). PROSPECCAO_DADOS sobrepõe as duas.
 */
export function pastaDados() {
  if (process.env.PROSPECCAO_DADOS) return path.resolve(process.env.PROSPECCAO_DADOS);
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) return path.join(process.env.LOCALAPPDATA, 'GB-Digital', 'prospeccao');
  return path.join(RAIZ_FERRAMENTA, '.dados');
}

export function pastaWorkspace(id) {
  if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new Error(`workspace inválido: ${id}`);
  return path.join(pastaDados(), 'workspaces', id);
}

export function chromeExecutavel() {
  return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
}
