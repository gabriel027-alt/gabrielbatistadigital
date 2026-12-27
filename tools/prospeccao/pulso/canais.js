import tls from 'node:tls';
import { execFile } from 'node:child_process';

/**
 * Canais dos avisos. Nenhum custa nada nem precisa de biblioteca nova:
 *   windows   notificação nativa do Windows (WinRT, pelo PowerShell; nada instalado);
 *   email     Gmail por SMTP com "senha de app" que o próprio Gabriel cria no Google (fica cifrada com DPAPI);
 *   telegram  bot do Telegram que o Gabriel cria no @BotFather (token cifrado com DPAPI).
 * WhatsApp para ele mesmo não existe aqui: exigiria automação do WhatsApp Web ou a API paga da Meta.
 */

// ---------- Windows ----------
const APP_ID = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe';
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function xmlNotificacao({ titulo, curto, link }) {
  return `<toast activationType="protocol" launch="${xml(link)}" duration="long"><visual><binding template="ToastGeneric"><text>${xml(titulo)}</text><text>${xml(curto || '')}</text></binding></visual></toast>`;
}

const SCRIPT_WINDOWS = `
$ErrorActionPreference = 'Stop'
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
$doc = New-Object Windows.Data.Xml.Dom.XmlDocument
$doc.LoadXml($env:AVISO_XML)
$n = [Windows.UI.Notifications.ToastNotification]::new($doc)
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($env:AVISO_APP).Show($n)
`;

export function avisarWindows(msg, { link = 'http://127.0.0.1:4317/pulso', executar = execFile } = {}) {
  if (process.platform !== 'win32') return Promise.reject(new Error('notificação do Windows só no Windows'));
  const codificado = Buffer.from(SCRIPT_WINDOWS, 'utf16le').toString('base64');
  return new Promise((resolve, reject) => {
    executar('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', codificado], {
      env: { ...process.env, AVISO_XML: xmlNotificacao({ ...msg, link }), AVISO_APP: APP_ID }, windowsHide: true, timeout: 30000,
    }, (erro, _out, err) => (erro ? reject(new Error(`Windows: ${String(err || erro.message).replace(/\s+/g, ' ').slice(0, 200)}`)) : resolve()));
  });
}

// ---------- E-mail (SMTP do Gmail) ----------
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

