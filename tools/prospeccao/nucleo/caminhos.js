import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ_FERRAMENTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAIZ_REPO = path.resolve(RAIZ_FERRAMENTA, '..', '..');

/** Pasta de dados pessoais/operacionais. Ignorada pelo Git. */
export function pastaDados() {
  return process.env.PROSPECCAO_DADOS
    ? path.resolve(process.env.PROSPECCAO_DADOS)
    : path.join(RAIZ_FERRAMENTA, '.dados');
}

export function pastaWorkspace(id) {
  if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new Error(`workspace inválido: ${id}`);
  return path.join(pastaDados(), 'workspaces', id);
}

export function chromeExecutavel() {
  return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
}
