/**
 * Caça diária de perfis do Instagram (dias úteis, sem IA, sem gastar token).
 *
 * Pela Tavily (plano grátis: 1.000 consultas/mês), percorre uma rotação de nichos × cidades de MG,
 * um pedaço por dia, e só põe na fila "Conferir à mão" quem passa no filtro de qualidade.
 * Nunca abre páginas da Meta: lê só o título e o trecho que o buscador devolve.
 *
 * O filtro resume o que as prospecções de dezembro/2026 ensinaram (ver CLAUDE.md, seções de 07 a 19/12):
 * - responde quem fala direto com o dono: profissional individual (Dra./Dr./biomédica), não clínica grande;
 * - ticket alto: harmonização, toxina, preenchimento, bioestimulador, lábios, clareamento, facetas, HOF, laser;
 * - bons alvos ficaram entre ~4 mil e ~33 mil seguidores; menos de 1.500 é pequeno, mais de 60 mil já tem estrutura;
 * - descarta: rede, franquia, unidades, curso/mentoria, site próprio no trecho, só serviço barato,
 *   nutrição e psicologia (perfis fracos), cirurgia plástica (a equipe recusa), registro de outro estado.
 *
 * Desde 31/12/2026 (decisão do Gabriel) a rotação é de negócios de serviço caro com o dono à frente: noivas,
 * cabelo, reformas e móveis planejados (`avaliarNegocio`). As clínicas quase sempre já tinham estrutura; o filtro
 * delas (`avaliarCandidato`) fica para quando um nicho sem `ramo` voltar à rotação.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buscarTavily } from './fontes.js';
import { perfisDoResultado } from './instagram.js';
import { acharExistente, criarLeadInstagram } from './buscar.js';
import { linksDoTexto, siteDoArroba, testarLink } from './entrada.js';

/** `ramo`: palavra que precisa aparecer no perfil, porque o buscador devolve negócios de outros nichos. */
export const NICHOS_CACA = [
  { consulta: 'maquiadora de noivas', nicho: 'maquiagem para noivas', ramo: /noiv|casamento/i },
  { consulta: 'ateliê vestidos de noiva sob medida', nicho: 'ateliê de noivas', ramo: /noiv|alta costura|sob medida/i },
  { consulta: 'especialista mega hair loiros', nicho: 'cabelo especializado', ramo: /mega ?hair|loir|mechas|cachos|alongamento capilar/i },
  { consulta: 'reformas e construção', nicho: 'reformas', ramo: /reforma|constru|\bobras?\b/i },
  { consulta: 'móveis planejados marcenaria', nicho: 'móveis planejados', ramo: /planejad|marcenaria|sob medida|marceneir/i },
];
export const CIDADES_CACA = ['Belo Horizonte', 'Montes Claros', 'Contagem', 'Uberlândia', 'Juiz de Fora', 'Divinópolis'];
export const VARIANTES_CACA = ['agende sua avaliação', 'agende comigo'];
/** Consultas por dia: 16 × ~22 dias úteis ≈ 350/mês, sobrando cota para as buscas à mão. */
export const CONSULTAS_POR_DIA = 16;
/** Perfis novos por dia, no máximo: a fila não pode encher mais do que dá para conferir. */
export const MAXIMO_POR_DIA = 15;

const SOLO = /agende comigo|fale comigo|agendamento comigo|atendimento individual|me chama|chama no whats|agendamentos? pelo (whats|direct|link)|agende sua avalia/i;
const ALTO = /botox|toxina|preench|harmoniza|bioestim|l[aá]bio|labial|faceta|lentes? de contato|clareamento|implante|ortodont|\bfios\b|ultrass|microfoc|laser|microagulh|rinomodel|\bhof\b|skinbooster|papada|peeling/i;
const BARATO = /sobrancelha|c[ií]lios|unhas|manicure|massagem|depila[cç][aã]o|limpeza de pele|design de sobrancelha|lash|micropigmenta/i;
const ESTRUTURA = /unidades|unidade \d|franquia|rede de cl|\bcursos?\b|mentoria|mentora|e-?book|imers[aã]o|academy|instituto de ensino|p[oó]s-gradua[cç][aã]o em|forma[cç][aã]o de/i;
const FORA_NICHO = /nutri|psic[oó]log|plástic|plastica|cirurgi[aã]o pl|neurolog|cardiolog|ortoped|pediatr|ginecolog|veterin|fisioterap/i;
const SITE_PROPRIO = /\b(?:www\.)?[a-z0-9-]+\.(?:com\.br|com|med\.br|odo\.br|site)\b/gi;
const LINK_DE_BIO = /instagram|wa\.me|whatsapp|linktr|linktree|bit\.ly|beacons|taplink|pink\.med|aja\.bio|tinyurl|linkme|lnk\.bio/i;

