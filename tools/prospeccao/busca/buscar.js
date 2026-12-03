import path from 'node:path';
import { buscarDuckDuckGo, buscarExpertise, urlsExpertise, lerUrlsColadas, chaveDoEndereco, DIRETORIOS } from './fontes.js';
import { marcaFranquia } from './franquias.js';
import { pontuar, anuncioFraco } from './pontuacao.js';
import { escolherNome, limparNome } from './nome.js';
import { whatsappPublico } from '../analise/achados.js';
import { formatarBR } from '../regras/whatsapp.js';
import { analisarSite, abrirNavegador } from '../analise/analisar.js';
import { Supressao } from '../regras/supressao.js';
import { idiomaPadrao } from '../regras/paises.js';

/** Nome provisório até a análise ler og:site_name, schema.org e o logo. */
function nomeEmpresa(titulo, dominio) {
  const t = limparNome((titulo || '').split(/\s[|\-–—:]\s|\s·\s/).pop());
  return t && t.length <= 70 ? t : dominio;
}

/** Converte a análise em provas guardadas (uma por achado, captura e sinal). */
export function salvarProvas(ws, lead, analise) {
  const base = { leadId: lead.id, url: analise.url, data: analise.data };
  const telaCel = analise.capturas.find((c) => c.tela === 'celular' && c.tipo === 'primeira-tela')?.arquivo || null;
  const provas = [];
  const add = (p) => provas.push(ws.provas.inserir({ ...base, ...p }));
  for (const c of analise.capturas) {
    add({ codigo: `captura-${c.tela}`, tipo: 'captura', rotulo: c.tela === 'celular' ? `Captura no celular (375x812), ${c.tipo}` : `Captura no PC (1366x768), ${c.tipo}`, valor: { viewport: c.tela === 'celular' ? '375x812' : '1366x768', tipo: c.tipo }, captura: c.arquivo });
  }
  // Cada achado leva o recorte que o mostra; começa "não conferido" até o usuário olhar a captura.
  for (const a of analise.achados) add({ codigo: a.codigo, tipo: 'medicao', rotulo: a.rotulo, valor: a.valor, captura: a.captura || telaCel, conferida: false });
  const s = analise.sinais || {};
  if (s.anosTrecho) add({ codigo: 'anos-no-mercado', tipo: 'texto-site', rotulo: `Texto do site: "${s.anosTrecho}"`, valor: { trecho: s.anosTrecho, ano: s.anoFundacao, anos: s.anosNoMercado }, captura: telaCel, conferida: false });
  // Avaliações: só com a fonte. Número só nos dados estruturados (invisível ao visitante) não vira argumento.
  if (s.avaliacoes?.total && s.avaliacoes.visivel) {
    add({ codigo: 'avaliacoes', tipo: 'avaliacao', rotulo: `Avaliações: nota ${s.avaliacoes.nota}, ${s.avaliacoes.total} avaliações (texto visível na página inicial: "${s.avaliacoes.trecho}")`, valor: { nota: s.avaliacoes.nota, total: s.avaliacoes.total, fonte: 'texto visível + JSON-LD', trecho: s.avaliacoes.trecho }, conferida: false });
  } else if (s.avaliacoes?.total) {
    add({ codigo: 'avaliacoes-nao-visiveis', tipo: 'sinal', rotulo: `Dados estruturados (JSON-LD, ${s.avaliacoes.item || 'sem item'}) declaram nota ${s.avaliacoes.nota} e ${s.avaliacoes.total} avaliações, mas o número não aparece na página. Não citar.`, valor: { nota: s.avaliacoes.nota, total: s.avaliacoes.total, fonte: 'JSON-LD aggregateRating', visivel: false } });
  }
  // WhatsApp público: o número e o lugar exato onde aparece (exigência da regra do Brasil).
  const w = whatsappPublico(analise.medicoes.celular || {});
  if (w) {
    const onde = `${w.origem === 'link' ? 'link do WhatsApp' : 'número escrito ao lado de "WhatsApp"'} no ${w.onde}`;
    add({ codigo: 'whatsapp-publico', tipo: 'contato', rotulo: `WhatsApp público ${formatarBR(w.numero)}: ${onde}${w.pagina ? ` (${w.pagina})` : ''}`, valor: { ...w, ondeTexto: onde }, captura: analise.recortes?.whatsapp || telaCel, conferida: false });
  }
  if (s.contratando) add({ codigo: 'contratando', tipo: 'sinal', rotulo: `Texto do site: "${s.contratando}"`, valor: { trecho: s.contratando } });
  return provas;
}

/**
 * Reabre o site e mede de novo (regra: antes de enviar, conferir se a observação ainda vale).
 * Provas antigas ficam marcadas como obsoletas: rascunho que as cita volta a ser bloqueado.
 */
