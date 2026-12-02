import fs from 'node:fs';
import path from 'node:path';
import { Colecao, acrescentarLinha, lerLinhas } from '../nucleo/armazenamento.js';
import { executarBusca, reanalisarLead } from '../busca/buscar.js';
import { abrirNavegador } from '../analise/analisar.js';
import { pedirAoClaudeCode } from '../escrita/rascunhos.js';
import { avaliarRiscos, cancelarFila } from '../regras/operacoes.js';
import { partesLocais, dataLocal } from '../regras/agenda.js';
import { IDIOMAS } from '../qualidade/estilo.js';
import { PAISES } from '../regras/paises.js';

/**
 * Rodada automática (para o agente agendado: dias úteis 9h, 13h e 17h de Brasília).
 * Busca + análise do próximo item da rotação, mede de novo os leads na fila, grava os briefs
 * para o Claude Code e deixa um resumo para a tela Hoje.
 * NUNCA envia nem agenda nada. Respeita "Pausar tudo" e as pausas por risco.
 */
export const CANAIS = ['email', 'whatsapp'];

export const ROTACAO_PADRAO = [
  { nicho: 'house cleaning', cidade: 'Raleigh', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Charlotte', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Durham', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Cary', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
];

export function configRodada(config) {
  const r = config.rodada || {};
  return {
    rotacao: Array.isArray(r.rotacao) && r.rotacao.length ? r.rotacao : ROTACAO_PADRAO,
    proximo: Number.isInteger(r.proximo) ? r.proximo : 0,
    maximo: Number.isInteger(r.maximo) ? r.maximo : 10,
  };
}

export function validarItem(item, i = 0) {
  const erro = (m) => new Error(`Rotação, linha ${i + 1}: ${m}`);
  if (!item.nicho?.trim()) throw erro('falta o nicho');
  if (!item.cidade?.trim()) throw erro('falta a cidade');
  if (!PAISES[item.pais]) throw erro(`país desconhecido: ${item.pais}`);
  if (!IDIOMAS.includes(item.idioma)) throw erro(`idioma inválido: ${item.idioma} (use ${IDIOMAS.join(', ')})`);
  if (!CANAIS.includes(item.canal)) throw erro(`canal ainda não disponível: ${item.canal}`);
  return { nicho: item.nicho.trim(), cidade: item.cidade.trim(), regiao: (item.regiao || '').trim().toUpperCase(), pais: item.pais, idioma: item.idioma, canal: item.canal };
}

/** Texto da rotação (uma linha por item: nicho | cidade | estado | país | idioma | canal). */
export function lerRotacaoTexto(texto) {
  return texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linha, i) => {
    const [nicho, cidade, regiao, pais, idioma, canal] = linha.split('|').map((s) => (s || '').trim());
    return validarItem({ nicho, cidade, regiao, pais: (pais || 'US').toUpperCase(), idioma: idioma || 'en', canal: canal || 'email' }, i);
  });
}

export function rotacaoParaTexto(rotacao) {
  return rotacao.map((r) => [r.nicho, r.cidade, r.regiao, r.pais, r.idioma, r.canal].join(' | ')).join('\n');
}

export function turnoDe(ms, fuso) {
  const h = partesLocais(ms, fuso).hora;
  return h < 12 ? 'manha' : h < 16 ? 'tarde' : 'noite';
}

/** Trava da rodada inteira: duas rodadas nunca rodam juntas (a do agente e uma manual, por exemplo). */
function pegarTravaRodada(pasta) {
  const arquivo = path.join(pasta, 'rodada.trava');
  try {
    fs.writeFileSync(arquivo, JSON.stringify({ pid: process.pid, desde: new Date().toISOString() }), { flag: 'wx' });
  } catch (erro) {
    if (erro.code !== 'EEXIST') throw erro;
    let dono = null;
    try { dono = JSON.parse(fs.readFileSync(arquivo, 'utf8')); } catch { /* arquivo quebrado */ }
    let vivo = false;
    if (dono?.pid) { try { process.kill(dono.pid, 0); vivo = true; } catch { vivo = false; } }
    const velha = !dono || Date.now() - Date.parse(dono.desde) > 3 * 3600000;
    if (vivo && !velha) return null;
    fs.unlinkSync(arquivo);
    return pegarTravaRodada(pasta);
  }
  return () => { try { fs.unlinkSync(arquivo); } catch { /* já removida */ } };
}

export function resumosDe(ws) {
  return lerLinhas(path.join(ws.pasta, 'rodadas-resumo.jsonl'));
}

/**
 * @param {import('../nucleo/workspace.js').Workspace} ws
 * @param {{maximo?:number, forcar?:boolean, buscaFn?:Function, reanalisarFn?:Function, navegador?:any, log?:(s:string)=>void}} [op]
 * @returns {Promise<{estado:'ok'|'pulada'|'pausada'|'ocupada', chave:string, resumo?:object, motivo?:string}>}
 */
