import { pontuar, anuncioFraco, DESTINOS_ANUNCIO, PLATAFORMAS_ANUNCIO } from './pontuacao.js';

/**
 * Anúncio conferido à mão (Biblioteca de Anúncios do Meta ou Central de Transparência de Anúncios do Google).
 * A ferramenta não consulta essas páginas sozinha: os termos de uso ainda serão conferidos antes de qualquer automação.
 * Gabriel abre a biblioteca, vê o anúncio e o destino, e anota aqui com o link de onde viu. Isso vira prova.
 */
export const FONTES_ANUNCIO = /^https:\/\/(?:www\.)?(?:facebook\.com\/ads\/library|adstransparency\.google\.com)\b/i;

export function salvarAnuncio(ws, leadId, { plataforma, destino, fonte, extras = {} }, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('lead não encontrado');
  const antigas = ws.provas.filtrar((p) => p.leadId === leadId && p.codigo === 'anuncio-ativo' && !p.obsoleta);
  for (const p of antigas) ws.provas.atualizar(p.id, { obsoleta: true });
  if (!plataforma) {
    ws.leads.atualizar(leadId, { anuncio: null });
    recalcularNota(ws, leadId);
    ws.registro.anotar({ acao: 'anuncio-removido', regra: 'anuncio-conferido-a-mao', ator, alvo: leadId });
    return null;
  }
  if (!PLATAFORMAS_ANUNCIO[plataforma]) throw new Error('Escolha onde o anúncio aparece: Meta ou Google.');
  if (!DESTINOS_ANUNCIO[destino]) throw new Error('Escolha para onde o anúncio leva.');
  if (!FONTES_ANUNCIO.test(fonte || '')) throw new Error('Cole o link da Biblioteca de Anúncios do Meta (facebook.com/ads/library) ou da Central de Transparência do Google (adstransparency.google.com) onde você viu o anúncio.');
  const conferidoEm = new Date(ws.relogio()).toISOString();
  const anuncio = { plataforma, destino, fonte, conferidoEm, ...extras };
  const detalhes = [extras.pagina && `página "${extras.pagina}"`, extras.anuncioId && `anúncio ${extras.anuncioId}`, extras.ativoDesde && `ativo desde ${extras.ativoDesde.split('-').reverse().join('/')}`, extras.destinoUrl && `destino ${extras.destinoUrl}`].filter(Boolean).join(', ');
  const prova = ws.provas.inserir({
    leadId, codigo: 'anuncio-ativo', tipo: 'anuncio', url: fonte, data: conferidoEm,
    rotulo: `Anúncio ativo em ${PLATAFORMAS_ANUNCIO[plataforma]}, conferido à mão: ${DESTINOS_ANUNCIO[destino].texto}${detalhes ? ` (${detalhes})` : ''}`,
    valor: anuncio, conferida: true,
  });
  ws.leads.atualizar(leadId, { anuncio, sinais: { ...lead.sinais, anunciaGoogle: plataforma === 'google' ? 'sim' : lead.sinais?.anunciaGoogle } });
  const { qualifica } = recalcularNota(ws, leadId);
  // Lead descartado só por "sem dor forte" volta para a fila quando o anúncio leva a um destino fraco.
  const atual = ws.leads.obter(leadId);
  if (atual.estado === 'descartado' && anuncioFraco(anuncio) && /sem dor forte|site bom/.test(atual.descarte?.motivo || '')) {
    ws.leads.atualizar(leadId, { estado: 'analisado', descarte: null });
  }
  ws.registro.anotar({ acao: 'anuncio-conferido', regra: 'anuncio-conferido-a-mao', ator, alvo: leadId, detalhe: { plataforma, destino, fonte, qualifica } });
  return prova;
}

/** Recalcula a nota com a análise mais recente e o anúncio anotado. */
export function recalcularNota(ws, leadId) {
  const lead = ws.leads.obter(leadId);
  const analise = lead.analiseId ? ws.analises.obter(lead.analiseId) : null;
  const r = pontuar({ achados: analise?.achados || [], sinais: { ...(analise?.sinais || {}), instagram: lead.instagram, secretaria: lead.secretaria, google: lead.google }, emails: lead.emails, dominio: lead.dominio, anunciaGoogle: lead.sinais?.anunciaGoogle, nicho: lead.nicho, anuncio: lead.anuncio });
  ws.leads.atualizar(leadId, { nota: r.nota, motivos: r.motivos });
  return r;
}

/** Avaliações do Perfil da Empresa no Google, conferidas à mão (Maps): total e nota. Vazio apaga. */
export function anotarGoogle(ws, leadId, { avaliacoes = '', nota = '' } = {}, ator = 'usuario') {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const total = parseInt(String(avaliacoes).replace(/\D/g, ''), 10);
  const n = parseFloat(String(nota).replace(',', '.'));
  const google = Number.isFinite(total) ? { avaliacoes: total, ...(Number.isFinite(n) && n > 0 && n <= 5 ? { nota: n } : {}), conferidoEm: new Date(ws.relogio()).toISOString() } : null;
  ws.leads.atualizar(leadId, { google });
  ws.registro.anotar({ acao: 'google-conferido', regra: 'conferencia-manual', ator, alvo: leadId, detalhe: google || { apagado: true } });
  return recalcularNota(ws, leadId);
}