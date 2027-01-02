/**
 * Caça do exterior (aprovada pelo Gabriel em 31/12/2026): um país por dia útil, pela Tavily, sem IA.
 * Segunda e quinta EUA, terça e sexta Portugal, quarta Austrália.
 *
 * O filtro é o que funcionou em 31/12: negócio pequeno, de serviço caro, com publicação recente, e a entrada
 * do cliente quebrada (link que não abre) ou faltando (nenhum site achado). Quem tem site funcionando sai.
 *
 * Nunca abre páginas da Meta e nunca envia nada: o lead entra em "Conferir à mão" e o Gabriel manda pelo direct.
 *
 * Regras de cada país (lidas em 31/12/2026; não é parecer jurídico):
 * - PT: Lei 41/2004, art. 13.º-A: pessoa singular só com consentimento prévio; pessoa coletiva pode receber até
 *   recusar, e quem envia deve consultar a lista da Direção-Geral do Consumidor (art. 13.º-B). Só entra empresa.
 * - AU: Spam Act 2003: a mensagem se identifica, trata do trabalho de quem publicou o contato e oferece parar.
 * - US: a CAN-SPAM (regras/paises.js) trata de e-mail; aqui é direct, à mão.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buscarTavily } from './fontes.js';
import { perfisDoResultado } from './instagram.js';
import { acharExistente } from './buscar.js';
import { linksDoTexto, seguidoresDoTexto, siteDoArroba, siteDoNegocio, telefoneDoTexto, testarLink, ultimaPublicacao } from './entrada.js';

const NICHOS_EN = [
  ['bathroom remodeling', 'reforma de banheiros'], ['custom cabinets', 'móveis sob medida'], ['deck builder', 'decks e varandas'],
  ['landscape design', 'paisagismo'], ['tile installer', 'revestimentos'], ['house painter', 'pintura de casas'], ['hardwood flooring', 'pisos de madeira'],
  ['hair extensions specialist', 'mega hair'], ['bridal hair and makeup', 'noivas'], ['wedding cakes', 'bolos de casamento'], ['event decorator', 'decoração de eventos'],
];
export const MERCADOS = {
  US: {
    nome: 'EUA', idioma: 'en', dominios: ['.com'], nichos: [...NICHOS_EN, ['brazilian hair salon', 'salão brasileiro'], ['brasileiro remodeling construction', 'reformas (brasileiro)']],
    cidades: ['Orlando Florida', 'Tampa Florida', 'Nashville Tennessee', 'Charlotte North Carolina', 'Atlanta Georgia', 'Phoenix Arizona', 'Austin Texas', 'Boston Massachusetts'],
    sinal: /\(?\b\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:FL|TX|GA|NC|SC|AZ|TN|MA|NJ|CT|CA|VA|CO)\b|florida|texas|georgia|carolina|arizona|tennessee|massachusetts|new jersey|california|orlando|tampa|miami|nashville|charlotte|atlanta|phoenix|austin|boston/i,
  },
  PT: {
    nome: 'Portugal', idioma: 'pt-BR', dominios: ['.pt', '.com'], soEmpresa: true,
    nichos: [['remodelações casas', 'remodelações'], ['carpintaria móveis por medida', 'móveis por medida'], ['jardins paisagismo', 'jardins'], ['pavimentos revestimentos', 'pavimentos'], ['extensões cabelo salão', 'extensões de cabelo'], ['maquilhagem noivas', 'noivas'], ['bolos casamento', 'bolos de casamento'], ['decoração eventos', 'decoração de eventos']],
    cidades: ['Lisboa Portugal', 'Porto Portugal', 'Braga Portugal', 'Coimbra Portugal', 'Setúbal Portugal', 'Leiria Portugal', 'Aveiro Portugal', 'Algarve Portugal'],
    sinal: /\+351|\b9[1236]\d[\s.]?\d{3}[\s.]?\d{3}\b|portugal|lisboa|\bporto\b|braga|coimbra|set[uú]bal|leiria|aveiro|algarve|faro|sintra|cascais|guimar[aã]es/i,
  },
  AU: {
    nome: 'Austrália', idioma: 'en', dominios: ['.com.au', '.com'], recusa: true, nichos: [...NICHOS_EN, ['brazilian hair salon', 'salão brasileiro'], ['brazilian beauty', 'beleza (brasileira)']],
    cidades: ['Sydney', 'Gold Coast', 'Brisbane', 'Melbourne', 'Perth', 'Adelaide'],
    sinal: /\+61|\b04\d{2}[\s.]?\d{3}[\s.]?\d{3}\b|australia|sydney|gold coast|brisbane|melbourne|perth|adelaide|\b(?:NSW|QLD|VIC)\b/i,
  },
};
const PAIS_DO_DIA = { 1: 'US', 2: 'PT', 3: 'AU', 4: 'US', 5: 'PT' };
/** Buscas de perfis e de confirmação ("tem site?") por dia. Total de 30, para caber na cota grátis com as 16 do Brasil. */
export const BUSCAS_POR_DIA = 12;
export const CONFIRMACOES_POR_DIA = 18;
const DIAS_RECENTE = 35;
const ESTRUTURA = /\bacademy\b|\bcourses?\b|masterclass|franchis|\blocations\b|nationwide|since 19\d\d|supplier|wholesale|manufactur|distribut|showroom|\bforma[cç][aã]o\b|\bcursos?\b|franquia|franchising/i;
const EMPRESA_PT = /\blda\b|unipessoal|sociedade por quotas|,\s*s\.?a\.?\b/i;