export async function executarRodada(ws, op = {}) {
  const log = op.log || (() => {});
  const agora = ws.relogio();
  const config = ws.config();
  const cr = configRodada(config);
  const chave = `${dataLocal(agora, config.fuso)}-${turnoDe(agora, config.fuso)}`;
  const rodadas = new Colecao(ws.pasta, 'rodadas', 'rod', ws.relogio);

  const soltar = pegarTravaRodada(ws.pasta);
  if (!soltar) {
    log('Outra rodada está em andamento; esta não faz nada.');
    return { estado: 'ocupada', chave };
  }
  try {
    // Idempotente: uma rodada concluída por turno (manhã, tarde, noite).
    const feita = rodadas.filtrar((r) => r.chave === chave && r.estado === 'ok').at(-1);
    if (feita && !op.forcar) {
      log(`Rodada ${chave} já foi feita (${feita.fim}). Nada a fazer.`);
      return { estado: 'pulada', chave, motivo: 'já feita neste turno' };
    }
    const pausaRisco = avaliarRiscos(ws);
    const cfg = ws.config();
    if (cfg.regras.pausado) {
      const motivo = cfg.regras.pausaMotivo || pausaRisco || 'Pausar tudo';
      rodadas.inserir({ chave, estado: 'pausada', inicio: new Date(agora).toISOString(), fim: new Date(ws.relogio()).toISOString(), motivo });
      ws.registro.anotar({ acao: 'rodada-pausada', regra: 'pausar-tudo', ator: 'rodada', detalhe: { chave, motivo } });
      log(`Ferramenta pausada (${motivo}). Nada feito.`);
      return { estado: 'pausada', chave, motivo };
    }

    const indice = cr.proximo % cr.rotacao.length;
    const item = validarItem(cr.rotacao[indice], indice);
    const maximo = op.maximo || cr.maximo;
    const registro = rodadas.inserir({ chave, estado: 'rodando', inicio: new Date(agora).toISOString(), item, maximo });
    ws.registro.anotar({ acao: 'rodada-iniciada', regra: 'rodada-agendada', ator: 'rodada', alvo: registro.id, detalhe: { chave, item, maximo } });
    log(`Rodada ${chave}: ${item.nicho} em ${item.cidade}, ${item.regiao} (${item.pais}, ${item.idioma}, ${item.canal}), máximo ${maximo}.`);

    const naFila = ws.leads.filtrar((l) => ['analisado', 'rascunho', 'aprovado'].includes(l.estado)).map((l) => l.id);
    const nav = op.navegador || (op.buscaFn && op.reanalisarFn ? null : await abrirNavegador());
    const resumo = { chave, item, novos: [], descartados: [], remedidos: 0, mudaram: [], filaCancelada: [], briefs: [], aguardandoAprovacao: [], erros: [] };
    try {
      // 1. Busca e análise do próximo item da rotação.
      // WhatsApp: mesma busca e análise; o lead precisa de WhatsApp público no site. Nunca envia.
      const busca = await (op.buscaFn || executarBusca)(ws, { ...item, fontes: item.pais === 'US' ? ['duckduckgo', 'expertise'] : ['duckduckgo'], maximo }, { navegador: nav, progresso: (p) => p.etapa === 'analise' && log(`  ${p.texto} (${p.atual}/${p.total})`) });
      resumo.erros.push(...(busca.erros || []));
      for (const id of busca.leadIds || []) {
        const l = ws.leads.obter(id);
        if (l.estado === 'analisado') resumo.novos.push({ leadId: id, empresa: l.empresa, dominio: l.dominio, nota: l.nota });
      }
      const descartes = (busca.descartados || []).filter((d) => d.motivo !== 'acima do máximo desta busca');
      resumo.conhecidos = descartes.filter((d) => d.motivo === 'já analisado antes').length;
      resumo.descartados = descartes.filter((d) => d.motivo !== 'já analisado antes').map((d) => ({ dominio: d.dominio, motivo: d.motivo }));
      resumo.encontrados = busca.encontrados || 0;

      // 2. Mede de novo quem já estava na fila (antes desta rodada).
      for (const id of naFila) {
        const l = ws.leads.obter(id);
        if (!l || !['analisado', 'rascunho', 'aprovado'].includes(l.estado)) continue;
        try {
          const r = await (op.reanalisarFn || reanalisarLead)(ws, id, { navegador: nav, ator: 'rodada' });
          resumo.remedidos += 1;
          if (r.mudou) {
            resumo.mudaram.push({ leadId: id, empresa: l.empresa, antes: r.antes, depois: r.depois, continua: r.continua });
            // Aprovado cujo problema sumiu: tira da fila (o texto deixou de ser verdade). Nunca agenda nada.
            if (l.estado === 'aprovado' && !r.continua) {
              for (const f of ws.fila.filtrar((x) => x.leadId === id && x.estado === 'agendado')) {
                cancelarFila(ws, f.id, 'rodada');
                resumo.filaCancelada.push({ leadId: id, empresa: l.empresa });
              }
            }
          }
          log(`  medido de novo: ${l.dominio}${r.mudou ? ` (mudou: ${r.antes || '—'} → ${r.depois || '—'})` : ' (igual)'}`);
        } catch (e) {
          resumo.erros.push(`medir de novo ${l.dominio}: ${e.message}`);
        }
      }
    } finally {
      if (nav && !op.navegador) await nav.close();
    }

    // 3. Briefs para o Claude Code: leads bons sem rascunho e sem pedido atual.
    for (const l of ws.leads.filtrar((x) => x.estado === 'analisado')) {
      const pedido = path.join(ws.pasta, 'pedidos', `${l.id}.pedido.json`);
      // Brief atual = gravado depois da prova mais nova (medir de novo sem mudança não gera brief novo).
      const ultimaProva = Math.max(0, ...ws.provas.filtrar((p) => p.leadId === l.id && !p.obsoleta).map((p) => Date.parse(p.criadoEm)));
      const atual = fs.existsSync(pedido) && fs.statSync(pedido).mtimeMs >= ultimaProva;
      if (atual) continue;
      const p = pedirAoClaudeCode(ws, l.id, 'rodada');
      resumo.briefs.push({ leadId: l.id, empresa: l.empresa, arquivo: p.arquivoPedido });
    }
    resumo.aguardandoAprovacao = ws.rascunhos.filtrar((r) => r.estado === 'pronto').map((r) => ({ leadId: r.leadId, empresa: ws.leads.obter(r.leadId)?.empresa }));

    const fim = new Date(ws.relogio()).toISOString();
    rodadas.atualizar(registro.id, { estado: 'ok', fim, resumo: { novos: resumo.novos.length, descartados: resumo.descartados.length, remedidos: resumo.remedidos, mudaram: resumo.mudaram.length, briefs: resumo.briefs.length } });
    // Avança a rotação só no sucesso.
    ws.alterarConfig((c) => { c.rodada = { ...configRodada(c), ...(c.rodada || {}), proximo: (indice + 1) % cr.rotacao.length }; });
    acrescentarLinha(path.join(ws.pasta, 'rodadas-resumo.jsonl'), { data: fim, ...resumo });
    ws.registro.anotar({ acao: 'rodada-concluida', regra: 'rodada-agendada', ator: 'rodada', alvo: registro.id, detalhe: { chave, novos: resumo.novos.length, descartados: resumo.descartados.length, remedidos: resumo.remedidos, mudaram: resumo.mudaram.length, briefs: resumo.briefs.length, erros: resumo.erros.length } });
    return { estado: 'ok', chave, resumo };
  } catch (erro) {
    const aberta = rodadas.filtrar((r) => r.chave === chave && r.estado === 'rodando').at(-1);
    if (aberta) rodadas.atualizar(aberta.id, { estado: 'falhou', fim: new Date(ws.relogio()).toISOString(), erro: String(erro.message || erro) });
    ws.registro.anotar({ acao: 'rodada-falhou', regra: 'rodada-agendada', ator: 'rodada', detalhe: { chave, erro: String(erro.message || erro) } });
    throw erro;
  } finally {
    soltar();
  }
}

