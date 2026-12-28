// Atendentes dos clientes: o mesmo servidor do agente recebe o webhook, acha o cliente pelo ID do número (que a Meta
// manda em cada mensagem), responde pelo roteiro dele e avisa o dono no Telegram. O dono responde pelo próprio aviso.
import { Colecao } from '../nucleo/armazenamento.js';
import * as wa from '../agente/whatsapp.js';
import * as cad from './cadastro.js';
import { responder } from './roteiro.js';

const digitos = (s) => String(s || '').replace(/\D/g, '');
const mesmo = (a, b) => {
  const chave = (n) => { let d = digitos(n); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); return d.length >= 10 ? `${d.slice(0, 2)}${d.slice(-8)}` : d; };
  return Boolean(digitos(a)) && chave(a) === chave(b);
};
const JANELA_MS = 24 * 3600_000;

export function criarAtendentes({ ws, buscar = fetch, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), avisar, chatGabriel = () => '' }) {
  const opcoes = { buscar };
  const conversasDe = (cfg) => new Colecao(cad.pastaDoCliente(ws, cfg.id), 'conversas', 'conv', ws.relogio);
  const agoraISO = () => new Date(ws.relogio()).toISOString();

  /** Avisa o dono (e o Gabriel, se ele pediu cópia ou se o dono ainda não ligou os avisos). */
  async function avisarDono(cfg, texto, alvo) {
    const alvoCompleto = alvo ? { ...alvo, cliente: cfg.id } : null;
    if (cfg.telegramChatId) await avisar(texto, alvoCompleto, null, cfg.telegramChatId);
    if (cfg.copiaGabriel || !cfg.telegramChatId) {
      const falta = cfg.telegramChatId || cfg.demo ? '' : `\n\n(O dono ainda não ligou os avisos: ele abre o bot e manda /start ${cfg.codigoTelegram}.)`;
      await avisar(`[${cfg.nome}] ${texto}${falta}`, alvoCompleto, null, chatGabriel());
    }
  }

  async function tratarRecebida(cfg, m) {
    const col = conversasDe(cfg);
    let c = col.todos().find((x) => mesmo(x.numero, m.de)) || col.inserir({ numero: digitos(m.de), nome: m.nome || '', etapa: 'atendendo', historico: [], vistos: [], passagens: [] });
    if ((c.vistos || []).includes(m.id)) return { acao: 'repetida' };
    const quem = m.nome || c.nome || 'Alguém';
    const recebida = { de: 'cliente', texto: m.texto || `(${m.tipo})`, em: agoraISO() };

    if (!cfg.ativo) {
      col.atualizar(c.id, (x) => ({ ...x, vistos: [...(x.vistos || []), m.id].slice(-50), historico: [...(x.historico || []), recebida] }));
      await avisarDono(cfg, `📩 ${quem} escreveu, e o atendente está pausado:\n"${recebida.texto}"`, { numero: m.de });
      return { acao: 'pausado' };
    }

    const d = responder({ roteiro: cfg.roteiro, conversa: c, texto: m.texto, agora: ws.relogio() });
    c = col.atualizar(c.id, (x) => ({ ...x, nome: m.nome || x.nome, vistos: [...(x.vistos || []), m.id].slice(-50), historico: [...(x.historico || []), { ...recebida, intencao: d.intencao }] }));

    const token = cad.tokenDe(ws, cfg);
    const enviados = [];
    if (d.enviar.length) {
      await wa.marcarLidaDigitando({ token, numeroId: cfg.numeroId, mensagemId: m.id }, opcoes);
      const [min, max] = cfg.roteiro?.atrasoSegundos || [3, 7];
      await esperar((min + Math.random() * (max - min)) * 1000);
      for (const texto of d.enviar) {
        try {
          await wa.enviarTexto({ token, numeroId: cfg.numeroId, para: m.de, texto }, opcoes);
          enviados.push(texto);
        } catch (erro) {
          console.error(`[atendente ${cfg.id}] envio falhou: ${erro.message}`);
          col.atualizar(c.id, (x) => ({ ...x, etapa: 'com-dono', passouEm: agoraISO(), passagens: [...(x.passagens || []), { em: agoraISO(), motivo: 'erro no envio', intencao: d.intencao }] }));
          await avisarDono(cfg, `⚠️ O atendente não conseguiu responder ${quem}: ${erro.message}\n"${recebida.texto}"\nResponda você por aqui.`, { numero: m.de });
          return { acao: 'erro', erro: erro.message };
        }
      }
    }

    const entrouComDono = d.etapa === 'com-dono' && c.etapa !== 'com-dono';
    const voltou = c.etapa === 'com-dono' && d.etapa === 'atendendo';
    col.atualizar(c.id, (x) => ({
      ...x,
      ...d.estado,
      etapa: d.etapa,
      ultimaIntencao: d.intencao,
      ...(entrouComDono ? { passouEm: agoraISO(), passagens: [...(x.passagens || []), { em: agoraISO(), motivo: d.motivo, intencao: d.intencao }] } : {}),
      ...(voltou ? { ultimaDoDono: null } : {}),
      historico: [...(x.historico || []), ...enviados.map((t) => ({ de: 'atendente', texto: t, em: agoraISO() }))],
    }));
    ws.registro.anotar({ acao: 'atendente-respondeu', regra: 'atendente-so-fala-o-aprovado', ator: 'atendente', alvo: cfg.id, detalhe: { intencao: d.intencao, etapa: d.etapa, enviadas: enviados.length } });

    if (d.avisar !== 'nada') {
      const icone = d.avisar === 'urgente' ? ({ fechamento: '🔥', preco: '💰', reclamacao: '⚠️', humano: '🙋' }[d.intencao] || '🙋') : '💬';
      const linhas = [
        `${icone} ${quem} escreveu:`,
        `"${recebida.texto}"`,
        enviados.length ? `\nO atendente respondeu:\n${enviados.map((t) => `"${t}"`).join('\n')}` : '',
        `\n${d.motivo}.`,
        d.etapa === 'com-dono' ? 'A conversa agora é sua: responda por aqui.' : '',
      ].filter(Boolean);
      await avisarDono(cfg, linhas.join('\n'), { numero: m.de });
    }
    return { acao: 'tratada', decisao: d, enviados };
  }

  /** O dono (ou o Gabriel) respondeu a um aviso: vai para a pessoa pelo número do cliente, dentro das 24 horas. */
  async function tratarRespostaDono({ chatId, texto, alvo, responderA, cfgExtra = null }) {
    const cfg = cfgExtra || cad.obter(ws, alvo.cliente);
    const responderNoChat = (t) => avisar(t, null, responderA, chatId);
    if (!cfg) { await responderNoChat('Esse cliente não está mais cadastrado. Não enviei.'); return { acao: 'sem-cliente' }; }
    const autorizado = [cfg.telegramChatId, chatGabriel()].filter(Boolean).map(String).includes(String(chatId));
    if (!autorizado) return { acao: 'ignorada' };
    const col = conversasDe(cfg);
    const c = col.todos().find((x) => mesmo(x.numero, alvo.numero));
    const ultima = [...(c?.historico || [])].reverse().find((h) => h.de === 'cliente');
    if (ultima && ws.relogio() - Date.parse(ultima.em) > JANELA_MS) {
      await responderNoChat('⏳ Já passaram 24 horas da última mensagem dessa pessoa: a Meta só deixa responder dentro desse prazo. Não enviei.');
      return { acao: 'fora-da-janela' };
    }
    try {
      await wa.enviarTexto({ token: cad.tokenDe(ws, cfg), numeroId: cfg.numeroId, para: alvo.numero, texto }, opcoes);
    } catch (erro) {
      await responderNoChat(`⚠️ Não foi: ${erro.message}`);
      return { acao: 'erro', erro: erro.message };
    }
    if (c) col.atualizar(c.id, (x) => ({ ...x, etapa: 'com-dono', passouEm: x.passouEm || agoraISO(), ultimaDoDono: agoraISO(), historico: [...(x.historico || []), { de: String(chatId) === String(cfg.telegramChatId) ? 'dono' : 'gabriel', texto, em: agoraISO() }] }));
    ws.registro.anotar({ acao: 'dono-respondeu-pelo-telegram', regra: 'atendente-so-fala-o-aprovado', ator: String(chatId) === String(cfg.telegramChatId) ? 'dono' : 'gabriel', alvo: cfg.id, detalhe: { caracteres: texto.length } });
    await responderNoChat('✅ Enviado.');
    return { acao: 'enviada', cliente: cfg.id };
  }

  /** "/start <código>" no bot: liga os avisos do dono àquela conversa do Telegram. */
  async function vincular({ chatId, codigo, responderA }) {
    const cfg = cad.porCodigo(ws, codigo);
    if (!cfg) return null;
    cad.atualizar(ws, cfg.id, { telegramChatId: String(chatId) });
    ws.registro.anotar({ acao: 'dono-ligou-avisos', regra: 'atendente-so-fala-o-aprovado', ator: 'dono', alvo: cfg.id, detalhe: {} });
    await avisar(`Pronto! Os avisos do atendimento da ${cfg.nome} chegam aqui. Quando alguém quiser fechar, pedir valores ou falar com uma pessoa, eu te chamo, e você responde deslizando o aviso.`, null, responderA, chatId);
    return cfg;
  }

  return { tratarRecebida, tratarRespostaDono, vincular, conversasDe };
}

