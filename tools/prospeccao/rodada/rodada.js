import fs from 'node:fs';
import path from 'node:path';
import { Colecao, acrescentarLinha, lerLinhas } from '../nucleo/armazenamento.js';
import { executarBusca, reanalisarLead } from '../busca/buscar.js';
import { abrirNavegador } from '../analise/analisar.js';
import { criarRascunhoModelo } from '../escrita/rascunhos.js';
import { avaliarRiscos, cancelarFila } from '../regras/operacoes.js';
import { partesLocais, dataLocal } from '../regras/agenda.js';
import { IDIOMAS } from '../qualidade/estilo.js';
import { PAISES } from '../regras/paises.js';
import { linkBibliotecaMeta } from '../busca/anunciantes.js';

/**
 * Rodada automática (para o agente agendado: dias úteis 9h, 13h e 17h de Brasília).
 * Busca + análise do próximo item da rotação, mede de novo os leads na fila, escreve os rascunhos pelo modelo (sem tokens)
 * para o Claude Code e deixa um resumo para a tela Hoje.
 * NUNCA envia nem agenda nada. Respeita "Pausar tudo" e as pausas por risco.
 */
export const CANAIS = ['email', 'whatsapp'];

/** Rotação antiga (até 02/12/2026): limpeza residencial nos EUA. Saiu da rotação ativa; leads e histórico ficam. */
export const ROTACAO_ANTIGA = [
  { nicho: 'house cleaning', cidade: 'Raleigh', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Charlotte', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Durham', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
  { nicho: 'house cleaning', cidade: 'Cary', regiao: 'NC', pais: 'US', idioma: 'en', canal: 'email' },
];
const RETIRAR = /house cleaning|maid|limpeza/i;
export const VERSAO_ROTACAO = 2;

/**
 * Rotação proposta em 02/12/2026 (decisão do Gabriel, aguardando a aprovação dele em Configurações).
 * Brasil por WhatsApp (envio só depois do número de prospecção e do Brasil liberado) e EUA por e-mail.
 * O bloco das capitais vem desligado.
 */
export const BLOCOS = {
  'brasil-mg': 'Brasil · Minas Gerais (o próprio profissional atende)',
  'brasil-secretaria': 'Brasil · Minas Gerais (com secretária no meio)',
  'brasil-capitais': 'Brasil · capitais (segundo bloco)',
  'eua-clinicas': 'Estados Unidos · clínicas',
};
/**
 * 09/12/2026, pedido do Gabriel: diversificar e priorizar quem fala direto com o dono.
 * Profissional autônomo ou consultório pequeno costuma atender o próprio WhatsApp (harmonização: 2 de 5 responderam).
 * Clínica com recepção (dentista, cirurgia plástica) recusa pela equipe (3 de 3 em 09/12): bloco à parte, ligado,
 * mas com menos itens na rotação; na nota, quem fala direto com o dono sobe (busca/pontuacao.js, acessoAoDono).
 */
const NICHOS_BR = ['harmonização facial', 'biomédica esteta', 'esteticista', 'nutricionista', 'fisioterapeuta', 'psicologia'];
const NICHOS_BR_SECRETARIA = ['dentista', 'cirurgia plástica'];
const CIDADES_MG = [['Belo Horizonte', 'MG'], ['Montes Claros', 'MG'], ['Uberlândia', 'MG'], ['Juiz de Fora', 'MG'], ['Contagem', 'MG']];
const CAPITAIS = [['São Paulo', 'SP'], ['Rio de Janeiro', 'RJ'], ['Curitiba', 'PR'], ['Brasília', 'DF'], ['Goiânia', 'GO']];
const NICHOS_EUA = ['med spa', 'cosmetic dentist', 'dental clinic'];
const CIDADES_EUA = [['Raleigh', 'NC'], ['Charlotte', 'NC'], ['Austin', 'TX'], ['Tampa', 'FL']];

export function propostaPadrao() {
  const br = (cidades, bloco, ativo, nichos = NICHOS_BR) => cidades.flatMap(([cidade, regiao]) => nichos.map((nicho) => ({ nicho, cidade, regiao, pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', bloco, ativo })));
  // Com secretária: continua na rotação, mas aparece menos (1 a cada 3 itens de quem atende o próprio WhatsApp).
  const sec = br(CIDADES_MG, 'brasil-secretaria', true, NICHOS_BR_SECRETARIA);
  const mg = [];
  br(CIDADES_MG, 'brasil-mg', true).forEach((item, i) => { mg.push(item); if (i % 3 === 2 && sec.length) mg.push(sec.shift()); });
  mg.push(...sec);
  const eua = CIDADES_EUA.flatMap(([cidade, regiao]) => NICHOS_EUA.map((nicho) => ({ nicho, cidade, regiao, pais: 'US', idioma: 'en', canal: 'email', bloco: 'eua-clinicas', ativo: true })));
  // Intercala: dois itens do Brasil para um dos EUA, na ordem das cidades.
  const itens = [];
  let u = 0;
  mg.forEach((item, i) => { itens.push(item); if (i % 2 === 1 && u < eua.length) itens.push(eua[u++]); });
  itens.push(...eua.slice(u), ...br(CAPITAIS, 'brasil-capitais', false));
  return itens;
}

/**
 * Propõe a rotação padrão atual a um workspace já migrado. A rotação ativa continua gravada, mas, enquanto a
 * proposta aguardar, a rodada só mede de novo a fila (como na migração). O Gabriel aprova em Configurações.
 */
export function proporRotacao(ws, motivo, ator = 'claude-code') {
  const agora = new Date(ws.relogio()).toISOString();
  const itens = propostaPadrao();
  ws.alterarConfig((c) => {
    c.rodada = { ...(c.rodada || {}), versao: Math.max(c.rodada?.versao || 1, VERSAO_ROTACAO), proposta: { itens, estado: 'aguardando', criadaEm: agora, motivo } };
  });
  ws.registro.anotar({ acao: 'rotacao-proposta', regra: 'rotacao-aprovada-pelo-usuario', ator, detalhe: { motivo, proposta: itens.length } });
  return itens;
}

export function configRodada(config) {
  const r = config.rodada || {};
  const migrada = (r.versao || 1) >= VERSAO_ROTACAO;
  // Antes da migração (workspace antigo), a rotação ativa já não inclui limpeza residencial.
  const base = Array.isArray(r.rotacao) ? r.rotacao : migrada ? [] : ROTACAO_ANTIGA;
  const rotacao = migrada ? base : base.filter((x) => !RETIRAR.test(x.nicho));
  const proposta = r.proposta || (migrada ? null : { itens: propostaPadrao(), estado: 'aguardando', criadaEm: null });
  return {
    rotacao,
    ativos: rotacao.filter((x) => x.ativo !== false),
    proximo: Number.isInteger(r.proximo) ? r.proximo : 0,
    maximo: Number.isInteger(r.maximo) ? r.maximo : 10,
    proposta,
    retirados: r.retirados || [],
    versao: r.versao || 1,
  };
}

export function propostaAguardando(cr) {
  return cr.proposta?.estado === 'aguardando';
}

/** Data e hora locais curtas: "02/12/2026, 23:49". */
export function dataHoraLocal(iso, fuso) {
  const p = partesLocais(Date.parse(iso), fuso);
  const d = (n) => String(n).padStart(2, '0');
  return `${d(p.dia)}/${d(p.mes)}/${p.ano}, ${d(p.hora)}:${d(p.minuto)}`;
}

/** Situação real da rotação, lida da configuração (o resumo nunca inventa). */
export function situacaoRotacao(cr, fuso) {
  const p = cr.proposta;
  if (p?.estado === 'aguardando') return { estado: 'aguardando', texto: 'Rotação nova aguardando sua aprovação em Configurações.' };
  if (p?.estado === 'aprovada') return { estado: 'aprovada', aprovadaEm: p.aprovadaEm || null, texto: `Rotação aprovada${p.aprovadaEm ? ` em ${dataHoraLocal(p.aprovadaEm, fuso)}` : ''}; ${cr.ativos.length} item(ns) ativo(s).` };
  return { estado: 'manual', texto: `Rotação definida em Configurações; ${cr.ativos.length} item(ns) ativo(s).` };
}

/** Grava a migração (uma vez): limpeza residencial sai da rotação ativa e a proposta fica aguardando aprovação. */
export function migrarRotacao(ws, ator = 'sistema') {
  let feita = false;
  ws.alterarConfig((c) => {
    const r = c.rodada || {};
    if ((r.versao || 1) >= VERSAO_ROTACAO) return;
    const antes = Array.isArray(r.rotacao) && r.rotacao.length ? r.rotacao : ROTACAO_ANTIGA;
    const agora = new Date(ws.relogio()).toISOString();
    c.rodada = {
      ...r,
      versao: VERSAO_ROTACAO,
      rotacao: antes.filter((x) => !RETIRAR.test(x.nicho)),
      retirados: [...(r.retirados || []), ...antes.filter((x) => RETIRAR.test(x.nicho)).map((x) => ({ ...x, retiradoEm: agora, motivo: 'limpeza residencial nos EUA saiu da rotação (02/12/2026)' }))],
      proposta: { itens: propostaPadrao(), estado: 'aguardando', criadaEm: agora },
      proximo: 0,
    };
    feita = true;
  });
  if (feita) ws.registro.anotar({ acao: 'rotacao-proposta', regra: 'rotacao-aprovada-pelo-usuario', ator, detalhe: { retirados: 'house cleaning (EUA)', proposta: propostaPadrao().length } });
  return feita;
}

/** Um clique do Gabriel em Configurações: a proposta vira a rotação ativa. */
export function aprovarProposta(ws, ator = 'usuario') {
  let itens = 0;
  ws.alterarConfig((c) => {
    const cr = configRodada(c);
    if (!propostaAguardando(cr)) throw new Error('Não há rotação aguardando aprovação.');
    const agora = new Date(ws.relogio()).toISOString();
    const rotacao = cr.proposta.itens.map((x, i) => ({ ...validarItem(x, i), bloco: x.bloco || null, ativo: x.ativo !== false }));
    itens = rotacao.length;
    c.rodada = { ...(c.rodada || {}), versao: VERSAO_ROTACAO, rotacao, proximo: 0, maximo: cr.maximo, retirados: cr.retirados, proposta: { ...cr.proposta, estado: 'aprovada', aprovadaEm: agora } };
  });
  ws.registro.anotar({ acao: 'rotacao-aprovada', regra: 'rotacao-aprovada-pelo-usuario', ator, detalhe: { itens } });
}

/** Liga ou desliga um bloco (ex.: capitais) na rotação e na proposta. */
export function alternarBloco(ws, bloco, ativo, ator = 'usuario') {
  if (!BLOCOS[bloco]) throw new Error('Bloco desconhecido.');
  ws.alterarConfig((c) => {
    const r = c.rodada || {};
    const marcar = (lista) => (lista || []).map((x) => (x.bloco === bloco ? { ...x, ativo } : x));
    c.rodada = { ...r, rotacao: marcar(r.rotacao), ...(r.proposta ? { proposta: { ...r.proposta, itens: marcar(r.proposta.itens) } } : {}) };
  });
  ws.registro.anotar({ acao: ativo ? 'bloco-ligado' : 'bloco-desligado', regra: 'rotacao-aprovada-pelo-usuario', ator, detalhe: { bloco } });
}

export function validarItem(item, i = 0) {
  const erro = (m) => new Error(`Rotação, linha ${i + 1}: ${m}`);
  if (!item.nicho?.trim()) throw erro('falta o nicho');
  if (!item.cidade?.trim()) throw erro('falta a cidade');
  if (!PAISES[item.pais]) throw erro(`país desconhecido: ${item.pais}`);
  if (!IDIOMAS.includes(item.idioma)) throw erro(`idioma inválido: ${item.idioma} (use ${IDIOMAS.join(', ')})`);
  if (!CANAIS.includes(item.canal)) throw erro(`canal ainda não disponível: ${item.canal}`);
  const fontes = item.fontes?.length ? lerFontes(item.fontes, erro) : null;
  return { nicho: item.nicho.trim(), cidade: item.cidade.trim(), regiao: (item.regiao || '').trim().toUpperCase(), pais: item.pais, idioma: item.idioma, canal: item.canal, ...(fontes ? { fontes } : {}) };
}

/** Fontes por linha da rotação: busca (DuckDuckGo + diretórios), expertise, instagram. */
const FONTES_ROTACAO = { busca: 'duckduckgo', duckduckgo: 'duckduckgo', expertise: 'expertise', instagram: 'instagram' };
const FONTES_RECUSADAS = {
  maps: 'Google Maps precisa da aprovação do Gabriel (API Places oficial, com chave e faturamento)',
  anuncios: 'anúncios entram colando os links na tela Buscar (os termos do Meta proíbem ler a Biblioteca sozinho)',
};
function lerFontes(lista, erro = (m) => new Error(m)) {
  const saida = [];
  for (const bruto of lista) {
    const f = String(bruto).trim().toLowerCase();
    if (!f) continue;
    const valor = FONTES_ROTACAO[f] || (Object.values(FONTES_ROTACAO).includes(f) ? f : null);
    if (FONTES_RECUSADAS[f]) throw erro(`fonte "${f}": ${FONTES_RECUSADAS[f]}`);
    if (!valor) throw erro(`fonte desconhecida: ${f} (use ${Object.keys(FONTES_ROTACAO).filter((x) => x !== 'duckduckgo').join(', ')})`);
    if (!saida.includes(valor)) saida.push(valor);
  }
  return saida;
}

/** Fontes de uma linha: as da linha, ou o padrão (EUA: busca + Expertise; Brasil: Instagram primeiro, depois busca; resto: busca). */
export function fontesDaLinha(item) {
  if (item.fontes?.length) return item.fontes;
  return item.pais === 'US' ? ['duckduckgo', 'expertise'] : item.pais === 'BR' ? ['instagram', 'duckduckgo'] : ['duckduckgo'];
}

/** Texto da rotação (uma linha por item: nicho | cidade | estado | país | idioma | canal). */
export function lerRotacaoTexto(texto) {
  return texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linha, i) => {
    const [nicho, cidade, regiao, pais, idioma, canal, fontes] = linha.split('|').map((s) => (s || '').trim());
    return validarItem({ nicho, cidade, regiao, pais: (pais || 'US').toUpperCase(), idioma: idioma || 'en', canal: canal || 'email', fontes: fontes ? fontes.split(/[+,\s]+/) : null }, i);
  });
}

const NOME_FONTE = { duckduckgo: 'busca', expertise: 'expertise', instagram: 'instagram' };
export function rotacaoParaTexto(rotacao) {
  return rotacao.map((r) => [r.nicho, r.cidade, r.regiao, r.pais, r.idioma, r.canal, ...(r.fontes?.length ? [r.fontes.map((f) => NOME_FONTE[f] || f).join('+')] : [])].join(' | ')).join('\n');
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

    // Rotação nova aguardando aprovação (ou sem item ativo): nenhuma busca nova, só mede de novo a fila.
    migrarRotacao(ws, 'rodada');
    const cr = configRodada(ws.config());
    const semBusca = propostaAguardando(cr) ? 'rotação nova aguardando sua aprovação' : !cr.ativos.length ? 'rotação sem item ativo' : null;
    const indice = semBusca ? null : cr.proximo % cr.ativos.length;
    const item = semBusca ? null : validarItem(cr.ativos[indice], indice);
    const maximo = op.maximo || cr.maximo;
    const registro = rodadas.inserir({ chave, estado: 'rodando', inicio: new Date(agora).toISOString(), item, maximo, semBusca });
    ws.registro.anotar({ acao: 'rodada-iniciada', regra: 'rodada-agendada', ator: 'rodada', alvo: registro.id, detalhe: { chave, item, maximo, semBusca } });
    log(item ? `Rodada ${chave}: ${item.nicho} em ${item.cidade}, ${item.regiao} (${item.pais}, ${item.idioma}, ${item.canal}), máximo ${maximo}.` : `Rodada ${chave}: sem busca nova (${semBusca}). Só mede de novo a fila.`);

    const naFila = ws.leads.filtrar((l) => ['analisado', 'rascunho', 'aprovado'].includes(l.estado)).map((l) => l.id);
    const precisaNavegador = item || naFila.length;
    const nav = op.navegador || (!precisaNavegador || (op.buscaFn && op.reanalisarFn) ? null : await abrirNavegador());
    const resumo = { chave, item, semBusca, rotacao: situacaoRotacao(cr, config.fuso), diagnostico: null, novos: [], descartados: [], remedidos: 0, mudaram: [], filaCancelada: [], briefs: [], rascunhos: [], semRascunho: [], aguardandoAprovacao: [], erros: [] };
    try {
      // 1. Busca e análise do próximo item da rotação.
      // WhatsApp: mesma busca e análise; o lead precisa de WhatsApp público no site. Nunca envia.
      if (item) {
        const busca = await (op.buscaFn || executarBusca)(ws, { ...item, fontes: fontesDaLinha(item), maximo }, { navegador: nav, progresso: (p) => p.etapa === 'analise' && log(`  ${p.texto} (${p.atual}/${p.total})`) });
        resumo.erros.push(...(busca.erros || []));
        for (const id of busca.leadIds || []) {
          const l = ws.leads.obter(id);
          if (l.estado === 'analisado') resumo.novos.push({ leadId: id, empresa: l.empresa, dominio: l.dominio, nota: l.nota });
        }
        const descartes = (busca.descartados || []).filter((d) => d.motivo !== 'acima do máximo desta busca');
        resumo.conhecidos = descartes.filter((d) => d.motivo === 'já analisado antes').length;
        resumo.descartados = descartes.filter((d) => d.motivo !== 'já analisado antes').map((d) => ({ dominio: d.dominio, motivo: d.motivo }));
        resumo.encontrados = busca.encontrados || 0;
        resumo.diagnostico = busca.diagnostico || null;
        resumo.paraConferir = (busca.leadIds || []).map((id) => ws.leads.obter(id)).filter((l) => l?.estado === 'conferir').map((l) => ({ leadId: l.id, empresa: l.empresa, usuario: l.instagram?.usuario }));
        // Anúncios: a rodada não lê a Biblioteca do Meta; deixa a busca pronta para o Gabriel abrir e colar.
        if (item.pais === 'BR') resumo.bibliotecaMeta = linkBibliotecaMeta(item);
      }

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

    // 3. Rascunhos pelo modelo (sem IA, sem gastar tokens) para os leads bons sem rascunho (04/12/2026).
    // Antes eram briefs para o Claude Code; o Claude Code continua opcional na tela do lead.
    // Sem busca nova (rotação aguardando aprovação), a rodada só mede: nenhum rascunho novo.
    for (const l of semBusca ? [] : ws.leads.filtrar((x) => x.estado === 'analisado')) {
      try {
        const r = criarRascunhoModelo(ws, l.id, 'rodada');
        resumo.rascunhos.push({ leadId: l.id, empresa: l.empresa, rascunhoId: r.id });
      } catch (e) {
        resumo.semRascunho.push({ leadId: l.id, empresa: l.empresa, motivo: e.message });
      }
    }
    resumo.aguardandoAprovacao = ws.rascunhos.filtrar((r) => r.estado === 'pronto').map((r) => ({ leadId: r.leadId, empresa: ws.leads.obter(r.leadId)?.empresa }));

    const fim = new Date(ws.relogio()).toISOString();
    rodadas.atualizar(registro.id, { estado: 'ok', fim, resumo: { novos: resumo.novos.length, descartados: resumo.descartados.length, remedidos: resumo.remedidos, mudaram: resumo.mudaram.length, rascunhos: resumo.rascunhos.length } });
    // Avança a rotação só no sucesso.
    if (item) ws.alterarConfig((c) => { c.rodada = { ...(c.rodada || {}), proximo: (indice + 1) % cr.ativos.length }; });
    acrescentarLinha(path.join(ws.pasta, 'rodadas-resumo.jsonl'), { data: fim, ...resumo });
    ws.registro.anotar({ acao: 'rodada-concluida', regra: 'rodada-agendada', ator: 'rodada', alvo: registro.id, detalhe: { chave, novos: resumo.novos.length, descartados: resumo.descartados.length, remedidos: resumo.remedidos, mudaram: resumo.mudaram.length, rascunhos: resumo.rascunhos.length, erros: resumo.erros.length } });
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
  const onde = r.item ? `${r.item.nicho} em ${r.item.cidade}${r.item.regiao ? `, ${r.item.regiao}` : ''}` : `Sem busca nova (${r.semBusca})`;
  const linhas = [];
  if (r.rotacao?.texto) linhas.push(r.rotacao.texto);
  const achou = r.item ? `${r.encontrados || 0} encontrado(s), ` : '';
  linhas.push(`${onde}: ${achou}${r.novos.length} lead(s) novo(s), ${r.descartados.length} descartado(s), ${r.conhecidos || 0} já conhecido(s), ${r.remedidos} medido(s) de novo, ${r.mudaram.length} mudou(aram), ${(r.rascunhos || []).length} rascunho(s) escrito(s) pelo modelo (sem tokens), ${r.aguardandoAprovacao.length} rascunho(s) esperando aprovação.`);
  // Busca sem lead novo: diz o porquê (erro na fonte, bloqueio, nenhum resultado, tudo filtrado ou descartado).
  if (r.item && r.diagnostico && r.diagnostico.motivo !== 'ok') linhas.push(`  por quê: ${r.diagnostico.texto}`);
  for (const n of r.novos) linhas.push(`  novo: ${n.empresa} (${n.dominio}), nota ${n.nota}`);
  if (r.paraConferir?.length) linhas.push(`  Instagram para conferir à mão: ${r.paraConferir.map((p) => `@${p.usuario}`).join(', ')}`);
  if (r.bibliotecaMeta) linhas.push(`  anúncios desta linha (abrir e colar em Buscar): ${r.bibliotecaMeta}`);
  for (const m of r.mudaram) linhas.push(`  mudou: ${m.empresa}: ${m.antes || '—'} → ${m.depois || '—'}${m.continua ? '' : ' (descartado)'}`);
  for (const f of r.filaCancelada) linhas.push(`  tirado da fila: ${f.empresa} (o problema sumiu)`);
  const motivos = {};
  for (const d of r.descartados) motivos[d.motivo.replace(/\s*\(.*$/, '')] = (motivos[d.motivo.replace(/\s*\(.*$/, '')] || 0) + 1;
  if (Object.keys(motivos).length) linhas.push(`  descartes: ${Object.entries(motivos).map(([k, v]) => `${k}: ${v}`).join('; ')}`);
  for (const e of r.erros) linhas.push(`  aviso: ${e}`);
  return linhas.join('\n');
}