/** Texto curto do resumo (CLI e tela Hoje). */
export function textoResumo(r) {
  const linhas = [`${r.item.nicho} em ${r.item.cidade}${r.item.regiao ? `, ${r.item.regiao}` : ''}: ${r.novos.length} lead(s) novo(s), ${r.descartados.length} descartado(s), ${r.conhecidos || 0} já conhecido(s), ${r.remedidos} medido(s) de novo, ${r.mudaram.length} mudou(aram), ${r.briefs.length} brief(s) para o Claude Code, ${r.aguardandoAprovacao.length} rascunho(s) esperando aprovação.`];
  for (const n of r.novos) linhas.push(`  novo: ${n.empresa} (${n.dominio}), nota ${n.nota}`);
  for (const m of r.mudaram) linhas.push(`  mudou: ${m.empresa}: ${m.antes || '—'} → ${m.depois || '—'}${m.continua ? '' : ' (descartado)'}`);
  for (const f of r.filaCancelada) linhas.push(`  tirado da fila: ${f.empresa} (o problema sumiu)`);
  const motivos = {};
  for (const d of r.descartados) motivos[d.motivo.replace(/\s*\(.*$/, '')] = (motivos[d.motivo.replace(/\s*\(.*$/, '')] || 0) + 1;
  if (Object.keys(motivos).length) linhas.push(`  descartes: ${Object.entries(motivos).map(([k, v]) => `${k}: ${v}`).join('; ')}`);
  for (const e of r.erros) linhas.push(`  aviso: ${e}`);
  return linhas.join('\n');
}