/** Como cada cidade aparece em bio e título (nome, sigla, DDD no número). */
export const SINAIS_CIDADE = {
  'Belo Horizonte': /belo horizonte|\bbh\b|\(?31\)?\s?9\d{4}/i,
  'Montes Claros': /montes claros|\bmoc\b|\(?38\)?\s?9\d{4}/i,
  Contagem: /contagem/i,
  'Uberlândia': /uberl[aâ]ndia|\budi\b|\(?34\)?\s?9\d{4}/i,
  'Juiz de Fora': /juiz de fora|\bjf\b|\(?32\)?\s?9\d{4}/i,
  'Divinópolis': /divin[oó]polis|\(?37\)?\s?9\d{4}/i,
};
const OUTRAS_CIDADES = /\b(rio de janeiro|s[aã]o paulo|barra da tijuca|nova igua[cç]u|niter[oó]i|curitiba|goi[aâ]nia|bras[ií]lia|salvador|vit[oó]ria|vila velha|viana)\b/i;
const OUTRA_UF = /[\s/(-](RJ|SP|ES|BA|GO|DF|PR|SC|RS|PE|CE|MT|MS|PA|AM|MA|PB|RN|AL|SE|PI|TO|RO|AC|AP|RR)\b/;
const OUTRO_ESTADO = { test: (s) => OUTRAS_CIDADES.test(s) || OUTRA_UF.test(s) };

/** O perfil é de uma pessoa (dono que responde), não de uma clínica com recepção? */
export function perfilDePessoa(usuario = '', titulo = '') {
  if (/^(dra?|drª|biomedica|biomed|dentista)[._]?/i.test(usuario)) return true;
  return /(^|[\s#])(dra?\.?|drª)\s/i.test(titulo) || /^#?\s*[A-ZÀ-Ú][a-zà-ú]+ [A-ZÀ-Ú][a-zà-ú]+\s*[|/-]\s*[Bb]iom[eé]dica/.test(titulo);
}

/**
 * Avalia um candidato só pelo que o buscador mostrou. Devolve { ok, motivo, pontos }.
 * Função pura: os testes cobrem cada regra.
 */
export function avaliarCandidato({ usuario = '', titulo = '', trecho = '', seguidores = null, rede = false, cidade = null }) {
  const texto = `${titulo} ${trecho}`;
  // A consulta cita a cidade, mas o buscador devolve perfis de todo o Brasil: a cidade tem de aparecer no próprio perfil.
  if (cidade && OUTRO_ESTADO.test(texto)) return { ok: false, motivo: 'perfil de outro estado' };
  if (cidade && SINAIS_CIDADE[cidade] && !SINAIS_CIDADE[cidade].test(texto)) return { ok: false, motivo: 'a cidade não aparece no perfil' };
  if (rede) return { ok: false, motivo: 'rede ou franquia (bio cita outras unidades)' };
  if (ESTRUTURA.test(texto)) return { ok: false, motivo: 'estrutura grande, curso ou mentoria' };
  if (FORA_NICHO.test(texto)) return { ok: false, motivo: 'nicho fraco nas prospecções (nutrição, psicologia, plástica ou outra especialidade)' };
  const cro = texto.match(/\b(CRO|CRBM|CRM)[\s-]?([A-Z]{2})\b/);
  if (cro && cro[2] !== 'MG') return { ok: false, motivo: `registro de outro estado (${cro[1]}-${cro[2]})` };
  if (!perfilDePessoa(usuario, titulo)) return { ok: false, motivo: 'perfil de clínica, não de uma pessoa' };
  if (seguidores != null && seguidores < 1500) return { ok: false, motivo: 'menos de 1.500 seguidores' };
  if (seguidores != null && seguidores > 60000) return { ok: false, motivo: 'mais de 60 mil seguidores (já tem estrutura)' };
  const alto = ALTO.test(texto);
  if (!alto && BARATO.test(texto)) return { ok: false, motivo: 'só serviço de ticket baixo' };
  if (!alto && !SOLO.test(texto)) return { ok: false, motivo: 'sem procedimento de ticket alto nem agendamento direto' };
  const sites = [...texto.matchAll(SITE_PROPRIO)].map((m) => m[0]).filter((s) => !LINK_DE_BIO.test(s));
  if (sites.length) return { ok: false, motivo: `cita site próprio (${sites[0]})` };
  let pontos = 0;
  if (alto) pontos += 10;
  if (SOLO.test(texto)) pontos += 10;
  if (/^(dra?|drª)/i.test(usuario) || /(^|[\s#])(dra?\.?|drª)\s/i.test(titulo)) pontos += 4;
  if (seguidores != null && seguidores >= 4000 && seguidores <= 33000) pontos += 8;
  return { ok: true, motivo: '', pontos };
}

/**
 * Negócio de serviço caro (nicho com `ramo`). Devolve também os endereços citados: quem chama testa cada um,
 * porque site funcionando tira da lista e site quebrado é a melhor prova. Função pura.
 */
export function avaliarNegocio({ usuario = '', titulo = '', trecho = '', seguidores = null, rede = false, cidade = null, ramo }) {
  const texto = `${titulo} ${trecho}`;
  if (cidade && OUTRO_ESTADO.test(texto)) return { ok: false, motivo: 'perfil de outro estado' };
  if (cidade && SINAIS_CIDADE[cidade] && !SINAIS_CIDADE[cidade].test(texto)) return { ok: false, motivo: 'a cidade não aparece no perfil' };
  if (rede) return { ok: false, motivo: 'rede ou franquia (bio cita outras unidades)' };
  if (!ramo.test(texto)) return { ok: false, motivo: 'fora do nicho da busca' };
  if (ESTRUTURA.test(texto)) return { ok: false, motivo: 'estrutura grande, curso ou mentoria' };
  if (seguidores != null && seguidores < 1000) return { ok: false, motivo: 'menos de 1.000 seguidores' };
  if (seguidores != null && seguidores > 30000) return { ok: false, motivo: 'mais de 30 mil seguidores (já tem estrutura)' };
  let pontos = 10;
  if (SOLO.test(texto) || /or[cç]amento/i.test(texto)) pontos += 6;
  if (seguidores != null && seguidores <= 15000) pontos += 6;
  return { ok: true, motivo: '', pontos, links: linksDoTexto(texto, usuario) };
}

/** As consultas da rotação para o dia de número `dia` (0, 1, 2…), sempre na mesma ordem. */
export function consultasDoDia(dia, porDia = CONSULTAS_POR_DIA) {
  const todas = [];
  for (const variante of VARIANTES_CACA) for (const cidade of CIDADES_CACA) for (const n of NICHOS_CACA) todas.push({ ...n, cidade, texto: `instagram ${n.consulta} ${cidade} ${variante}` });
  const inicio = (dia * porDia) % todas.length;
  return Array.from({ length: Math.min(porDia, todas.length) }, (_, i) => todas[(inicio + i) % todas.length]);
}

const hoje = (ms) => new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia em Brasília
const diaUtil = (ms) => { const d = new Date(ms - 3 * 3600 * 1000).getUTCDay(); return d !== 0 && d !== 6; };

/**
 * Executa a caça do dia. Uma vez por dia útil (a não ser com forcar).
 * Devolve { estado, vistos, aproveitados: [...], descartes: {motivo: n}, erro }.
 */
export async function cacarDoDia(ws, { buscar = fetch, abrir = fetch, forcar = false, gravar = true, log = () => {}, porDia = CONSULTAS_POR_DIA, maximo = MAXIMO_POR_DIA } = {}) {
  const agora = ws.relogio();
  const estado = lerEstado(ws);
  if (!forcar && !diaUtil(agora)) return { estado: 'fim-de-semana' };
  if (!forcar && estado.ultimoDia === hoje(agora)) return { estado: 'ja-feita' };
  const chave = ws.privado().tavilyChave;
  if (!chave) return { estado: 'sem-chave', erro: 'falta a chave da Tavily em Configurações' };

  const dia = estado.proximo || 0;
  // Perfis tirados à mão (fora do Git, na pasta de dados): caca-estado.json, campo ignorar.
  const ignorar = new Set((estado.ignorar || []).map((x) => String(x).toLowerCase()));
  const vistos = new Set();
  const descartes = {};
  const candidatos = [];
  let erro = null;
  for (const q of consultasDoDia(dia, porDia)) {
    let res;
    try { res = await buscarTavily(q.texto, chave, buscar, { dominios: ['instagram.com'] }); } catch (e) {
      erro = e.message;
      log(`Tavily: ${e.message}`);
      if (e.tavily) break;
      continue;
    }
    for (const c of perfisDoResultado(res, new Date(agora).toISOString(), 'trecho do resultado da Tavily')) {
      const u = c.instagram.usuario;
      if (!u || vistos.has(u) || /^(p|reel|reels|explore|stories)$/.test(u)) continue;
      vistos.add(u);
      if (ignorar.has(u.toLowerCase())) { descartes['na lista de ignorados'] = (descartes['na lista de ignorados'] || 0) + 1; continue; }
      if (acharExistente(ws, { usuario: u })) { descartes['já está na ferramenta'] = (descartes['já está na ferramenta'] || 0) + 1; continue; }
      const dados = { usuario: u, titulo: c.titulo || '', trecho: c.instagram.trechoBusca || '', seguidores: c.instagram.seguidores ?? null, rede: Boolean(c.instagram.rede), cidade: q.cidade };
      const a = q.ramo ? avaliarNegocio({ ...dados, ramo: q.ramo }) : avaliarCandidato(dados);
      if (!a.ok) { descartes[a.motivo] = (descartes[a.motivo] || 0) + 1; continue; }
      const testes = await Promise.all((a.links || []).slice(0, 3).map((l) => testarLink(l, abrir)));
      if (testes.some((t) => t.estado === 'funciona') || (q.ramo && await siteDoArroba(u, ['.com.br', '.com'], abrir))) { descartes['já tem site funcionando'] = (descartes['já tem site funcionando'] || 0) + 1; continue; }
      const quebrado = testes.find((t) => t.estado === 'quebrado') || null;
      candidatos.push({ c, q, quebrado, pontos: a.pontos + (quebrado ? 20 : 0) });
    }
  }
  candidatos.sort((x, y) => y.pontos - x.pontos);
  const aproveitados = [];
  for (const { c, q, pontos, quebrado } of candidatos.slice(0, maximo)) {
    if (gravar) {
      const lead = criarLeadInstagram(ws, c, { nicho: q.nicho, cidade: q.cidade, pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', regiao: 'MG' });
      ws.leads.atualizar(lead.id, { fonte: `caça diária (Tavily, ${hoje(agora)}): "${q.texto}"`, ...(quebrado ? { notas: `Link quebrado no perfil: ${quebrado.link} (${quebrado.detalhe}). Confira abrindo a bio.` } : {}) });
    }
    aproveitados.push({ usuario: c.instagram.usuario, nicho: q.nicho, cidade: q.cidade, pontos, quebrado: Boolean(quebrado) });
  }
  if (candidatos.length > maximo) descartes[`acima do limite de ${maximo} por dia`] = candidatos.length - maximo;
  const cotaAcabou = Boolean(erro && /cota|chave/.test(erro));
  if (gravar) {
    gravarEstado(ws, { ...estado, ultimoDia: hoje(agora), proximo: cotaAcabou ? dia : dia + 1, ultimo: { vistos: vistos.size, aproveitados: aproveitados.length, erro } });
    ws.registro.anotar({ acao: 'caca-diaria', regra: 'caca-diaria', ator: 'sistema', detalhe: { dia, vistos: vistos.size, aproveitados: aproveitados.length, erro } });
  }
  return { estado: cotaAcabou ? 'cota' : 'feita', dia, vistos: vistos.size, aproveitados, descartes, erro };
}

function lerEstado(ws) {
  try { return JSON.parse(fs.readFileSync(path.join(ws.pasta, 'caca-estado.json'), 'utf8')); } catch { return {}; }
}
function gravarEstado(ws, dados) {
  fs.writeFileSync(path.join(ws.pasta, 'caca-estado.json'), JSON.stringify(dados, null, 2));
}

/** Texto curto para o aviso no Telegram/Windows. */
export function textoCaca(r) {
  if (r.estado === 'cota') return `Caça diária parou: ${r.erro}. ${r.aproveitados.length} perfil(is) novo(s) antes disso.`;
  if (r.estado !== 'feita') return '';
  if (!r.aproveitados.length) return `Caça diária: ${r.vistos} perfis vistos, nenhum passou no filtro hoje.`;
  const lista = r.aproveitados.slice(0, 8).map((a) => `@${a.usuario} (${a.nicho}, ${a.cidade})`).join('\n');
  return `Caça diária: ${r.aproveitados.length} perfil(is) novo(s) em Conferir à mão, de ${r.vistos} vistos.\n${lista}`;
}