const brasilia = (ms) => new Date(ms - 3 * 3600 * 1000);
export const paisDoDia = (ms) => PAIS_DO_DIA[brasilia(ms).getUTCDay()] || null;
/**
 * Portugal rendeu mal? (decisão do Gabriel, 31/12/2026: manter no plano e, se continuar ruim, trocar pelos EUA.)
 * Depois de 2 dias de caça em Portugal com menos de 3 leads no total, terça e sexta passam a ser dos EUA.
 */
export const portugalRendeMal = (estado = {}) => (estado.portugal?.dias || 0) >= 2 && (estado.portugal?.leads || 0) < 3;
/** Primeira semana (até 10/01/2027) 5 leads por dia; depois, 10. */
export const limiteDoDia = (ms) => (brasilia(ms).toISOString().slice(0, 10) < '2027-01-11' ? 5 : 10);

/** Consultas do dia: a rotação de cada país anda sozinha e só repete depois de passar por todas. */
export function consultasExterior(pais, dia, quantas = BUSCAS_POR_DIA, agora = null) {
  // O mês na consulta puxa perfis com publicação recente (medido em 31/12/2026).
  const mes = agora ? ` ${new Date(agora - 7 * 864e5).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}` : '';
  const { nichos, cidades } = MERCADOS[pais];
  const todas = [];
  // Alterna nicho e cidade, para um dia não ficar preso a um nicho só.
  for (let i = 0; i < cidades.length; i += 1) for (let j = 0; j < nichos.length; j += 1) todas.push({ consulta: nichos[j][0], nicho: nichos[j][1], cidade: cidades[(i + j) % cidades.length] });
  const inicio = (dia * quantas) % todas.length;
  return Array.from({ length: Math.min(quantas, todas.length) }, (_, i) => todas[(inicio + i) % todas.length]).map((q) => ({ ...q, texto: `instagram ${q.consulta}${MERCADOS[pais].soEmpresa ? ' Lda' : ''} ${q.cidade} followers following${mes}` }));
}

/** Primeiro filtro, só com o texto do buscador. Função pura. */
export function avaliarExterior({ texto = '', pais, agora }) {
  const nao = (motivo) => ({ ok: false, motivo });
  if (!MERCADOS[pais].sinal.test(texto)) return nao('o país não aparece no perfil');
  if (ESTRUTURA.test(texto)) return nao('estrutura grande, curso ou fornecedor');
  if (/\bno (?:dms?|direct messages?)\b/i.test(texto)) return nao('avisa que não quer mensagem no direct');
  const post = ultimaPublicacao(texto);
  if (!post) return nao('data da última publicação não apareceu');
  if (agora - post > DIAS_RECENTE * 864e5) return nao(`sem publicação nos últimos ${DIAS_RECENTE} dias`);
  const seguidores = seguidoresDoTexto(texto);
  if (seguidores != null && seguidores < 50) return nao('menos de 50 seguidores');
  if (seguidores != null && seguidores > 15000) return nao('mais de 15 mil seguidores (já tem estrutura)');
  let pontos = 0;
  if (seguidores >= 150 && seguidores <= 8000) pontos += 6;
  if (/free (?:quote|estimate)|\bDM\b|call|text|or[cç]amento|estimate/i.test(texto)) pontos += 5;
  if (/🇧🇷|brazil|brasil/i.test(texto)) pontos += 5;
  return { ok: true, motivo: '', pontos, seguidores, post };
}

