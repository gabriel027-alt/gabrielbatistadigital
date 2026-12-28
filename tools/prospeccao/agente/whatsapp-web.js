// Canal do aparelho conectado: o chip do agente volta para o app do WhatsApp Business no celular, e o agente
// entra como um "aparelho conectado" (como o WhatsApp Web), pela biblioteca aberta Baileys.
// Decisão do Gabriel (28/12): assume o risco de cliente não oficial só neste chip. Por isso o canal só responde:
//  - nunca começa conversa (só manda para quem escreveu nos últimos 7 dias);
//  - "digitando…" e pausa antes de cada mensagem, como uma pessoa;
//  - no máximo LIMITE_POR_HORA mensagens por hora; passou disso, para e a conversa vai para o Gabriel;
//  - se o WhatsApp desconectar o aparelho (saiu, banido, restrição), não tenta de novo e avisa.
// A sessão (as chaves do aparelho conectado) fica no workspace, fora do Git: quem tiver a pasta lê as conversas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITE_POR_HORA = 20;
export const CONTATO_VALE_MS = 7 * 24 * 3600_000;
export const ATRASADA_MS = 30 * 60_000;

const digitos = (s) => String(s || '').replace(/\D/g, '');
/** DDD + últimos 8 dígitos: o mesmo número com ou sem o 9 e o 55. */
export function chaveNumero(n) {
  let d = digitos(n);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  return d.length >= 10 ? `${d.slice(0, 2)}${d.slice(-8)}` : d;
}

const usuario = (jid) => String(jid || '').split('@')[0].split(':')[0];
const ehPn = (jid) => /@s\.whatsapp\.net$/.test(String(jid || ''));
const ehLid = (jid) => /@lid$/.test(String(jid || ''));

/** O texto de uma mensagem do WhatsApp (texto, legenda, botão) e o tipo dela. */
export function lerConteudo(message = {}) {
  const m = message?.ephemeralMessage?.message || message?.viewOnceMessage?.message || message || {};
  const texto = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.buttonsResponseMessage?.selectedDisplayText || m.listResponseMessage?.title || m.templateButtonReplyMessage?.selectedDisplayText || '';
  const tipo = m.conversation || m.extendedTextMessage ? 'text' : m.imageMessage ? 'image' : m.audioMessage ? 'audio' : m.videoMessage ? 'video' : m.documentMessage ? 'document' : m.stickerMessage ? 'sticker' : m.reactionMessage ? 'reaction' : m.protocolMessage ? 'protocol' : 'outro';
  return { texto: String(texto || ''), tipo };
}

/** Pastas e arquivos do canal no workspace. */
export function arquivosDoCanal(ws) {
  return {
    sessao: path.join(ws.pasta, 'agente-web-sessao'),
    estado: path.join(ws.pasta, 'agente-web-estado.json'),
    qr: path.join(ws.pasta, 'agente-web-qr.png'),
    contatos: path.join(ws.pasta, 'agente-web-contatos.json'),
  };
}

/** O estado que a tela Conversas mostra (outro processo: lê do arquivo). */
export function lerEstado(ws) {
  try { return JSON.parse(fs.readFileSync(arquivosDoCanal(ws).estado, 'utf8')); } catch { return { estado: 'desligado' }; }
}

const PASTA_DEPS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web', 'node_modules');
async function carregarPadrao() {
  const baileys = await import(new URL(`file:///${path.join(PASTA_DEPS, '@whiskeysockets', 'baileys', 'lib', 'index.js').replace(/\\/g, '/')}`).href);
  const qrcode = await import(new URL(`file:///${path.join(PASTA_DEPS, 'qrcode', 'lib', 'index.js').replace(/\\/g, '/')}`).href);
  return { baileys: baileys.default?.makeWASocket ? baileys.default : baileys, qrcode: qrcode.default || qrcode };
}

/**
 * Liga o canal. `aoReceber(m)` recebe {de, id, texto, tipo, nome, em, atrasada};
 * `aoEnviarDoGabriel({para, texto})` quando o Gabriel escreve pelo celular; `aoEstado(estado, detalhe)` nas mudanças.
 */
