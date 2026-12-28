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
import { criarCanalWeb } from './whatsapp-web.js';

const ws = Workspace.garantir(process.env.PROSPECCAO_WORKSPACE || 'gabriel');

// `--log`: rodando pela tarefa do Windows (sem janela), grava tudo em agente.log no workspace.
if (process.argv.includes('--log')) {
  const arquivo = path.join(ws.pasta, 'agente.log');
  const gravar = (...a) => { try { fs.appendFileSync(arquivo, `${new Date().toISOString()} ${a.join(' ')}\n`); } catch { /* sem disco: segue */ } };
  const [log, erro] = [console.log, console.error];
  console.log = (...a) => { gravar(...a); log(...a); };
  console.error = (...a) => { gravar(...a); erro(...a); };
  process.on('uncaughtException', (e) => { gravar('[agente] erro fatal:', e.stack || e.message); process.exit(1); });
}
const p = ws.privado();
// Canal: 'web' = o chip está no app do celular e o agente entra como aparelho conectado (decisão do Gabriel, 28/12);
// sem isso, a API oficial da Meta, com o webhook pelo túnel.
const viaWeb = p.agenteCanal === 'web';
const exigidos = viaWeb ? [['telegramToken', 'Telegram (Pulso)']] : [['agenteToken', 'token da Meta'], ['agenteAppSecret', 'chave secreta do app'], ['agenteNumeroId', 'ID do número'], ['telegramToken', 'Telegram (Pulso)']];
const faltam = exigidos.filter(([k]) => !p[k]).map(([, n]) => n);
const verify = garantirVerifyToken(ws);
let agente = null;
const canalWeb = viaWeb ? criarCanalWeb({
  ws,
  aoReceber: (m) => agente.enfileirar(() => agente.tratarRecebida(m)),
  aoEnviarDoGabriel: (m) => agente.enfileirar(() => agente.tratarDoGabriel(m)),
  aoEstado: (estado, d = {}) => {
    if (estado === 'saiu') return agente.avisar(`🚨 O WhatsApp desconectou o agente do chip (código ${d.codigo ?? '?'}). Ele parou de responder.\n\nSe foi você que tirou o aparelho conectado, tudo bem. Se não, abra o WhatsApp Business do chip e veja se há aviso de restrição. Para ligar de novo: tela Conversas → ler o QR code.`);
    if (estado === 'instavel') return agente.avisar('⚠️ A conexão do agente com o WhatsApp está caindo e voltando. Confira a internet do notebook.');
    return null;
  },
}) : null;
agente = criarAgente({ ws, canalWeb });
if (canalWeb) { canalWeb.ligar().catch((e) => console.error(`[agente-web] não liguei: ${e.message}`)); console.log('[agente] canal: aparelho conectado (o chip fica no app do celular)'); }
const estado = path.join(ws.pasta, 'agente-estado.json');

agente.servidor().listen(PORTA_AGENTE, '127.0.0.1', () => {
  console.log(`[agente] ouvindo em http://127.0.0.1:${PORTA_AGENTE}/webhook`);
  if (faltam.length) console.log(`[agente] falta em Configurações → Agente: ${faltam.join(', ')}`);
});
// Respostas do Gabriel: ele responde aos avisos no Telegram e o agente manda pelo número da Meta.
agente.ouvirTelegram();
console.log('[agente] escutando as suas respostas no Telegram');

/** O endereço do túnel muda a cada vez: avisa a Meta sozinho (precisa do ID do app e da chave secreta). */
async function atualizarCallback(url) {
  const q = ws.privado();
  if (!q.agenteAppId || !q.agenteAppSecret) return console.log('[agente] cole a URL acima na Meta (Webhook), porque falta o ID do app para atualizar sozinho.');
  const corpo = new URLSearchParams({ object: 'whatsapp_business_account', callback_url: url, verify_token: verify, fields: 'messages', access_token: `${q.agenteAppId}|${q.agenteAppSecret}` });
  // O endereço novo do túnel às vezes leva um minuto para existir na internet (a Meta responde "Failed to resolve host"):
  // tenta de novo, com espera crescente, por uns 8 minutos. Sem isso, a Meta fica no endereço velho e nada chega.
  const esperas = [8, 20, 30, 45, 60, 90, 120, 120];
  for (let i = 0; i < esperas.length; i += 1) {
    await new Promise((r) => setTimeout(r, esperas[i] * 1000));
    try {
      const r = await fetch(`https://graph.facebook.com/v24.0/${q.agenteAppId}/subscriptions`, { method: 'POST', body: corpo });
      const j = await r.json();
      if (j.success) return console.log('[agente] a Meta já está usando o endereço novo do túnel');
      console.log(`[agente] não consegui atualizar a Meta (tentativa ${i + 1} de ${esperas.length}): ${j.error?.message}`);
    } catch (e) { console.log(`[agente] não consegui atualizar a Meta (tentativa ${i + 1} de ${esperas.length}): ${e.message}`); }
  }
  // Túnel sem endereço na internet não se conserta sozinho: sai, e a tarefa do Windows religa em até 15 minutos com um túnel novo.
  console.log('[agente] desisti de atualizar a Meta com este túnel: saio para a tarefa do Windows me religar com um túnel novo (em até 15 minutos).');
  if (process.argv.includes('--log')) setTimeout(() => process.exit(1), 1000);
}

const cloudflared = [path.join(os.homedir(), 'GB-Digital', 'bin', 'cloudflared.exe')].find((c) => fs.existsSync(c));
// No canal do aparelho conectado, nada chega pela Meta: o túnel só liga com --com-tunel (clientes do atendente).
if (cloudflared && !process.argv.includes('--sem-tunel') && (!viaWeb || process.argv.includes('--com-tunel'))) {
  const t = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORTA_AGENTE}`], { windowsHide: true });
  const ler = (d) => {
    const achou = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (achou) {
      const url = `${achou[0]}/webhook`;
      fs.writeFileSync(estado, JSON.stringify({ url, desde: new Date().toISOString() }, null, 2));
      console.log(`[agente] túnel no ar. Na Meta, URL de callback: ${url}`);
      console.log(`[agente] Token de verificação: ${verify}`);
      atualizarCallback(url);
    }
  };
  t.stdout.on('data', ler);
  t.stderr.on('data', ler);
  t.on('close', (c) => console.error(`[agente] o túnel fechou (código ${c})`));
  process.on('exit', () => t.kill());
} else {
  console.log('[agente] sem túnel: o webhook só chega se outro túnel apontar para a porta 4320.');
}
