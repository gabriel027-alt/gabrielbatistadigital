// Cadastro dos clientes do atendente: uma pasta por cliente no workspace (fora do Git), com config.json e conversas.json.
// O token de cada cliente fica no cofre (privado.dpapi), nunca no config. Sem token próprio, usa o do usuário do sistema
// do Gabriel, que acessa a conta do cliente como parceiro.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { roteiroModelo } from './roteiro.js';

export const pastaAtendentes = (ws) => path.join(ws.pasta, 'atendentes');
const pastaDe = (ws, id) => path.join(pastaAtendentes(ws), id);
const arqConfig = (ws, id) => path.join(pastaDe(ws, id), 'config.json');
const chaveToken = (id) => `atendenteToken_${id}`;

export function validarId(id) {
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(id || ''))) throw new Error('O identificador do cliente usa só letras minúsculas, números e hífen (ex.: bioativa).');
  return id;
}

export function listar(ws) {
  const base = pastaAtendentes(ws);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base).flatMap((id) => { const c = obter(ws, id); return c ? [c] : []; });
}

export function obter(ws, id) {
  try { return JSON.parse(fs.readFileSync(arqConfig(ws, id), 'utf8')); } catch { return null; }
}

export function salvar(ws, cfg) {
  validarId(cfg.id);
  fs.mkdirSync(pastaDe(ws, cfg.id), { recursive: true });
  fs.writeFileSync(arqConfig(ws, cfg.id), JSON.stringify({ ...cfg, atualizadoEm: new Date(ws.relogio()).toISOString() }, null, 2));
  return obter(ws, cfg.id);
}

export function criar(ws, { id, nome }) {
  validarId(id);
  if (obter(ws, id)) throw new Error(`Já existe o cliente "${id}".`);
  if (!String(nome || '').trim()) throw new Error('Falta o nome do negócio.');
  return salvar(ws, {
    id,
    nome: nome.trim(),
    ativo: false,
    numeroId: '',
    wabaId: '',
    telegramChatId: '',
    codigoTelegram: crypto.randomBytes(4).toString('hex'),
    copiaGabriel: true,
    roteiro: roteiroModelo(nome.trim()),
    criadoEm: new Date(ws.relogio()).toISOString(),
  });
}

export function atualizar(ws, id, mudancas) {
  const c = obter(ws, id);
  if (!c) throw new Error(`Não achei o cliente "${id}".`);
  return salvar(ws, { ...c, ...mudancas });
}

export const porNumeroId = (ws, numeroId) => (numeroId ? listar(ws).find((c) => String(c.numeroId) === String(numeroId)) || null : null);
export const porCodigo = (ws, codigo) => (codigo ? listar(ws).find((c) => c.codigoTelegram === String(codigo).trim()) || null : null);
export const porChat = (ws, chatId) => listar(ws).filter((c) => c.telegramChatId && String(c.telegramChatId) === String(chatId));

export function tokenDe(ws, cfg) {
  const p = ws.privado();
  return p[chaveToken(cfg.id)] || p.agenteToken || '';
}

export function salvarToken(ws, id, token) {
  validarId(id);
  if (!String(token || '').trim()) throw new Error('Token vazio.');
  ws.salvarPrivado({ [chaveToken(id)]: String(token).trim() });
}

export const pastaDoCliente = pastaDe;

/** Fim do contrato (LGPD): apaga a pasta do cliente (config e conversas) e o token dele. Não toca no número, que é do cliente. */
export function encerrar(ws, id) {
  validarId(id);
  if (!obter(ws, id)) throw new Error(`Não achei o cliente "${id}".`);
  fs.rmSync(pastaDe(ws, id), { recursive: true, force: true });
  ws.salvarPrivado({ [chaveToken(id)]: undefined });
}