/** Mensagem base: um aviso (link quebrado) ou uma pergunta (sem site). [elogio] é preenchido depois de ver o perfil. */
export function mensagemExterior({ pais, quebrado }) {
  const recusa = MERCADOS[pais].recusa || MERCADOS[pais].soEmpresa;
  if (MERCADOS[pais].idioma === 'en') {
    const texto = quebrado
      ? "Hi! I'm Gabriel, a web designer from Brazil. [elogio] I tried to open the website on your profile, but it's not loading. Just wanted to let you know, since people looking for a quote may be clicking and leaving."
      : "Hi! I'm Gabriel, a web designer from Brazil. [elogio] I wanted to see more of your work, but couldn't find a website. When someone wants a quote, how do they usually reach you?";
    const traducao = quebrado
      ? 'Oi! Sou o Gabriel, web designer do Brasil. [elogio] Tentei abrir o site do seu perfil, mas ele não carrega. Só quis avisar, porque quem procura orçamento pode estar clicando e saindo.'
      : 'Oi! Sou o Gabriel, web designer do Brasil. [elogio] Quis ver mais do seu trabalho, mas não achei um site. Quando alguém quer orçamento, como costuma falar com vocês?';
    return { texto: recusa ? `${texto} If you'd rather not hear from me, just say so and I won't write again.` : texto, traducao: recusa ? `${traducao} Se preferir que eu não escreva, é só dizer.` : traducao };
  }
  const texto = quebrado
    ? 'Olá! Aqui é o Gabriel, do Brasil, faço sites para empresas. [elogio] Tentei abrir o site do vosso perfil e ele não abre. Achei melhor avisar, porque pode haver clientes a clicar e a desistir.'
    : 'Olá! Aqui é o Gabriel, do Brasil, faço sites para empresas. [elogio] Quis ver mais trabalhos vossos e não encontrei um site. Quando alguém quer um orçamento, como costuma falar convosco?';
  return { texto: `${texto} Se preferirem não receber mensagens minhas, é só dizer.`, traducao: null };
}

const arquivoEstado = (ws) => path.join(ws.pasta, 'caca-exterior-estado.json');
const lerEstado = (ws) => { try { return JSON.parse(fs.readFileSync(arquivoEstado(ws), 'utf8')); } catch { return {}; } };

/** Roda `fn` em vários itens ao mesmo tempo, sem passar de `n` por vez. */
async function emParalelo(itens, n, fn) {
  const saida = new Array(itens.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => { while (i < itens.length) { const k = i; i += 1; saida[k] = await fn(itens[k], k); } }));
  return saida;
}

/**
 * Executa a caça do dia. Devolve { estado, pais, vistos, aproveitados, descartes, erro }.
 * `gravar: false` só mostra. `abrir` testa os endereços citados (nunca os do Meta).
 */