export function montarEmail({ de, para, titulo, corpo, data = new Date() }) {
  const linhas = b64(corpo).match(/.{1,76}/g) || [''];
  return [
    `From: Prospecção <${de}>`,
    `To: <${para}>`,
    `Subject: =?UTF-8?B?${b64(`[Prospecção] ${titulo}`)}?=`,
    `Date: ${data.toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...linhas,
  ].join('\r\n');
}

/** Conversa SMTP mínima (EHLO, AUTH LOGIN, MAIL, RCPT, DATA). `conectar` é trocável nos testes. */
export function enviarEmail({ usuario, senha, para, titulo, corpo }, { host = 'smtp.gmail.com', porta = 465, conectar = null, tempoMs = 30000 } = {}) {
  if (!usuario || !senha || !para) return Promise.reject(new Error('e-mail: falta o endereço ou a senha de app (Pulso → Como avisar)'));
  return new Promise((resolve, reject) => {
    const socket = conectar ? conectar() : tls.connect({ host, port: porta, servername: host });
    let buffer = '';
    let passo = 0;
    const senhaLimpa = senha.replace(/\s+/g, '');
    const comandos = [
      [220, `EHLO prospeccao.local`],
      [250, 'AUTH LOGIN'],
      [334, b64(usuario)],
      [334, b64(senhaLimpa)],
      [235, `MAIL FROM:<${usuario}>`],
      [250, `RCPT TO:<${para}>`],
      [250, 'DATA'],
      [354, `${montarEmail({ de: usuario, para, titulo, corpo }).replace(/^\./gm, '..')}\r\n.`],
      [250, 'QUIT'],
    ];
    const fim = (erro) => { clearTimeout(relogio); socket.destroy(); erro ? reject(erro) : resolve(); };
    const relogio = setTimeout(() => fim(new Error('e-mail: o servidor não respondeu a tempo')), tempoMs);
    socket.setEncoding('utf8');
    socket.on('error', (e) => fim(new Error(`e-mail: ${e.message}`)));
    socket.on('data', (pedaco) => {
      buffer += pedaco;
      // Resposta completa: última linha "NNN texto" (sem hífen depois do código).
      const linhas = buffer.split('\r\n').filter(Boolean);
      const ultima = linhas.at(-1) || '';
      if (!buffer.endsWith('\r\n') || !/^\d{3} /.test(ultima)) return;
      buffer = '';
      const codigo = Number(ultima.slice(0, 3));
      if (passo >= comandos.length) return fim();
      const [esperado, comando] = comandos[passo];
      if (codigo !== esperado) {
        const motivo = codigo === 535 ? 'o Google recusou o login: confira o e-mail e a senha de app (não é a senha normal da conta)' : ultima.slice(0, 160);
        return fim(new Error(`e-mail: ${motivo}`));
      }
      passo += 1;
      socket.write(`${comando}\r\n`);
      if (comando === 'QUIT') fim();
    });
  });
}

// ---------- Telegram ----------
/** Envia e devolve o id da mensagem no Telegram (o agente usa para saber a quem o Gabriel responde). */
export async function enviarTelegram({ token, chatId, texto, responderA }, { buscar = fetch } = {}) {
  if (!token || !chatId) throw new Error('Telegram: falta o token do bot ou a conversa (Pulso → Como avisar)');
  const r = await buscar(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: texto.slice(0, 4000), disable_web_page_preview: true, ...(responderA ? { reply_to_message_id: responderA } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram: ${j.description || `HTTP ${r.status}`}`);
  return j.result?.message_id ?? null;
}

/** Acha a conversa: o Gabriel manda qualquer mensagem ao bot e a ferramenta lê quem mandou. */
export async function descobrirConversaTelegram(token, { buscar = fetch } = {}) {
  if (!token) throw new Error('Telegram: cole o token do bot primeiro');
  const r = await buscar(`https://api.telegram.org/bot${token}/getUpdates`);
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram: ${j.description || `HTTP ${r.status}`}`);
  const ultima = [...(j.result || [])].reverse().find((u) => u.message?.chat?.id);
  if (!ultima) throw new Error('Telegram: nenhuma mensagem encontrada. Abra o seu bot no Telegram, toque em Começar (ou mande "oi") e tente de novo. Se você trocou o token, o Telegram apaga as mensagens anteriores: mande um "oi" novo.');
  return { chatId: String(ultima.message.chat.id), nome: ultima.message.chat.first_name || ultima.message.chat.username || '' };
}

/**
 * Envia por todos os canais ligados. Um canal com erro não impede os outros.
 * @returns {Promise<{ok:string[], erros:{canal:string, erro:string}[]}>}
 */
export async function enviarPorCanais(msg, { canais, privado = {}, link, fns = {} }) {
  const f = { windows: avisarWindows, email: enviarEmail, telegram: enviarTelegram, ...fns };
  const tarefas = [];
  if (canais.windows) tarefas.push(['windows', () => f.windows(msg, { link })]);
  if (canais.email) tarefas.push(['email', () => f.email({ usuario: privado.avisoEmail, senha: privado.avisoSenhaApp, para: privado.avisoEmailPara || privado.avisoEmail, titulo: msg.titulo, corpo: msg.corpo })]);
  if (canais.telegram) tarefas.push(['telegram', () => f.telegram({ token: privado.telegramToken, chatId: privado.telegramChatId, texto: `${msg.titulo}\n\n${msg.corpo}` })]);
  const ok = [];
  const erros = [];
  await Promise.all(tarefas.map(async ([canal, fn]) => {
    try { await fn(); ok.push(canal); } catch (e) { erros.push({ canal, erro: e.message }); }
  }));
  return { ok, erros };
}
