// Agente que responde: recebe o webhook da Meta, decide com o cérebro, responde e avisa o Gabriel no Telegram.
// Roda no notebook (sem VPS por enquanto), só em 127.0.0.1; o túnel do Cloudflare leva o webhook até aqui.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { Colecao } from '../nucleo/armazenamento.js';
import { registrarResultado } from '../regras/operacoes.js';
import { enviarTelegram } from '../pulso/canais.js';
import { decidir, ETAPAS } from './cerebro.js';
import * as wa from './whatsapp.js';
import * as cad from '../atendente/cadastro.js';
import { criarAtendentes } from '../atendente/atendente.js';
import * as demo from '../atendente/demo.js';
import * as caixa from './caixa.js';

export const PORTA_AGENTE = caixa.PORTA_AGENTE;
const digitos = (s) => String(s || '').replace(/\D/g, '');

/** Mesmo número com ou sem o 9 e o 55: compara DDD + últimos 8 dígitos. */
export function mesmoNumero(a, b) {
  const chave = (n) => {
    let d = digitos(n);
    if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
    return d.length >= 10 ? `${d.slice(0, 2)}${d.slice(-8)}` : d;
  };
  return Boolean(digitos(a)) && chave(a) === chave(b);
}

/**
 * canalWeb: o canal do aparelho conectado (whatsapp-web.js). Sem ele, o agente responde pela API oficial da Meta.
 */