/** Números do mês para o relatório do cliente (`AAAA-MM`). */
export function relatorioDoMes(ws, cfg, mes) {
  const conversas = new Colecao(cad.pastaDoCliente(ws, cfg.id), 'conversas', 'conv', ws.relogio).todos();
  const doMes = (h) => String(h.em || '').startsWith(mes);
  let pessoas = 0; let recebidas = 0; let respostas = 0; let passagens = 0;
  const intencoes = {};
  for (const c of conversas) {
    const hs = (c.historico || []).filter(doMes);
    if (!hs.length) continue;
    pessoas += 1;
    for (const h of hs) {
      if (h.de === 'cliente') { recebidas += 1; const i = String(h.intencao || 'outra').replace(/^resposta:/, ''); intencoes[i] = (intencoes[i] || 0) + 1; }
      if (h.de === 'atendente') respostas += 1;
    }
    passagens += (c.passagens || []).filter(doMes).length;
  }
  const abertas = conversas.filter((c) => c.etapa === 'com-dono').length;
  const topo = Object.entries(intencoes).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const texto = [
    `Atendimento da ${cfg.nome}: ${mes}`,
    `${pessoas} pessoa(s) conversaram, com ${recebidas} mensagem(ns).`,
    `O atendente respondeu ${respostas} vez(es) na hora e passou ${passagens} conversa(s) para você.`,
    abertas ? `${abertas} conversa(s) estão com você agora.` : '',
    topo.length ? `Assuntos mais pedidos: ${topo.map(([i, n]) => `${i} (${n})`).join(', ')}.` : '',
  ].filter(Boolean).join('\n');
  return { pessoas, recebidas, respostas, passagens, abertas, intencoes, texto };
}