export async function reanalisarLead(ws, leadId, { navegador = null, analisar = analisarSite, ator = 'usuario' } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('lead não encontrado');
  const analise = await analisar(lead.site, { navegador, pastaCapturas: path.join(ws.pastaCapturas, lead.id), prefixo: `${lead.dominio.replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`, relogio: ws.relogio, canal: lead.canal || 'email' });
  const antigas = ws.provas.filtrar((p) => p.leadId === leadId && !p.obsoleta);
  // Mesmos achados de antes: as provas (e o "Conferi na captura") continuam valendo; só anota a nova medição.
  const codigos = (lista) => [...new Set(lista)].sort().join(',');
  const antes = codigos(antigas.filter((p) => p.tipo === 'medicao').map((p) => p.codigo));
  const depois = codigos(analise.achados.map((a) => a.codigo));
  const mudou = antes !== depois;
  const registroAnalise = ws.analises.inserir({ leadId, ...analise });
  if (mudou) {
    for (const p of antigas) ws.provas.atualizar(p.id, { obsoleta: true });
    salvarProvas(ws, lead, analise);
  } else {
    for (const p of antigas) ws.provas.atualizar(p.id, { remedidaEm: analise.data });
  }
  const emails = analise.medicoes.celular?.emails?.length ? analise.medicoes.celular.emails : lead.emails;
  const { nota, motivos } = pontuar({ achados: analise.achados, sinais: analise.sinais, emails, dominio: lead.dominio, anunciaGoogle: lead.sinais?.anunciaGoogle, nicho: lead.nicho, anuncio: lead.anuncio });
  // Anúncio conferido à mão com destino fraco qualifica mesmo sem dor no site (se houver contato e não for rede).
  const qualificaPorAnuncio = anuncioFraco(lead.anuncio) && !/franquia|sem e-mail|sem WhatsApp|não abriu|vazia/.test(analise.veredito.motivo);
  // Mesmos achados de antes: a regra nova de nota não descarta o que já estava pronto (rascunho guardado segue opcional).
  const continua = mudou ? analise.veredito.abordar || qualificaPorAnuncio : lead.estado !== 'descartado' || qualificaPorAnuncio;
  const mudaEstado = mudou || (qualificaPorAnuncio && lead.estado === 'descartado');
  const mudancas = { analiseId: registroAnalise.id, whatsapp: whatsappPublico(analise.medicoes.celular || {}) || lead.whatsapp || null, nota, motivos, sinais: { ...analise.sinais, anunciaGoogle: lead.sinais?.anunciaGoogle || 'nao-conferido' } };
  // Lead já enviado ou respondido não muda de estado; os outros seguem o novo veredito.
  if (mudaEstado && ['analisado', 'rascunho', 'descartado'].includes(lead.estado)) {
    Object.assign(mudancas, continua ? { estado: lead.estado === 'descartado' ? 'analisado' : lead.estado, descarte: null } : { estado: 'descartado', descarte: { motivo: `medido de novo: ${analise.veredito.motivo}` } });
  }
  ws.leads.atualizar(leadId, mudancas);
  if (!continua && lead.rascunhoId) {
    const r = ws.rascunhos.obter(lead.rascunhoId);
    if (r?.estado === 'pronto') ws.rascunhos.atualizar(r.id, { estado: 'descartado' });
  }
  ws.registro.anotar({ acao: 'medido-de-novo', regra: 'reabrir-antes-de-enviar', ator, alvo: leadId, detalhe: { mudou, antes, depois, veredito: analise.veredito.motivo } });
  return { analise, continua, mudou, antes, depois };
}

/**
 * Busca, filtra, analisa e dá nota. Tudo o que é descartado fica registrado com o motivo.
 * @param {import('../nucleo/workspace.js').Workspace} ws
 * @param {{nicho:string, cidade:string, regiao?:string, pais:string, idioma?:string, fontes?:string[], urls?:string, expertiseUrl?:string, maximo?:number}} pedido
 */
