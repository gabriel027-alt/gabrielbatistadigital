import { execFileSync } from 'node:child_process';

/**
 * Proteção de dados do Windows (DPAPI, escopo do usuário atual).
 * Só a mesma conta do Windows, nesta máquina, consegue abrir o conteúdo.
 * Fora do Windows, recusa: não há fallback silencioso para texto puro.
 */
function powershell(script, entrada) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    input: entrada,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 20000,
  }).trim();
}

const CABECALHO = 'Add-Type -AssemblyName System.Security; $in = [Console]::In.ReadToEnd().Trim();';

export function dpapiDisponivel() {
  return process.platform === 'win32';
}

export function proteger(texto) {
  if (!dpapiDisponivel()) throw new Error('DPAPI só existe no Windows');
  const b64 = Buffer.from(texto, 'utf8').toString('base64');
  return powershell(
    `${CABECALHO} $b = [Convert]::FromBase64String($in); $p = [System.Security.Cryptography.ProtectedData]::Protect($b, $null, 'CurrentUser'); [Convert]::ToBase64String($p)`,
    b64,
  );
}

export function desproteger(cifrado) {
  if (!dpapiDisponivel()) throw new Error('DPAPI só existe no Windows');
  const b64 = powershell(
    `${CABECALHO} $b = [Convert]::FromBase64String($in); $p = [System.Security.Cryptography.ProtectedData]::Unprotect($b, $null, 'CurrentUser'); [Convert]::ToBase64String($p)`,
    cifrado,
  );
  return Buffer.from(b64, 'base64').toString('utf8');
}
