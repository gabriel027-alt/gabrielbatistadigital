/**
 * Canal WhatsApp (Brasil primeiro). Regras:
 * - "Enviar" é só um link wa.me que o usuário abre e envia à mão, do chip de prospecção.
 *   Nada de automação do WhatsApp Web nem bibliotecas não oficiais (banem o número);
 *   mensagem fria pela API oficial não é permitida.
 * - O número principal do usuário (contato do site e conversão do Google Ads) nunca prospecta.
 * - Número do lead só quando público e comercial, com o lugar onde foi achado guardado como prova.
 */
export const NUMERO_PRINCIPAL = '5538998267717'; // segredos:permitir (número principal, já público no site)

/** DDDs válidos no Brasil. */
export const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export const LIMITE_WHATSAPP_PADRAO = 5;
export const LIMITE_WHATSAPP_MAXIMO = 20;

const digitos = (s) => String(s || '').replace(/\D/g, '');

/**
 * Normaliza um número brasileiro para 55 + DDD + número.
 * @param {string} texto
 * @param {{exigirCelular?:boolean}} [op] celular = 9 dígitos começando com 9 (o chip de prospecção precisa ser celular)
 * @returns {{ok:boolean, numero?:string, tipo?:'celular'|'fixo', erro?:string, aviso?:string}}
 */
export function normalizarBR(texto, { exigirCelular = false } = {}) {
  let d = digitos(texto).replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (!d.startsWith('55') || (d.length !== 12 && d.length !== 13)) {
    return { ok: false, erro: 'Número brasileiro: +55, DDD e o número (ex.: +55 38 9XXXX-XXXX).' };
  }
  const ddd = Number(d.slice(2, 4));
  if (!DDDS.has(ddd)) return { ok: false, erro: `DDD ${d.slice(2, 4)} não existe.` };
  const local = d.slice(4);
  if (local.length === 9) {
    if (!local.startsWith('9')) return { ok: false, erro: 'Celular com 9 dígitos começa com 9.' };
    return { ok: true, numero: d, tipo: 'celular' };
  }
  // 8 dígitos depois do DDD: telefone fixo, ou celular escrito sem o 9 (como o gerenciador do chip às vezes mostra).
  if (exigirCelular) {
    return {
      ok: false,
      erro: 'O número tem 8 dígitos depois do DDD. Celular no Brasil tem 9 e começa com 9; o gerenciador do chip às vezes mostra sem o 9. Confira o número exato que o WhatsApp Business mostra (Configurações → Perfil) e digite com o 9.',
    };
  }
  return { ok: true, numero: d, tipo: 'fixo', aviso: 'Número com 8 dígitos depois do DDD (fixo). O WhatsApp Business funciona com fixo, mas confira se ele aparece como WhatsApp no site.' };
}

export function formatarBR(numero) {
  const d = digitos(numero);
  if (d.length === 13) return `+55 ${d.slice(2, 4)} ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.length === 12) return `+55 ${d.slice(2, 4)} ${d.slice(4, 8)}-${d.slice(8)}`;
  return d;
}

/** Número de prospecção do usuário: celular brasileiro válido e nunca o principal. */
export function validarNumeroProspeccao(texto) {
  const r = normalizarBR(texto, { exigirCelular: true });
  if (!r.ok) return r;
  if (r.numero === NUMERO_PRINCIPAL) {
    return { ok: false, erro: 'Este é o seu número principal (contato do site e conversão do Google Ads). Ele nunca pode prospectar: use o chip separado.' };
  }
  return r;
}

/** Link que o usuário abre e envia à mão. Não envia nada sozinho. */
export function linkWaMe(numero, texto) {
  return `https://wa.me/${digitos(numero)}?text=${encodeURIComponent(texto)}`;
}

/** Extrai o número de um link wa.me / api.whatsapp.com / whatsapp://. */
export function numeroDeLink(href) {
  const h = String(href || '');
  const m = h.match(/wa\.me\/(\+?\d{10,15})/i) || h.match(/[?&]phone=(\+?\d{10,15})/i);
  return m ? digitos(m[1]) : null;
}
