import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Workspace } from '../nucleo/workspace.js';
import { carregarOuro } from '../qualidade/ouro.js';

/** Terça, 01/12/2026, 10:00 em Brasília (08:00 em Raleigh). */
export const AGORA = Date.parse('2026-12-01T13:00:00Z');

/** Cofre de teste (sem DPAPI, para rodar rápido); o DPAPI real tem teste próprio. */
export const COFRE_TESTE = { proteger: (s) => Buffer.from(s).toString('base64'), desproteger: (s) => Buffer.from(s, 'base64').toString() };

export function pastaTemporaria(nome = 'prosp') {
  return fs.mkdtempSync(path.join(os.tmpdir(), `${nome}-`));
}

export function criarWsTeste({ relogio } = {}) {
  let agora = AGORA;
  const rel = relogio || (() => agora);
  const pasta = pastaTemporaria();
  const ws = Workspace.garantir('teste', 'workspace-gabriel', { pasta, relogio: rel, cofre: COFRE_TESTE });
  ws.avancar = (ms) => { agora += ms; };
  return ws;
}

/** Lead e provas a partir de um exemplo de ouro, com e-mail fictício (.test). */
export function semearDoOuro(ws, indice = 0, { email = `contato@empresa${indice}.test`, conferidas = true } = {}) {
  const ex = carregarOuro()[indice];
  const lead = ws.leads.inserir({ ...ex.lead, id: undefined, site: `https://${ex.lead.dominio}`, emails: email ? [email] : [], estado: 'analisado', nota: 60, motivos: [], fonte: 'teste', empresaConfianca: 'alta', empresaFonte: 'schema.org' });
  const mapa = {};
  for (const p of ex.provas) {
    const nova = ws.provas.inserir({ ...p, id: undefined, leadId: lead.id, data: new Date(AGORA).toISOString(), url: `https://${ex.lead.dominio}/`, conferida: conferidas });
    mapa[p.id] = nova.id;
  }
  const frases = ex.rascunho.frases.map((f) => ({ ...f, provaIds: (f.provaIds || []).map((id) => mapa[id]) }));
  return { lead, mapa, rascunho: { ...ex.rascunho, frases }, exemplo: ex };
}

export function configurarAssinatura(ws) {
  ws.salvarPrivado({ emailRemetente: 'remetente@exemplo.test', enderecoPostal: 'Caixa Postal 1, Cidade Exemplo' });
}

export function criarRascunhoPronto(ws, indice = 0, opcoes) {
  const s = semearDoOuro(ws, indice, opcoes);
  const r = ws.rascunhos.inserir({ leadId: s.lead.id, ...s.rascunho, variante: 'A', escritor: 'teste', nivel: 'aprovacao', estado: 'pronto', versoes: [], edicoes: 0 });
  ws.leads.atualizar(s.lead.id, { estado: 'rascunho', rascunhoId: r.id });
  return { ...s, rascunhoId: r.id };
}

/** Cliente mínimo da interface que guarda o cookie de sessão (cria o PIN se preciso). */
export async function entrar(url, pin = '482913') {
  let cookie = '';
  const pedir = async (caminho, { metodo = 'GET', corpo = null, cabecalhos = {} } = {}) => {
    const r = await fetch(new URL(caminho, url), {
      method: metodo, redirect: 'manual',
      headers: { ...(cookie ? { Cookie: cookie } : {}), ...(corpo ? { 'Content-Type': 'application/x-www-form-urlencoded', Origin: url.replace(/\/$/, '') } : {}), ...cabecalhos },
      body: corpo ? new URLSearchParams(corpo).toString() : undefined,
    });
    const set = r.headers.get('set-cookie');
    if (set && set.startsWith('sessao=')) cookie = set.split(';')[0];
    return r;
  };
  await pedir('/pin/criar', { metodo: 'POST', corpo: { pin, pin2: pin } });
  if (!cookie) await pedir('/entrar', { metodo: 'POST', corpo: { pin } });
  const html = await (await pedir('/')).text();
  const csrf = html.match(/name="_csrf" value="([a-f0-9]+)"/)?.[1];
  return { pedir, csrf, cookie: () => cookie };
}

export function desligarEnsaio(ws) {
  const c = ws.config();
  c.regras.ensaio = false;
  ws.salvarConfig(c);
}
