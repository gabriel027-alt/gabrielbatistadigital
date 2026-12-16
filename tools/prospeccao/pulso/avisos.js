import path from 'node:path';
import { lerJSON, gravarJSON, comTrava } from '../nucleo/armazenamento.js';
import { partesLocais, emSilencio } from '../regras/agenda.js';
import { montarPulso, configPulso } from './pulso.js';
import { textoManha, textoFimDoDia, textoUrgente, ENDERECO } from './texto.js';
import { enviarPorCanais, enviarTelegram } from './canais.js';
import { gravarFolha, mensagensPorLead } from './folha-do-dia.js';

/**
 * Quando avisar. Pode ser chamado a qualquer hora e quantas vezes quiser (servidor a cada 5 min,
 * fim de cada rodada, tarefa do Windows): cada aviso sai uma vez só.
 *   manhã       a partir do horário da manhã, uma vez por dia (se o PC ligou tarde, sai quando ligar);
 *   fim do dia  a partir do horário da tarde, uma vez por dia;
 *   urgente     cada alerta de prioridade 1 novo, uma vez.
 * No horário de silêncio nada sai (fica para depois). Fim de semana: só urgências, se "dias úteis" estiver ligado.
 */
const DIA = 86400000;
const minutos = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };

export function estadoAvisos(ws) {
  return lerJSON(path.join(ws.pasta, 'avisos-estado.json'), null) || { manha: null, fimDoDia: null, urgentes: {} };
}

/**
 * @param {import('../nucleo/workspace.js').Workspace} ws
 * @param {{agora?:number, enviar?:Function, forcar?:'manha'|'fim'|'teste'}} [op]
 * @returns {Promise<Array<{tipo:string, titulo:string, ok:string[], erros:any[]}>>}
 */
export async function verificarAvisos(ws, op = {}) {
  const agora = op.agora ?? ws.relogio();
  const enviar = op.enviar || enviarPorCanais;
  const config = ws.config();
  atualizarFolha(ws, agora, config, op);
  const { avisos } = configPulso(config);
  const canais = avisos.canais;
  if (!canais.windows && !canais.email && !canais.telegram) return [];
  const fuso = config.fuso;
  const silencio = config.regras?.horarioSilencio;
  if (!op.forcar && emSilencio(agora, fuso, silencio)) return [];

  // A decisão do que sai fica sob a trava (servidor e rodada podem chamar ao mesmo tempo); o envio, fora dela.
  const fila = comTrava(ws.pasta, () => {
    const estado = estadoAvisos(ws);
    const p = partesLocais(agora, fuso);
    const hoje = `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`;
    const minAgora = p.hora * 60 + p.minuto;
    const diaUtil = !['Sat', 'Sun'].includes(p.diaSemana);
    const rotina = diaUtil || !avisos.diasUteis;
    const pulso = montarPulso(ws, agora);
    const saidas = [];
    const urgentes = pulso.alertas.filter((a) => a.prioridade === 1);
    const marcarUrgentes = (lista) => { for (const a of lista) estado.urgentes[a.chave] = new Date(agora).toISOString(); };

    if (op.forcar === 'teste') {
      saidas.push({ tipo: 'teste', msg: { titulo: 'Teste do Pulso: os avisos chegam aqui', curto: 'Se você está lendo isto, este canal está funcionando.', corpo: `Teste do Pulso.\n\n${textoManha(pulso).corpo}` } });
    } else if (op.forcar === 'manha' || (rotina && estado.manha !== hoje && minAgora >= minutos(avisos.manha) && minAgora < minutos(avisos.fimDoDia))) {
      saidas.push({ tipo: 'manha', msg: textoManha(pulso) });
      estado.manha = hoje;
      marcarUrgentes(urgentes);
    } else if (op.forcar === 'fim' || (rotina && estado.fimDoDia !== hoje && minAgora >= minutos(avisos.fimDoDia))) {
      saidas.push({ tipo: 'fim', msg: textoFimDoDia(pulso) });
      estado.fimDoDia = hoje;
      if (estado.manha !== hoje) estado.manha = hoje; // a manhã que não saiu não sai mais à noite
      marcarUrgentes(urgentes);
    }
    if (avisos.urgencias && !op.forcar) {
      const novos = urgentes.filter((a) => !estado.urgentes[a.chave]);
      if (novos.length && !saidas.length) saidas.push({ tipo: 'urgente', msg: textoUrgente(novos) });
      marcarUrgentes(novos);
    }
    // Esquece chaves com mais de 30 dias (o arquivo não cresce para sempre).
    for (const [k, v] of Object.entries(estado.urgentes)) if (agora - Date.parse(v) > 30 * DIA) delete estado.urgentes[k];
    if (op.forcar !== 'teste') gravarJSON(path.join(ws.pasta, 'avisos-estado.json'), estado);
    return saidas;
  });

  const resultado = [];
  for (const s of fila) {
    const r = await enviar(s.msg, { canais, privado: ws.privado(), link: ENDERECO });
    ws.registro.anotar({ acao: 'aviso-enviado', regra: 'pulso', ator: 'sistema', detalhe: { tipo: s.tipo, titulo: s.msg.titulo, ok: r.ok, erros: r.erros } });
    resultado.push({ tipo: s.tipo, titulo: s.msg.titulo, ...r });
    // Depois do aviso da manhã, uma mensagem por lead no Telegram (16/12/2026, pedido do Gabriel).
    // Com um envio de teste (op.enviar) e sem op.enviarTelegram, nada sai pela rede.
    const tg = op.enviarTelegram || (op.enviar ? null : enviarTelegram);
    if (tg && s.tipo === 'manha' && canais.telegram && config.folha?.telegramPorLead !== false) {
      const pv = ws.privado();
      let enviadas = 0;
      const erros = [];
      for (const texto of mensagensPorLead(ws, agora)) {
        try { await tg({ token: pv.telegramToken, chatId: pv.telegramChatId, texto }); enviadas++; } catch (e) { erros.push(e.message); break; }
      }
      ws.registro.anotar({ acao: 'aviso-por-lead', regra: 'pulso', ator: 'sistema', detalhe: { enviadas, erros } });
    }
  }
  return resultado;
}

/**
 * Folha do dia para o celular (pulso/folha-do-dia.js): nos dias úteis, das 8h às 20h, a cada chamada (a tarefa do
 * Windows roda a cada 15 min), para o Drive ter sempre a versão com o que já foi registrado. Não depende dos canais.
 */
export function atualizarFolha(ws, agora, config = ws.config(), op = {}) {
  if (op.enviar || config?.folha?.ligada === false) return null; // testes de aviso não mexem em arquivos
  const p = partesLocais(agora, config?.fuso);
  const min = p.hora * 60 + p.minuto;
  if (['Sat', 'Sun'].includes(p.diaSemana) || min < 8 * 60 || min > 20 * 60) return null;
  try { return gravarFolha(ws, agora); } catch (e) {
    ws.registro.anotar({ acao: 'folha-do-dia-erro', regra: 'rotina', ator: 'sistema', detalhe: { erro: e.message } });
    return null;
  }
}
