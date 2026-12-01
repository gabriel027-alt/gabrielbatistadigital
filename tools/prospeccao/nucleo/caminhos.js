import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

export const RAIZ_FERRAMENTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAIZ_REPO = path.resolve(RAIZ_FERRAMENTA, '..', '..');

/**
 * Pasta de dados pessoais/operacionais, sempre fora do Git.
 * Windows: %USERPROFILE%\GB-Digital\prospeccao. Não fica em AppData de propósito: programas
 * abertos por apps empacotados (como o app Claude) têm o AppData redirecionado para uma pasta
 * privada do pacote, e a ferramenta acabaria com dois workspaces diferentes.
 * Outros sistemas: tools/prospeccao/.dados (ignorada pelo Git). PROSPECCAO_DADOS sobrepõe as duas.
 */
export function pastaDados() {
  if (process.env.PROSPECCAO_DADOS) return path.resolve(process.env.PROSPECCAO_DADOS);
  if (process.platform === 'win32') return path.join(os.homedir(), 'GB-Digital', 'prospeccao');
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