export function criarCanalWeb({ ws, aoReceber, aoEnviarDoGabriel = async () => {}, aoEstado = async () => {}, carregar = carregarPadrao, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), agora = () => Date.now() }) {
  const arq = arquivosDoCanal(ws);
  let sock = null;
  let parado = false;
  let tentativas = 0;
  const proprios = new Set(); // ids das mensagens que o próprio agente mandou (o WhatsApp devolve como "fromMe")
  const envios = []; // horários dos envios da última hora

  const lerContatos = () => { try { return JSON.parse(fs.readFileSync(arq.contatos, 'utf8')); } catch { return {}; } };
  const salvarContato = (numero, jid) => {
    const c = lerContatos();
    c[chaveNumero(numero)] = { jid, numero: digitos(numero), em: agora() };
    fs.writeFileSync(arq.contatos, JSON.stringify(c, null, 2));
  };
  const gravarEstado = (estado, extra = {}) => {
    fs.writeFileSync(arq.estado, JSON.stringify({ estado, em: new Date(agora()).toISOString(), ...extra }, null, 2));
  };

  /** O número de telefone por trás do remetente (o WhatsApp às vezes manda só o "LID", um identificador interno). */
  async function numeroDe(key) {
    for (const jid of [key.remoteJid, key.remoteJidAlt, key.senderPn]) if (ehPn(jid)) return usuario(jid);
    if (ehLid(key.remoteJid)) {
      try { const pn = await sock?.signalRepository?.lidMapping?.getPNForLID(key.remoteJid); if (pn) return usuario(pn); } catch { /* sem mapa ainda */ }
    }
    return '';
  }

  async function tratarMensagens({ messages = [], type }) {
    if (type !== 'notify') return; // 'append' é histórico sincronizado: nunca responde
    for (const msg of messages) {
      const key = msg.key || {};
      const jid = key.remoteJid || '';
      if (!jid || /@g\.us$|@broadcast$|@newsletter$/.test(jid) || jid === 'status@broadcast') continue;
      const { texto, tipo } = lerConteudo(msg.message);
      if (tipo === 'protocol' || tipo === 'reaction') continue;
      const numero = await numeroDe(key);
      if (!numero) { console.error(`[agente-web] mensagem sem número de telefone (${jid}): ignorada`); continue; }
      if (key.fromMe) {
        if (proprios.has(key.id)) continue;
        await aoEnviarDoGabriel({ para: numero, texto: texto || `(${tipo})` });
        continue;
      }
      salvarContato(numero, jid);
      const em = Number(msg.messageTimestamp || 0) * 1000 || agora();
      await aoReceber({ de: numero, id: key.id, texto, tipo: tipo === 'outro' ? 'mensagem' : tipo, nome: msg.pushName || '', em, atrasada: agora() - em > ATRASADA_MS, chave: key });
    }
  }

  async function conectar() {
    const { baileys, qrcode } = await carregar();
    const { state, saveCreds } = await baileys.useMultiFileAuthState(arq.sessao);
    let version;
    try { ({ version } = await baileys.fetchLatestBaileysVersion()); } catch { /* usa a da biblioteca */ }
    const silencioso = { level: 'silent', trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {}, child() { return this; } };
    sock = baileys.makeWASocket({ auth: state, ...(version ? { version } : {}), logger: silencioso, browser: ['GB Agente', 'Chrome', '1.0'], markOnlineOnConnect: false, syncFullHistory: false });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('messages.upsert', (u) => { tratarMensagens(u).catch((e) => console.error(`[agente-web] ${e.stack || e.message}`)); });
    sock.ev.on('connection.update', async (u) => {
      if (u.qr) {
        try { await qrcode.toFile(arq.qr, u.qr, { width: 360, margin: 2 }); } catch (e) { console.error(`[agente-web] QR: ${e.message}`); }
        gravarEstado('qr');
        console.log('[agente-web] leia o QR code na tela Conversas da ferramenta (WhatsApp → Aparelhos conectados → Conectar um aparelho)');
      }
      if (u.connection === 'open') {
        tentativas = 0;
        try { fs.rmSync(arq.qr, { force: true }); } catch { /* já saiu */ }
        const numero = usuario(sock.user?.id);
        gravarEstado('conectado', { numero: numero ? `final ${numero.slice(-4)}` : '' });
        console.log('[agente-web] conectado ao WhatsApp');
        await aoEstado('conectado');
      }
      if (u.connection === 'close') {
        const codigo = u.lastDisconnect?.error?.output?.statusCode;
        const saiu = codigo === baileys.DisconnectReason.loggedOut || codigo === 401 || codigo === 403;
        if (saiu || parado) {
          gravarEstado(saiu ? 'saiu' : 'desligado', { codigo });
          if (saiu) {
            try { fs.rmSync(arq.sessao, { recursive: true, force: true }); } catch { /* sem sessão */ }
            console.error(`[agente-web] o WhatsApp desconectou o aparelho (código ${codigo}). Não tento de novo.`);
            await aoEstado('saiu', { codigo });
          }
          return;
        }
        tentativas += 1;
        const espera = Math.min(5 * 60_000, 3_000 * 2 ** Math.min(tentativas, 7));
        gravarEstado('reconectando', { codigo, tentativas });
        console.error(`[agente-web] conexão caiu (código ${codigo}); nova tentativa em ${Math.round(espera / 1000)} s`);
        if (tentativas === 4) await aoEstado('instavel', { codigo });
        await esperar(espera);
        if (!parado) conectar().catch((e) => console.error(`[agente-web] ${e.message}`));
      }
    });
  }

  function jidPara(para) {
    const c = lerContatos()[chaveNumero(para)];
    if (!c) throw new Error('esse número nunca escreveu para o agente: pelo canal do aparelho conectado, o agente só responde, nunca começa conversa');
    if (agora() - (c.em || 0) > CONTATO_VALE_MS) throw new Error('a última mensagem dessa pessoa tem mais de 7 dias: retome você pelo celular');
    return c.jid;
  }

  function contarEnvio() {
    const limite = agora() - 3600_000;
    while (envios.length && envios[0] < limite) envios.shift();
    if (envios.length >= LIMITE_POR_HORA) throw new Error(`o agente já mandou ${LIMITE_POR_HORA} mensagens na última hora; parei por segurança do chip`);
    envios.push(agora());
  }

  function exigirConexao() {
    if (!sock || lerEstado(ws).estado !== 'conectado') throw new Error('o WhatsApp do agente não está conectado (veja a tela Conversas)');
  }

  /** "Digitando…" por um tempo proporcional ao texto (2 a 8 segundos), como uma pessoa. */
  async function digitar(jid, texto) {
    try {
      await sock.presenceSubscribe?.(jid);
      await sock.sendPresenceUpdate('composing', jid);
      await esperar(Math.min(8_000, Math.max(2_000, String(texto || '').length * 45)));
      await sock.sendPresenceUpdate('paused', jid);
    } catch { /* só um enfeite */ }
  }

  async function enviarTexto({ para, texto }) {
    exigirConexao();
    const jid = jidPara(para);
    contarEnvio();
    await digitar(jid, texto);
    const r = await sock.sendMessage(jid, { text: texto });
    if (r?.key?.id) proprios.add(r.key.id);
    return r;
  }

  async function enviarImagem({ para, arquivo, legenda }) {
    exigirConexao();
    const jid = jidPara(para);
    contarEnvio();
    await digitar(jid, legenda);
    const r = await sock.sendMessage(jid, { image: fs.readFileSync(arquivo), caption: legenda || undefined });
    if (r?.key?.id) proprios.add(r.key.id);
    return r;
  }

  /** Marca como lida (os dois risquinhos azuis). */
  async function marcarLida({ chave }) {
    try { if (sock && chave) await sock.readMessages([chave]); } catch { /* só um enfeite */ }
  }

  return {
    ligar: () => conectar(),
    parar: () => { parado = true; try { sock?.end?.(undefined); } catch { /* já fechado */ } },
    enviarTexto,
    enviarImagem,
    marcarLida,
    _tratarMensagens: tratarMensagens,
    _definirSocket: (s) => { sock = s; },
  };
}