export async function cacarExterior(ws, { pais = null, buscar = fetch, abrir = fetch, forcar = false, gravar = true, log = () => {} } = {}) {
  const agora = ws.relogio();
  const dataBr = brasilia(agora).toISOString().slice(0, 10);
  const estado = lerEstado(ws);
  const doDia = paisDoDia(agora);
  const trocado = !pais && doDia === 'PT' && portugalRendeMal(estado);
  const alvo = pais || (trocado ? 'US' : doDia);
  if (pais && !MERCADOS[pais]) throw new Error(`país desconhecido: ${pais} (use ${Object.keys(MERCADOS).join(', ')})`);
  if (!alvo) return { estado: 'fim-de-semana' };
  if (!forcar && estado.ultimoDia === dataBr) return { estado: 'ja-feita', pais: alvo };
  const chave = ws.privado().tavilyChave;
  if (!chave) return { estado: 'sem-chave', pais: alvo, erro: 'falta a chave da Tavily em Configurações' };

  const descartes = {};
  const fora = (motivo) => { descartes[motivo] = (descartes[motivo] || 0) + 1; };
  let erro = null;
  const consultar = async (texto, opcoes) => {
    if (erro) return [];
    try { return await buscarTavily(texto, chave, buscar, opcoes); } catch (e) { if (e.tavily) erro = e.message; log(`Tavily: ${e.message}`); return []; }
  };

  const dia = estado.proximo?.[alvo] || 0;
  const consultas = consultasExterior(alvo, dia, BUSCAS_POR_DIA, agora);
  const respostas = await emParalelo(consultas, 5, (q) => consultar(q.texto, { dominios: ['instagram.com'] }));
  // Perfis que o Gabriel já descartou à mão: a mesma lista da caça do Brasil (caca-estado.json, campo ignorar).
  let ignorar = [];
  try { ignorar = JSON.parse(fs.readFileSync(path.join(ws.pasta, 'caca-estado.json'), 'utf8')).ignorar || []; } catch { /* sem lista */ }
  const ignorados = new Set(ignorar.map((u) => String(u).toLowerCase()));
  const vistos = new Set();
  let candidatos = [];
  respostas.forEach((res, i) => {
    for (const c of perfisDoResultado(res || [], new Date(agora).toISOString(), 'trecho do resultado da Tavily')) {
      const usuario = c.instagram.usuario;
      if (vistos.has(usuario)) continue;
      vistos.add(usuario);
      if (ignorados.has(usuario)) { fora('na lista de ignorados'); continue; }
      if (acharExistente(ws, { usuario })) { fora('já está na ferramenta'); continue; }
      const texto = `${c.titulo} ${c.instagram.trechoBusca || ''}`;
      const a = avaliarExterior({ texto, pais: alvo, agora });
      if (!a.ok) { fora(a.motivo); continue; }
      candidatos.push({ ...a, c, q: consultas[i], usuario, texto, nome: c.titulo.replace(/^#\s*/, '').trim() || usuario });
    }
  });

  // O endereço citado no perfil: funcionando, sai; quebrado, é a melhor prova.
  await emParalelo(candidatos, 8, async (k) => {
    k.testes = await Promise.all(linksDoTexto(k.texto, k.usuario).slice(0, 3).map((l) => testarLink(l, abrir)));
    k.quebrado = k.testes.find((t) => t.estado === 'quebrado') || null;
    if (k.quebrado) k.pontos += 20;
    k.siteObvio = await siteDoArroba(k.usuario, MERCADOS[alvo].dominios, abrir);
  });
  candidatos = candidatos.filter((k) => {
    if (k.siteObvio || k.testes.some((t) => t.estado === 'funciona')) { fora('já tem site funcionando'); return false; }
    if (!k.quebrado && k.testes.some((t) => t.estado === 'incerto')) { fora('site citado, sem conseguir confirmar se abre'); return false; }
    return true;
  }).sort((x, y) => y.pontos - x.pontos);

  // Confirmação na web: o negócio tem outro site? Em Portugal, é empresa?
  const finalistas = candidatos.slice(0, CONFIRMACOES_POR_DIA);
  if (candidatos.length > finalistas.length) descartes['acima do limite de confirmações do dia'] = candidatos.length - finalistas.length;
  await emParalelo(finalistas, 5, async (k) => {
    const antes = erro;
    k.telefone = alvo === 'US' ? telefoneDoTexto(k.texto) : '';
    k.web = await consultar(`${k.nome} ${k.usuario.replace(/[._]+/g, ' ')} ${k.q.cidade}${k.telefone ? ` ${k.telefone.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3')}` : ''} website${MERCADOS[alvo].soEmpresa ? ' Lda' : ''}`, {});
    k.confirmado = !antes && !erro;
  });
  const maximo = limiteDoDia(agora);
  const aproveitados = [];
  for (const k of finalistas) {
    if (!k.confirmado) { fora('sem confirmar na web (busca parou)'); continue; }
    const site = siteDoNegocio(k.web, { usuario: k.usuario, nome: k.nome, cidade: k.q.cidade, telefone: k.telefone });
    if (site) { fora('já tem site funcionando'); continue; }
    // O resultado da confirmação costuma trazer o perfil mais completo: seguidores e "book through my website".
    const doPerfil = k.web.filter((r) => `${r.url} ${r.titulo} ${r.trecho}`.toLowerCase().includes(k.usuario)).map((r) => `${r.titulo} ${r.trecho}`).join(' ');
    const daPagina = k.web.find((r) => new RegExp(`instagram\\.com/${k.usuario.replace(/\./g, '\\.')}/?(?:\\?|$)`, 'i').test(r.url));
    k.seguidores ??= daPagina ? seguidoresDoTexto(daPagina.trecho) : null;
    if (k.seguidores == null) { fora('não deu para ler quantos seguidores tem'); continue; }
    if (k.seguidores > 15000) { fora('mais de 15 mil seguidores (já tem estrutura)'); continue; }
    if (/\b(?:my|our) website\b/i.test(`${k.texto} ${doPerfil}`)) { fora('o perfil cita um site próprio'); continue; }
    if (MERCADOS[alvo].soEmpresa) {
      const nome = k.nome.toLowerCase();
      const daEmpresa = [k.texto, ...k.web.map((r) => `${r.titulo} ${r.trecho}`).filter((t) => t.toLowerCase().includes(nome))].join(' ');
      if (!EMPRESA_PT.test(daEmpresa)) { fora('Portugal: não deu para confirmar que é empresa (Lda)'); continue; }
    }
    if (aproveitados.length >= maximo) { fora(`acima do limite de ${maximo} por dia`); continue; }
    aproveitados.push(montar(ws, k, { pais: alvo, dataBr, gravar }));
  }
  const cota = Boolean(erro);
  if (gravar) {
    const pt = estado.portugal || { dias: 0, leads: 0 };
    const portugal = alvo === 'PT' && !cota ? { dias: pt.dias + 1, leads: pt.leads + aproveitados.length } : pt;
    fs.writeFileSync(arquivoEstado(ws), JSON.stringify({ ...estado, portugal, ultimoDia: dataBr, proximo: { ...estado.proximo, [alvo]: cota ? dia : dia + 1 }, ultimo: { pais: alvo, vistos: vistos.size, aproveitados: aproveitados.length, erro } }, null, 2));
    ws.registro.anotar({ acao: 'caca-exterior', regra: 'caca-exterior', ator: 'sistema', detalhe: { pais: alvo, dia, vistos: vistos.size, aproveitados: aproveitados.length, erro } });
  }
  return { estado: cota ? 'cota' : 'feita', pais: alvo, trocado, vistos: vistos.size, aproveitados, descartes, erro };
}

function montar(ws, k, { pais, dataBr, gravar }) {
  const mercado = MERCADOS[pais];
  const prova = k.quebrado ? `Link quebrado no perfil: ${k.quebrado.link} (${k.quebrado.detalhe}).` : 'Nenhum site achado no perfil nem na busca na web.';
  const post = new Date(k.post).toISOString().slice(0, 10);
  const msg = mensagemExterior({ pais, quebrado: Boolean(k.quebrado) });
  const saida = { usuario: k.usuario, nome: k.nome, nicho: k.q.nicho, cidade: k.q.cidade, seguidores: k.seguidores, post, prova, quebrado: Boolean(k.quebrado), id: null };
  if (!gravar) return saida;
  const notas = [
    `Caça do exterior (${mercado.nome}, ${dataBr}). ${prova} Último post visto na busca: ${post}. Cidade da busca: ${k.q.cidade} (conferir na bio).`,
    'Antes de mandar: abra a bio. Se houver site funcionando, descarte. Troque [elogio] por algo que você viu no perfil. Só direct, uma mensagem, sem insistir.',
    ...(mercado.soEmpresa ? ['PORTUGAL: só mande se for empresa (Lda). A lei manda consultar antes a lista de oposição da Direção-Geral do Consumidor.'] : []),
    `Mensagem: ${msg.texto}`,
    ...(msg.traducao ? [`Tradução: ${msg.traducao}`] : []),
  ].join('\n');
  const lead = ws.leads.inserir({
    empresa: k.nome, empresaFonte: 'instagram', empresaConfianca: 'media', empresaConferida: false, cidade: k.q.cidade, regiao: '', cidadeConferida: false,
    pais, idioma: mercado.idioma, nicho: k.q.nicho, site: k.c.url, dominio: `instagram.com/${k.usuario}`, fonte: `caça do exterior (Tavily, ${dataBr})`, emails: [], canal: 'instagram',
    instagram: { ...k.c.instagram, seguidores: k.seguidores, nomePerfil: k.nome }, sinais: { anunciaGoogle: 'nao-conferido' }, estado: 'conferir', notas,
  });
  ws.provas.inserir({ leadId: lead.id, codigo: 'instagram-busca', tipo: 'texto-busca', url: k.c.url, data: k.c.instagram.consultadoEm, rotulo: `${prova} Resultado do buscador para "${k.q.texto}".`, valor: { trechoBusca: k.c.instagram.trechoBusca, testes: k.testes }, conferida: false });
  ws.registro.anotar({ acao: 'lead-criado', ator: 'sistema', alvo: lead.id, detalhe: { origem: 'caca-exterior', pais } });
  return { ...saida, id: lead.id };
}