export function criarAgente({ ws, buscar = fetch, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), atrasoMs = [35_000, 80_000], canalWeb = null }) {
  const conversas = new Colecao(ws.pasta, 'agente-conversas', 'conv', ws.relogio);
  // A tela de Configurações roda em outro processo: relê o cofre quando o arquivo muda.
  let mtime = 0;
  const pv = () => {
    try { const m = fs.statSync(path.join(ws.pasta, 'privado.dpapi')).mtimeMs; if (m !== mtime) { mtime = m; ws._privado = null; } } catch { /* sem cofre ainda */ }
    return ws.privado();
  };
  const opcoes = { buscar };
  // Por onde sai cada mensagem do número do Gabriel: o aparelho conectado (celular) ou a API da Meta.
  const envio = {
    texto: (para, texto) => (canalWeb ? canalWeb.enviarTexto({ para, texto }) : wa.enviarTexto({ token: pv().agenteToken, numeroId: pv().agenteNumeroId, para, texto }, opcoes)),
    imagem: (para, arquivo, legenda) => (canalWeb ? canalWeb.enviarImagem({ para, arquivo, legenda }) : wa.enviarImagem({ token: pv().agenteToken, numeroId: pv().agenteNumeroId, para, arquivo, legenda }, opcoes)),
    lida: (m) => (canalWeb ? canalWeb.marcarLida(m) : wa.marcarLidaDigitando({ token: pv().agenteToken, numeroId: pv().agenteNumeroId, mensagemId: m.id }, opcoes)),
  };
  const responderCaixa = (chave, texto, origem) => caixa.responder(ws, chave, texto, { buscar, origem, enviar: (para, t) => envio.texto(para, t) });

  // O número da Meta não fica no app do celular: o Gabriel responde pelo Telegram, tocando em "Responder" no aviso.
  const arqTelegram = path.join(ws.pasta, 'agente-telegram.json');
  const lerTg = () => { try { return JSON.parse(fs.readFileSync(arqTelegram, 'utf8')); } catch { return { offset: 0, avisos: {} }; } };
  const salvarTg = (s) => fs.writeFileSync(arqTelegram, JSON.stringify(s, null, 2));

  /**
   * Manda o aviso (por padrão ao Gabriel; `chatId` manda ao dono de um cliente). Com `alvo` ({numero, teste, cliente}),
   * guarda a quem ele se refere para a resposta. O id da mensagem do Telegram só é único dentro da conversa: a chave é "chat:id".
   */
  const avisar = async (texto, alvo = null, responderA = null, chatId = null) => {
    const p = pv();
    const chat = String(chatId || p.telegramChatId || '');
    try {
      const id = await enviarTelegram({ token: p.telegramToken, chatId: chat, texto: alvo ? `${texto}\n\n↩️ Para responder, deslize esta mensagem para a esquerda (ou toque nela → Responder) e escreva.` : texto, responderA }, { buscar });
      if (alvo && id) {
        const s = lerTg();
        s.avisos[`${chat}:${id}`] = { numero: digitos(alvo.numero), teste: Boolean(alvo.teste), ...(alvo.cliente ? { cliente: alvo.cliente } : {}), em: ws.relogio() };
        const chaves = Object.keys(s.avisos);
        if (chaves.length > 300) for (const k of chaves.sort((a, b) => (s.avisos[a].em || 0) - (s.avisos[b].em || 0)).slice(0, chaves.length - 300)) delete s.avisos[k];
        salvarTg(s);
      }
      return id;
    } catch (e) { console.error(`[agente] Telegram: ${e.message}`); return null; }
  };
  /** A quem se refere o aviso respondido (avisos antigos, de antes de 28/12, ficaram só com o id). */
  const alvoDoAviso = (chatId, idAviso) => {
    const s = lerTg();
    return s.avisos[`${chatId}:${idAviso}`] || (String(chatId) === String(pv().telegramChatId) ? s.avisos[idAviso] : null) || null;
  };

  // Clientes do atendente: o mesmo servidor e o mesmo bot, separados pelo ID do número e pela conversa do dono.
  const atendentes = criarAtendentes({ ws, buscar, esperar, avisar, chatGabriel: () => pv().telegramChatId });

  /** O lead dono do número; no modo de teste, o número do Gabriel vira uma doutora de mentira. */
  const acharLead = (numero) => {
    const p = pv();
    if (p.agenteTesteNumero && mesmoNumero(numero, p.agenteTesteNumero)) {
      const base = p.agenteTesteLead ? ws.leads.obter(p.agenteTesteLead) : null;
      return { teste: true, lead: { id: base?.id || null, contatoNome: 'Dra. Teste', cidade: base?.cidade || 'Montes Claros', nicho: base?.nicho || 'harmonização facial', agente: base?.agente } };
    }
    const lead = ws.leads.todos().find((l) => l.whatsapp?.numero && mesmoNumero(numero, l.whatsapp.numero));
    return lead ? { teste: false, lead } : null;
  };

  const previaDe = (lead) => (lead?.id ? path.join(ws.pastaCapturas, lead.id, 'previa-celular.png') : '');

  const conversaDe = (numero, achado) => {
    const existente = conversas.todos().find((c) => mesmoNumero(c.numero, numero));
    if (existente) return existente;
    return conversas.inserir({ numero: digitos(numero), leadId: achado.lead.id, teste: achado.teste, etapa: 'elogio-enviado', respostasAgente: 0, vistos: [], historico: [] });
  };

  const nomeDe = (achado, nome) => `${achado?.lead?.contatoNome || nome || 'Alguém'}${achado?.lead?.cidade ? ` (${String(achado.lead.cidade).split(/[-,/]/)[0].trim()})` : ''}${achado?.teste ? ' [TESTE]' : ''}`;

  /**
   * Demonstração ao vivo no número do Gabriel: "demonstração" abre, "SAIR" fecha, e até lá (ou por 24 horas)
   * a pessoa conversa com o atendente da clínica de exemplo. Devolve null quando a mensagem não é da demonstração.
   */
  async function tratarDemo(m) {
    const p = pv();
    const cfg = demo.cfgDemo(p);
    const col = atendentes.conversasDe(cfg);
    const c = col.todos().find((x) => mesmoNumero(x.numero, m.de));
    const ultima = c ? Date.parse([...(c.historico || [])].at(-1)?.em || 0) || 0 : 0;
    const ativa = c && c.etapa !== 'encerrada' && ws.relogio() - ultima < demo.DURACAO_DEMO_MS;
    const enviar = (texto) => envio.texto(m.de, texto);
    const agora = new Date(ws.relogio()).toISOString();

    if (ativa && demo.ehSairDemo(m.texto)) {
      try { await enviar(demo.SAIDA_DEMO); } catch (e) { console.error(`[agente] demonstração: ${e.message}`); }
      col.atualizar(c.id, (x) => ({ ...x, etapa: 'encerrada', vistos: [...(x.vistos || []), m.id].slice(-50), historico: [...(x.historico || []), { de: 'cliente', texto: m.texto, em: agora }, { de: 'atendente', texto: demo.SAIDA_DEMO, em: agora }] }));
      await avisar(`👋 [Demonstração] ${m.nome || 'Alguém'} saiu da demonstração. Ela fica com você: responda deslizando este aviso, se quiser.`, { numero: m.de, cliente: 'demo' });
      return { acao: 'demo-saiu' };
    }
    if (ativa) return atendentes.tratarRecebida(cfg, m);
    if (!demo.ehGatilhoDemo(m.texto)) return null;

    try { await enviar(demo.ABERTURA_DEMO); } catch (e) {
      await avisar(`⚠️ [Demonstração] ${m.nome || 'Alguém'} pediu a demonstração, mas o envio falhou: ${e.message}`, { numero: m.de });
      return { acao: 'erro', erro: e.message };
    }
    const historico = [{ de: 'cliente', texto: m.texto, em: agora }, { de: 'atendente', texto: demo.ABERTURA_DEMO, em: agora }];
    if (c) col.atualizar(c.id, (x) => ({ ...x, etapa: 'atendendo', saudou: true, convidou: false, semEntender: 0, ultimaIntencao: null, ultimaDoDono: null, vistos: [...(x.vistos || []), m.id].slice(-50), historico: [...(x.historico || []), ...historico] }));
    else col.inserir({ numero: digitos(m.de), nome: m.nome || '', etapa: 'atendendo', saudou: true, historico, vistos: [m.id], passagens: [] });
    ws.registro.anotar({ acao: 'demo-aberta', regra: 'atendente-so-fala-o-aprovado', ator: 'atendente', alvo: 'demo', detalhe: {} });
    await avisar(`👀 [Demonstração] ${m.nome || 'Alguém'} abriu a demonstração do atendente:\n"${m.texto}"\n\nÉ sinal de interesse. Eu te aviso se pedir para fechar ou falar com você.`, { numero: m.de, cliente: 'demo' });
    return { acao: 'demo-aberta' };
  }

  async function tratarRecebida(m) {
    // Mensagem num número de cliente: vai para o atendente dele. Sem ID (testes antigos) ou no número do Gabriel: prospecção.
    const meu = String(pv().agenteNumeroId || '');
    if (m.numeroId && m.numeroId !== meu) {
      const cfg = cad.porNumeroId(ws, m.numeroId);
      if (cfg) return atendentes.tratarRecebida(cfg, m);
      await avisar(`📩 Chegou mensagem num número que não é o seu nem de um cliente cadastrado (ID ${m.numeroId}). Ninguém respondeu.`);
      return { acao: 'numero-desconhecido' };
    }
    const emDemo = await tratarDemo(m);
    if (emDemo) return emDemo;
    const achado = acharLead(m.de);
    if (!achado) {
      // Fica na caixa de conversas da ferramenta, para o Gabriel responder pelo PC.
      caixa.registrarOutro(ws, m, { motivo: 'fora-da-prospeccao' });
      await avisar(`📩 Número fora da prospecção escreveu (${m.nome || 'sem nome'}):\n"${m.texto || `(${m.tipo})`}"\n\nO agente não responde quem não é lead.`, { numero: m.de });
      return { acao: 'desconhecido' };
    }
    if (!achado.teste && ['recusou', 'descartado', 'suprimido'].includes(achado.lead.estado)) {
      caixa.registrarOutro(ws, m, { motivo: 'fora-da-sequencia', leadId: achado.lead.id });
      await avisar(`📩 ${nomeDe(achado, m.nome)} escreveu, mas está como "${achado.lead.estado}":\n"${m.texto || `(${m.tipo})`}"\n\nO agente não responde. Veja você.`, { numero: m.de });
      return { acao: 'fora-da-sequencia' };
    }
    let conversa = conversaDe(m.de, achado);
    if ((conversa.vistos || []).includes(m.id)) return { acao: 'repetida' };
    if (m.atrasada) {
      // Chegou enquanto o agente estava desligado: responder horas depois atropela o que o Gabriel já pode ter feito.
      conversas.atualizar(conversa.id, (c) => ({ ...c, vistos: [...(c.vistos || []), m.id].slice(-50), historico: [...(c.historico || []), { de: 'ela', texto: m.texto || `(${m.tipo})`, em: new Date(m.em || ws.relogio()).toISOString() }] }));
      await avisar(`⏰ ${nomeDe(achado, m.nome)} escreveu enquanto o agente estava desligado:\n"${m.texto || `(${m.tipo})`}"\n\nNão respondi, para não atropelar a conversa. Responda você (deslize este aviso, ou pelo celular).`, { numero: m.de, teste: achado.teste });
      return { acao: 'atrasada' };
    }
    const temPrevia = fs.existsSync(previaDe(achado.lead));
    const d = decidir({ conversa, lead: achado.lead, texto: m.texto, temPrevia });
    conversa = conversas.atualizar(conversa.id, (c) => ({ ...c, vistos: [...(c.vistos || []), m.id].slice(-50), historico: [...(c.historico || []), { de: 'ela', texto: m.texto || `(${m.tipo})`, em: new Date(ws.relogio()).toISOString() }] }));

    const enviados = [];
    const p = pv();
    // A Meta entrega o número brasileiro sem o 9; a lista de teste dela só aceita o número com o 9.
    const para = achado.teste ? p.agenteTesteNumero : m.de;
    if (d.enviar.length) {
      await envio.lida(m);
      const [min, max] = achado.teste ? [3_000, 6_000] : atrasoMs;
      await esperar(min + Math.random() * (max - min));
      for (const e of d.enviar) {
        try {
          if (e.imagem) await envio.imagem(para, previaDe(achado.lead), e.texto);
          else await envio.texto(para, e.texto);
          enviados.push(e.imagem ? `[prévia] ${e.texto}` : e.texto);
        } catch (erro) {
          console.error(`[agente] envio falhou: ${erro.message}`);
          await avisar(`⚠️ O agente não conseguiu responder ${nomeDe(achado, m.nome)}: ${erro.message}\nEla escreveu: "${m.texto}"\nA conversa agora é sua.`, { numero: m.de, teste: achado.teste });
          conversas.atualizar(conversa.id, { etapa: 'com-gabriel' });
          return { acao: 'erro', erro: erro.message };
        }
      }
    }

    conversas.atualizar(conversa.id, (c) => ({
      ...c,
      etapa: d.etapa,
      ...(d.dores ? { dores: d.dores } : {}),
      respostasAgente: (c.respostasAgente || 0) + enviados.length,
      historico: [...c.historico, ...enviados.map((t) => ({ de: 'agente', texto: t, em: new Date(ws.relogio()).toISOString() }))],
    }));
    if (!achado.teste && d.resultado && achado.lead.id) {
      const atual = ws.leads.obter(achado.lead.id);
      const jaTem = atual?.resultado?.tipo;
      if (d.resultado !== 'outra' || !jaTem) {
        try { registrarResultado(ws, achado.lead.id, d.resultado, `Agente: ${d.motivo}. Ela: "${String(m.texto).slice(0, 200)}"`, 'agente'); } catch (e) { console.error(`[agente] resultado: ${e.message}`); }
      }
    }
    ws.registro.anotar({ acao: 'agente-respondeu', regra: 'agente-so-responde-depois-da-resposta', ator: 'agente', alvo: achado.lead.id || 'teste', detalhe: { tipo: d.tipo, etapa: d.etapa, enviadas: enviados.length } });

    if (d.avisar !== 'nada') {
      const icone = d.avisar === 'urgente' ? (d.tipo === 'preco' ? '💰' : d.tipo === 'interesse' ? '🔥' : '🙋') : '💬';
      const linhas = [
        `${icone} ${nomeDe(achado, m.nome)} escreveu:`,
        `"${m.texto || `(${m.tipo})`}"`,
        enviados.length ? `\nO agente respondeu:\n${enviados.map((t) => `"${t}"`).join('\n')}` : '\nO agente não respondeu.',
        `\n${d.motivo}.`,
        d.etapa === 'com-gabriel' ? 'A conversa agora é sua.' : `Etapa: ${ETAPAS[d.etapa]}. Se responder você, o agente para nesta conversa.`,
      ];
      await avisar(linhas.join('\n'), { numero: m.de, teste: achado.teste });
    }
    return { acao: 'tratada', decisao: d, enviados };
  }

  /** Quando o Gabriel escreve pelo app no mesmo número, a conversa passa a ser dele. */
  async function tratarDoGabriel(m) {
    const c = conversas.todos().find((x) => mesmoNumero(x.numero, m.para));
    if (c && c.etapa !== 'com-gabriel' && c.etapa !== 'encerrada') conversas.atualizar(c.id, { etapa: 'com-gabriel' });
  }

  /** Uma mensagem do Gabriel ao bot: se for resposta a um aviso, vai para a pessoa pelo número da Meta. */
  async function tratarTelegram(u) {
    const p = pv();
    const msg = u.message;
    if (!msg) return { acao: 'ignorada' };
    const chatId = String(msg.chat?.id ?? '');
    const texto = String(msg.text || '').trim();
    // O dono de um cliente liga os avisos mandando "/start <código>" ao bot.
    const codigo = texto.match(/^\/start\s+(\S+)/)?.[1];
    if (codigo) {
      const cfg = await atendentes.vincular({ chatId, codigo, responderA: msg.message_id });
      return cfg ? { acao: 'vinculado', cliente: cfg.id } : { acao: 'ignorada' };
    }
    const ehGabriel = chatId === String(p.telegramChatId);
    if (!ehGabriel && !cad.porChat(ws, chatId).length) return { acao: 'ignorada' };
    const responderAqui = (t) => avisar(t, null, msg.message_id, chatId);
    if (!texto || texto.startsWith('/')) {
      if (!texto) await responderAqui(ehGabriel ? 'Por aqui só vai texto. Foto, áudio ou vídeo: mande você pelo WhatsApp de outro número ou me peça no Claude.' : 'Por aqui só vai texto.');
      return { acao: 'sem-texto' };
    }
    const alvo = msg.reply_to_message ? alvoDoAviso(chatId, msg.reply_to_message.message_id) : null;
    if (!alvo) {
      await responderAqui('Não sei para quem é. Deslize para a esquerda o aviso da pessoa (ou toque nele → Responder) e escreva de novo.');
      return { acao: 'sem-alvo' };
    }
    if (alvo.cliente) return atendentes.tratarRespostaDono({ chatId, texto, alvo, responderA: msg.message_id, cfgExtra: alvo.cliente === 'demo' ? demo.cfgDemo(p) : null });
    if (!ehGabriel) return { acao: 'ignorada' };
    // A mesma conversa da tela /conversas: a resposta fica gravada nos dois lugares e respeita as 24 horas.
    const conv = caixa.acharPorNumero(ws, alvo.numero);
    if (conv) {
      try {
        const r = await responderCaixa(conv.chave, texto, 'telegram');
        await avisar('✅ Enviado.', null, msg.message_id);
        return { acao: 'enviada', para: r.para };
      } catch (erro) {
        if (erro.codigo === 'fora-da-janela') { await avisar(`⏳ ${erro.message}`, null, msg.message_id); return { acao: 'fora-da-janela' }; }
        if (erro.codigo !== 'sem-mensagem') { await avisar(`⚠️ Não foi: ${erro.message}`, null, msg.message_id); return { acao: 'erro', erro: erro.message }; }
      }
    }
    // Aviso antigo, sem conversa gravada: manda direto, como antes.
    const para = alvo.teste ? p.agenteTesteNumero : alvo.numero;
    try {
      await envio.texto(para, texto);
    } catch (erro) {
      await avisar(`⚠️ Não foi: ${erro.message}`, null, msg.message_id);
      return { acao: 'erro', erro: erro.message };
    }
    ws.registro.anotar({ acao: 'gabriel-respondeu-pelo-telegram', regra: 'nada-sai-sem-o-gabriel', ator: 'gabriel', alvo: 'sem-lead', detalhe: { caracteres: texto.length } });
    await avisar('✅ Enviado.', null, msg.message_id);
    return { acao: 'enviada', para };
  }

  /** Escuta o bot (long polling). Guarda o ponto de leitura para não reenviar nada depois de reiniciar. */
  async function ouvirTelegram({ parar = () => false } = {}) {
    while (!parar()) {
      const p = pv();
      if (!p.telegramToken || !p.telegramChatId) { await esperar(30_000); continue; }
      try {
        const s = lerTg();
        const r = await buscar(`https://api.telegram.org/bot${p.telegramToken}/getUpdates?timeout=50&offset=${s.offset || 0}&allowed_updates=${encodeURIComponent('["message"]')}`);
        const j = await r.json().catch(() => ({}));
        if (!j.ok) throw new Error(j.description || `HTTP ${r.status}`);
        for (const u of j.result || []) {
          const atual = lerTg(); atual.offset = u.update_id + 1; salvarTg(atual);
          await enfileirar(() => tratarTelegram(u));
        }
      } catch (e) { console.error(`[agente] Telegram (escuta): ${e.message}`); await esperar(15_000); }
    }
  }

  let fila = Promise.resolve();
  const enfileirar = (fn) => (fila = fila.then(fn).catch((e) => console.error(`[agente] ${e.stack || e.message}`)));

  function processar(json) {
    const { recebidas, doGabriel, falhas } = wa.lerWebhook(json);
    for (const m of doGabriel) enfileirar(() => tratarDoGabriel(m));
    for (const m of recebidas) enfileirar(() => tratarRecebida(m));
    for (const f of falhas) enfileirar(() => avisar(`⚠️ Mensagem do agente não entregue: ${f}`));
    return fila;
  }

  /**
   * A tela Conversas roda em outro processo: no canal do aparelho conectado, ela pede ao agente para mandar.
   * Só aceita pedido local com o token de verificação; o túnel do Cloudflare marca o que vem de fora (cf-connecting-ip).
   */
  function interno(req, res) {
    const fora = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'];
    if (req.method !== 'POST' || fora || !pv().agenteVerifyToken || req.headers['x-gb-interno'] !== pv().agenteVerifyToken) { res.writeHead(403).end(); return; }
    const partes = [];
    req.on('data', (d) => { partes.push(d); if (partes.reduce((s, x) => s + x.length, 0) > 64_000) req.destroy(); });
    req.on('end', () => {
      let corpo = {};
      try { corpo = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { /* vazio */ }
      enfileirar(async () => {
        try { const r = await responderCaixa(corpo.chave, corpo.texto, 'caixa'); res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(r)); }
        catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ erro: e.message, codigo: e.codigo || 'envio' })); }
      });
    });
  }

  function servidor() {
    return http.createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/interno/enviar') return interno(req, res);
      if (url.pathname !== '/webhook') { res.writeHead(404).end(); return; }
      if (req.method === 'GET') {
        const ok = url.searchParams.get('hub.mode') === 'subscribe' && pv().agenteVerifyToken && url.searchParams.get('hub.verify_token') === pv().agenteVerifyToken;
        if (ok) console.log('[agente] webhook verificado pela Meta');
        res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain' }).end(ok ? url.searchParams.get('hub.challenge') : 'não');
        return;
      }
      if (req.method !== 'POST') { res.writeHead(405).end(); return; }
      const partes = [];
      req.on('data', (d) => { partes.push(d); if (partes.reduce((s, x) => s + x.length, 0) > 1_000_000) req.destroy(); });
      req.on('end', () => {
        const bruto = Buffer.concat(partes);
        if (!wa.assinaturaValida(bruto, req.headers['x-hub-signature-256'], pv().agenteAppSecret)) {
          console.error('[agente] assinatura inválida: ignorado');
          res.writeHead(401).end();
          return;
        }
        res.writeHead(200).end('ok');
        let json;
        try { json = JSON.parse(bruto.toString('utf8')); } catch { return; }
        processar(json);
      });
    });
  }

  return { processar, servidor, conversas, atendentes, tratarRecebida, tratarDoGabriel, tratarTelegram, ouvirTelegram, avisar, enfileirar: (fn) => enfileirar(fn) };
}

/** Gera o token de verificação do webhook na primeira vez (não é segredo forte, mas fica no cofre). */
export function garantirVerifyToken(ws) {
  if (!ws.privado().agenteVerifyToken) ws.salvarPrivado({ agenteVerifyToken: crypto.randomBytes(12).toString('hex') });
  return ws.privado().agenteVerifyToken;
}
