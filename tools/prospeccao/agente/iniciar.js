#!/usr/bin/env node
// `npm.cmd run prospeccao:agente`: liga o agente que responde no notebook e, se o cloudflared estiver
// em %USERPROFILE%\GB-Digital\bin, abre o túnel público que leva o webhook da Meta até ele.
// O endereço do túnel muda a cada vez que liga: cole o novo em Meta → WhatsApp → Configuração → Webhook.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Workspace } from '../nucleo/workspace.js';
import { criarAgente, garantirVerifyToken, PORTA_AGENTE } from './agente.js';

const ws = Workspace.garantir(process.env.PROSPECCAO_WORKSPACE || 'gabriel');
const p = ws.privado();
const faltam = [['agenteToken', 'token da Meta'], ['agenteAppSecret', 'chave secreta do app'], ['agenteNumeroId', 'ID do número'], ['telegramToken', 'Telegram (Pulso)']].filter(([k]) => !p[k]).map(([, n]) => n);
const verify = garantirVerifyToken(ws);
const agente = criarAgente({ ws });
const estado = path.join(ws.pasta, 'agente-estado.json');

agente.servidor().listen(PORTA_AGENTE, '127.0.0.1', () => {
  console.log(`[agente] ouvindo em http://127.0.0.1:${PORTA_AGENTE}/webhook`);
  if (faltam.length) console.log(`[agente] falta em Configurações → Agente: ${faltam.join(', ')}`);
});

const cloudflared = [path.join(os.homedir(), 'GB-Digital', 'bin', 'cloudflared.exe')].find((c) => fs.existsSync(c));
if (cloudflared && !process.argv.includes('--sem-tunel')) {
  const t = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORTA_AGENTE}`], { windowsHide: true });
  const ler = (d) => {
    const achou = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (achou) {
      const url = `${achou[0]}/webhook`;
      fs.writeFileSync(estado, JSON.stringify({ url, desde: new Date().toISOString() }, null, 2));
      console.log(`[agente] túnel no ar. Na Meta, URL de callback: ${url}`);
      console.log(`[agente] Token de verificação: ${verify}`);
    }
  };
  t.stdout.on('data', ler);
  t.stderr.on('data', ler);
  t.on('close', (c) => console.error(`[agente] o túnel fechou (código ${c})`));
  process.on('exit', () => t.kill());
} else {
  console.log('[agente] sem túnel: o webhook só chega se outro túnel apontar para a porta 4320.');
}
