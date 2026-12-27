// API oficial do WhatsApp (Cloud API da Meta). Só responde dentro da janela de 24 horas aberta pela pessoa.
// O token fica cifrado em privado.dpapi (Configurações → Agente que responde), nunca no Git nem no registro.
import crypto from 'node:crypto';
import fs from 'node:fs';

export const VERSAO_GRAPH = 'v24.0';
const base = (numeroId) => `https://graph.facebook.com/${VERSAO_GRAPH}/${numeroId}`;

/** Confere a assinatura X-Hub-Signature-256 que a Meta manda em cada webhook. */
export function assinaturaValida(corpoBruto, cabecalho, chaveSecreta) {
  if (!chaveSecreta || !cabecalho || !String(cabecalho).startsWith('sha256=')) return false;
  const esperado = crypto.createHmac('sha256', chaveSecreta).update(corpoBruto).digest('hex');
  const recebido = String(cabecalho).slice(7);
  return recebido.length === esperado.length && crypto.timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado));
}

async function chamar(url, { token, corpo, form, buscar = fetch }) {
  const r = await buscar(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : form,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = j.error || {};
    const msg = e.code === 190 ? 'o token da Meta venceu ou foi recusado (gere o permanente em Configurações → Agente)' : e.code === 131047 ? 'passou a janela de 24 horas: só o Gabriel pode retomar' : e.message || `HTTP ${r.status}`;
    throw new Error(`WhatsApp: ${msg}`);
  }
  return j;
}

export function enviarTexto({ token, numeroId, para, texto }, opcoes = {}) {
  return chamar(`${base(numeroId)}/messages`, { token, ...opcoes, corpo: { messaging_product: 'whatsapp', to: para, type: 'text', text: { body: texto, preview_url: false } } });
}

/** Sobe a imagem da prévia e manda com a legenda. */
export async function enviarImagem({ token, numeroId, para, arquivo, legenda }, opcoes = {}) {
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'image/png');
  form.append('file', new Blob([fs.readFileSync(arquivo)], { type: 'image/png' }), 'previa.png');
  const { id } = await chamar(`${base(numeroId)}/media`, { token, ...opcoes, form });
  return chamar(`${base(numeroId)}/messages`, { token, ...opcoes, corpo: { messaging_product: 'whatsapp', to: para, type: 'image', image: { id, caption: legenda } } });
}

/** Marca como lida e mostra "digitando…". Falhar aqui não impede a resposta. */
export async function marcarLidaDigitando({ token, numeroId, mensagemId }, opcoes = {}) {
  try {
    await chamar(`${base(numeroId)}/messages`, { token, ...opcoes, corpo: { messaging_product: 'whatsapp', status: 'read', message_id: mensagemId, typing_indicator: { type: 'text' } } });
  } catch { /* só um enfeite */ }
}

/**
 * Tira do webhook o que interessa: mensagens recebidas e as que o próprio Gabriel mandou pelo app (coexistência).
 * @returns {{recebidas:Array<{de:string,id:string,texto:string,tipo:string,nome:string,em:number}>, doGabriel:Array<{para:string,texto:string}>, falhas:string[]}}
 */
export function lerWebhook(json) {
  const recebidas = [];
  const doGabriel = [];
  const falhas = [];
  for (const entrada of json?.entry || []) {
    for (const mudanca of entrada.changes || []) {
      const v = mudanca.value || {};
      // O ID do número que recebeu: é por ele que o servidor sabe se é o número do Gabriel ou o de um cliente.
      const numeroId = v.metadata?.phone_number_id ? String(v.metadata.phone_number_id) : '';
      const nomes = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      for (const m of v.messages || []) {
        const texto = m.text?.body || m.button?.text || m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || m.image?.caption || '';
        recebidas.push({ de: m.from, id: m.id, texto, tipo: m.type, nome: nomes[m.from] || '', em: Number(m.timestamp || 0) * 1000, numeroId });
      }
      for (const m of v.message_echoes || []) doGabriel.push({ para: m.to, texto: m.text?.body || `(${m.type})`, numeroId });
      for (const s of v.statuses || []) if (s.status === 'failed') falhas.push(`${s.recipient_id}: ${s.errors?.[0]?.title || 'falhou'}`);
    }
  }
  return { recebidas, doGabriel, falhas };
}