export async function executarBusca(ws, pedido, { progresso = () => {}, buscar = fetch, navegador = null, analisar = analisarSite } = {}) {
  const idioma = pedido.idioma || idiomaPadrao(pedido.pais);
  const canal = pedido.canal || 'email';
  // A Expertise.com só lista empresas dos EUA.
  const fontes = (pedido.fontes || ['duckduckgo', 'expertise']).filter((f) => f !== 'expertise' || pedido.pais === 'US');
  const descartados = [];
  const candidatos = [];
  const erros = [];

  progresso({ etapa: 'fontes', texto: 'Consultando fontes públicas' });
  if (fontes.includes('duckduckgo')) {
    const consulta = `${pedido.nicho} ${pedido.cidade} ${pedido.regiao || ''}`.trim();
    try { candidatos.push(...(await buscarDuckDuckGo(consulta, buscar))); } catch (e) { erros.push(`DuckDuckGo: ${e.message}`); }
  }
  if (fontes.includes('expertise')) {
    const urls = pedido.expertiseUrl ? [pedido.expertiseUrl] : pedido.regiao ? urlsExpertise(pedido.regiao, pedido.cidade, pedido.nicho) : [];
    const falhas = [];
    let achou = false;
    for (const url of urls) {
      try {
        const lista = await buscarExpertise(url, buscar);
        if (lista.length) { candidatos.push(...lista); achou = true; break; }
        falhas.push(`${url} (sem empresas na página)`);
      } catch (e) { falhas.push(`${url} (${e.message.replace(/^[^:]+:\s*/, '')})`); }
    }
    if (!urls.length) erros.push('Expertise.com: pulada (informe o estado ou cole o link da lista).');
    else if (!achou) erros.push(`Expertise.com: nenhuma lista encontrada para ${pedido.cidade}. Tentado: ${falhas.join('; ')}. Cole o link da lista, se existir.`);
  }
  candidatos.push(...lerUrlsColadas(pedido.urls));

  const supr = new Supressao(ws.pasta, ws.relogio);
  const conhecidos = new Set(ws.leads.todos().map((l) => l.dominio));
  const vistos = new Set();
  const fila = [];
  for (const c of candidatos) {
    // Link na bio (Linktree etc.) e wa.me: cada perfil é um lead "sem site"; o domínio sozinho juntaria todos.
    const dominio = chaveDoEndereco(c.url);
    if (!dominio || vistos.has(dominio)) continue;
    vistos.add(dominio);
    const registro = { titulo: c.titulo, dominio, fonte: c.fonte };
    if (DIRETORIOS.test(dominio)) { descartados.push({ ...registro, motivo: 'diretório ou rede social, não é o site da empresa' }); continue; }
    const marca = marcaFranquia({ titulo: c.titulo, dominio });
    if (marca) { descartados.push({ ...registro, motivo: `franquia (${marca})` }); continue; }
    if (conhecidos.has(dominio)) { descartados.push({ ...registro, motivo: 'já analisado antes' }); continue; }
    if (supr.conferir(`x@${dominio}`).suprimido) { descartados.push({ ...registro, motivo: 'na lista de recusa' }); continue; }
    fila.push({ ...c, dominio });
  }
  const lote = fila.slice(0, pedido.maximo || 12);
  for (const c of fila.slice(lote.length)) descartados.push({ titulo: c.titulo, dominio: c.dominio, fonte: c.fonte, motivo: 'acima do máximo desta busca' });

  const leadIds = [];
  const nav = lote.length ? navegador || (await abrirNavegador()) : null;
  try {
    for (const [i, c] of lote.entries()) {
      progresso({ etapa: 'analise', texto: `Analisando ${c.dominio}`, atual: i + 1, total: lote.length });
      const lead = ws.leads.inserir({
        empresa: nomeEmpresa(c.titulo, c.dominio), site: c.url, dominio: c.dominio,
        cidade: pedido.cidade, regiao: (pedido.regiao || '').toUpperCase(), pais: pedido.pais, idioma, nicho: pedido.nicho,
        fonte: c.fonte, emails: [], canal, estado: 'analisando', sinais: { anunciaGoogle: 'nao-conferido' },
      });
      const analise = await analisar(c.url, { navegador: nav, pastaCapturas: path.join(ws.pastaCapturas, lead.id), prefixo: c.dominio.replace(/[^a-z0-9]/g, '-'), relogio: ws.relogio, canal });
      const registroAnalise = ws.analises.inserir({ leadId: lead.id, ...analise });
      const emails = analise.medicoes.celular?.emails || [];
      salvarProvas(ws, lead, analise);
      const { nota, motivos } = pontuar({ achados: analise.achados, sinais: analise.sinais, emails, dominio: c.dominio, nicho: pedido.nicho });
      const estado = analise.veredito.abordar ? 'analisado' : 'descartado';
      const nome = escolherNome({ ...(analise.medicoes.celular?.nomes || {}), titulo: analise.medicoes.celular?.titulo || c.titulo, nomeDiretorio: c.fonte === 'expertise' ? c.titulo : null, dominio: c.dominio, cidade: pedido.cidade, regiao: pedido.regiao });
      ws.leads.atualizar(lead.id, {
        empresa: nome.nome, empresaFonte: nome.fonte, empresaConfianca: nome.confianca, empresaConferida: false,
        emails, whatsapp: whatsappPublico(analise.medicoes.celular || {}), analiseId: registroAnalise.id, nota, motivos, estado,
        sinais: { ...analise.sinais, anunciaGoogle: 'nao-conferido' },
        descarte: analise.veredito.abordar ? null : { motivo: analise.veredito.motivo },
      });
      if (!analise.veredito.abordar) descartados.push({ titulo: c.titulo, dominio: c.dominio, fonte: c.fonte, motivo: analise.veredito.motivo, leadId: lead.id });
      leadIds.push(lead.id);
    }
  } finally {
    if (nav && !navegador) await nav.close();
  }

  const busca = ws.buscas.inserir({ ...pedido, idioma, fontes, encontrados: candidatos.length, leadIds, descartados, erros });
  ws.registro.anotar({ acao: 'busca', regra: 'fontes-publicas', ator: 'usuario', alvo: busca.id, detalhe: { nicho: pedido.nicho, cidade: pedido.cidade, analisados: leadIds.length, descartados: descartados.length, erros } });
  progresso({ etapa: 'fim', texto: 'Busca concluída', buscaId: busca.id });
  return busca;
}
