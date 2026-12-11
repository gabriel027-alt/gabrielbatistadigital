#!/usr/bin/env node
// Um comando: `npm run prospeccao` (na raiz do repositório).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { Workspace } from './nucleo/workspace.js';
import { pastaDados } from './nucleo/caminhos.js';
import { criarServidor } from './interface/servidor.js';
import { avaliarRiscos } from './regras/operacoes.js';

const idWorkspace = process.env.PROSPECCAO_WORKSPACE || 'gabriel';
const porta = Number(process.env.PROSPECCAO_PORTA || 4317);

// Abre no Chrome, onde o Gabriel trabalha (pedido de 11/12/2026); sem Chrome, no navegador padrão.
const CHROME = [
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
].find((p) => existsSync(p));
const abrir = (url) => {
  if (!process.argv.includes('--sem-navegador') && process.platform === 'win32') {
    if (CHROME) spawn(CHROME, [url], { detached: true, stdio: 'ignore' }).unref();
    else spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
};

const ws = Workspace.garantir(idWorkspace);
const pausa = avaliarRiscos(ws);
const app = criarServidor({ ws, porta });
let url;
let endereco;
try {
  ({ url, endereco } = await app.iniciar());
} catch (erro) {
  if (erro.code !== 'EADDRINUSE') throw erro;
  // Já existe uma ferramenta aberta nesta porta: só abre o navegador nela.
  const jaAberta = `http://127.0.0.1:${porta}/`;
  console.log(`\nA ferramenta já está aberta em ${jaAberta}. Abrindo o navegador nela.`);
  console.log('Para fechar a que está aberta, feche o terminal onde ela roda (ou Ctrl+C nele).\n');
  abrir(jaAberta);
  process.exit(0);
}

console.log(`\nProspecção · workspace "${idWorkspace}"`);
console.log(`Aberto só neste computador: ${url} (escutando em ${endereco})`);
console.log(`Dados (fora do Git): ${pastaDados()}`);
console.log(`Modo de ensaio: ${ws.config().regras.ensaio ? 'ligado' : 'desligado'}${pausa ? ` · PAUSADO: ${pausa}` : ''}`);
console.log('Para parar: Ctrl+C\n');

abrir(url);

// Pulso: enquanto a ferramenta estiver aberta, confere a cada 5 minutos se há aviso para mandar
// (manhã, fim do dia, urgências). Cada aviso sai uma vez só, mesmo com a tarefa do Windows rodando junto.
const { verificarAvisos } = await import('./pulso/avisos.js');
const conferirAvisos = () => verificarAvisos(ws)
  .then((r) => r.forEach((x) => console.log(`Aviso (${x.tipo}): ${x.titulo} · ok: ${x.ok.join(', ') || '—'}${x.erros.length ? ` · falhou: ${x.erros.map((e) => e.erro).join(' · ')}` : ''}`)))
  .catch((e) => console.error(`Avisos: ${e.message}`));
setTimeout(conferirAvisos, 20000).unref();
setInterval(conferirAvisos, 5 * 60000).unref();
