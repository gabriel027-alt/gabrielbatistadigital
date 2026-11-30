#!/usr/bin/env node
// Um comando: `npm run prospeccao` (na raiz do repositório).
import { spawn } from 'node:child_process';
import { Workspace } from './nucleo/workspace.js';
import { pastaDados } from './nucleo/caminhos.js';
import { criarServidor } from './interface/servidor.js';
import { avaliarRiscos } from './regras/operacoes.js';

const idWorkspace = process.env.PROSPECCAO_WORKSPACE || 'gabriel';
const porta = Number(process.env.PROSPECCAO_PORTA || 4317);

const ws = Workspace.garantir(idWorkspace);
const pausa = avaliarRiscos(ws);
const app = criarServidor({ ws, porta });
const { url, endereco } = await app.iniciar();

console.log(`\nProspecção · workspace "${idWorkspace}"`);
console.log(`Aberto só neste computador: ${url} (escutando em ${endereco})`);
console.log(`Dados (fora do Git): ${pastaDados()}`);
console.log(`Modo de ensaio: ${ws.config().regras.ensaio ? 'ligado' : 'desligado'}${pausa ? ` · PAUSADO: ${pausa}` : ''}`);
console.log('Para parar: Ctrl+C\n');

if (!process.argv.includes('--sem-navegador') && process.platform === 'win32') {
  spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}
