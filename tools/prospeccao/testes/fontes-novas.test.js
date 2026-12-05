import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerLinkAnuncio, lerColagemAnuncios, destinoPeloLink, destinoPelaAnalise, linkBibliotecaMeta } from '../busca/anunciantes.js';
import { usuarioInstagram, lerTrechoInstagram, lerNumeroAbreviado, perfisDoResultado, buscarPerfisInstagram } from '../busca/instagram.js';
import { lerDuckDuckGo } from '../busca/fontes.js';
import { analisarSite } from '../analise/analisar.js';
import { executarBusca, conferirInstagram, acharExistente } from '../busca/buscar.js';
import { pontuar } from '../busca/pontuacao.js';
import { escolherNome } from '../busca/nome.js';
import { lerRotacaoTexto, rotacaoParaTexto, fontesDaLinha } from '../rodada/rodada.js';
import { criarRascunhoModelo } from '../escrita/rascunhos.js';
import { criarWsTeste } from './ajuda.js';

const NUM = '5531988887777'; // segredos:permitir
const NUM2 = '5531977776666'; // segredos:permitir
const ddg = (itens) => itens.map(([url, titulo, trecho]) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho || ''}</a></div>`).join('');
/** Análise mínima de um site (sem navegador), com os achados pedidos. */
const analiseFalsa = (url, codigos) => ({ url, data: new Date().toISOString(), capturas: [], recortes: {}, achados: codigos.map((codigo) => ({ codigo, rotulo: codigo })), sinais: {}, medicoes: { celular: { whatsapps: [] } }, veredito: { abordar: false, motivo: 'sem WhatsApp público no site' } });
/** Navegador que falha se for usado: prova que nada foi aberto. */
const navegadorProibido = { newContext: () => { throw new Error('abriu o navegador'); }, close: async () => {} };

test('anúncio colado: link da Biblioteca, destino, página e "ativo desde"; erros com a linha', () => {
  assert.deepEqual(lerLinkAnuncio('https://www.facebook.com/ads/library/?id=1234567890'), { plataforma: 'meta', anuncioId: '1234567890', link: 'https://www.facebook.com/ads/library/?id=1234567890' });
  assert.equal(lerLinkAnuncio('https://www.facebook.com/ads/library/?view_all_page_id=987654').paginaId, '987654');
  assert.equal(lerLinkAnuncio('https://adstransparency.google.com/advertiser/AR123/creative/CR456').anuncioId, 'CR456');
  assert.equal(lerLinkAnuncio('https://exemplo.test/anuncio'), null);
  const { itens, erros } = lerColagemAnuncios([
    `https://www.facebook.com/ads/library/?id=111111 | wa.me/${NUM} | Clínica A | 10/11/2026`,
    'https://www.facebook.com/ads/library/?id=222222 | clinicab.test/promo | Clínica B',
    'https://www.facebook.com/ads/library/?id=333333 | formulário | Clínica C',
    'https://exemplo.test/x | clinicad.test',
    'https://www.facebook.com/ads/library/?id=444444 | clinicae.test | E | 2026-11-10',
  ].join('\n'));
  assert.equal(itens.length, 3);
  assert.equal(itens[0].ativoDesde, '2026-11-10');
  assert.equal(itens[1].destinoUrl, 'https://clinicab.test/promo');
  assert.equal(itens[2].formulario, true);
  assert.match(erros[0], /Linha 4: .*link do anúncio/);
  assert.match(erros[1], /Linha 5: .*dd\/mm\/aaaa/);
  assert.equal(destinoPeloLink(itens[0]), 'whatsapp-direto');
  assert.equal(destinoPeloLink(itens[2]), 'formulario');
  assert.equal(destinoPeloLink({ destinoUrl: 'https://www.instagram.com/clinica/' }), 'instagram');
  assert.equal(destinoPeloLink(itens[1]), null, 'site próprio: a medição decide');
  assert.match(linkBibliotecaMeta({ nicho: 'clínica de estética', cidade: 'Belo Horizonte' }), /ads\/library\/\?active_status=active.*country=BR&q=cl%C3%ADnica%20de%20est%C3%A9tica%20Belo%20Horizonte/);
});

test('destino medido: cada texto diz só o que a medição prova', () => {
  const com = (...cs) => ({ achados: cs.map((codigo) => ({ codigo })) });
  assert.equal(destinoPelaAnalise(com('site-fora-do-ar')), 'pagina-quebrada');
  assert.equal(destinoPelaAnalise(com('link-pedido-quebrado', 'sem-cta')), 'agendamento-quebrado');
  assert.equal(destinoPelaAnalise(com('overflow-horizontal')), 'pagina-ruim-celular');
  assert.equal(destinoPelaAnalise(com('sem-cta')), 'pagina-sem-agendar');
  assert.equal(destinoPelaAnalise(com('cta-abaixo-da-dobra')), 'pagina-boa', 'botão mais abaixo não é "sem botão"');
});

test('Instagram: perfis e números do trecho do buscador (posts e páginas do Instagram ficam de fora)', () => {
  assert.equal(usuarioInstagram('https://www.instagram.com/clinica.bela/'), 'clinica.bela');
  assert.equal(usuarioInstagram('https://www.instagram.com/p/AbC123/'), null);
  assert.equal(usuarioInstagram('https://www.instagram.com/explore/'), null);
  assert.equal(lerNumeroAbreviado('12,5 mil'), 12500);
  assert.equal(lerNumeroAbreviado('3.4K'), 3400);
  assert.equal(lerNumeroAbreviado('1.234'), 1234);
  const t = lerTrechoInstagram('2.345 seguidores, 310 seguindo, 512 publicações - Clínica de estética em BH. Agende pelo link');
  assert.equal(t.seguidores, 2345);
  assert.equal(t.publicacoes, 512);
  assert.match(t.bioTrecho, /^Clínica de estética em BH/);
  // Forma em inglês vista ao vivo em 03/12/2026.
  const en = lerTrechoInstagram('32K Followers, 444 Following, 465 Posts - Clínica Estética | Belo Horizonte (@agape) on Instagram: "Cuidando da sua pele desde 2015"');
  assert.deepEqual([en.seguidores, en.publicacoes, en.bioTrecho], [32000, 465, 'Cuidando da sua pele desde 2015']);
  const html = ddg([['https://www.instagram.com/clinica.bela/', 'Clínica Bela (@clinica.bela) • Instagram photos and videos', '2.345 seguidores, 512 publicações - Estética avançada'], ['https://www.instagram.com/p/xyz/', 'post', '']]);
  const lidos = lerDuckDuckGo(html);
  assert.equal(lidos[0].trecho, '2.345 seguidores, 512 publicações - Estética avançada');
  const perfis = perfisDoResultado(lidos, '2026-12-03T12:00:00.000Z');
  assert.equal(perfis.length, 1);
  assert.equal(perfis[0].titulo, 'Clínica Bela');
  assert.equal(perfis[0].chave, 'instagram.com/clinica.bela');
  assert.equal(perfis[0].instagram.fonteNumeros, 'trecho do resultado do DuckDuckGo');
});

test('sem login e sem visita ao Meta: Instagram, WhatsApp e Facebook nunca são abertos', async () => {
  const urls = [];
  const falso = async (url) => { urls.push(url); return { ok: true, text: async () => ddg([['https://www.instagram.com/clinica.bela/', 'Clínica Bela (@clinica.bela)', '900 seguidores']]) }; };
  await buscarPerfisInstagram({ nicho: 'clínica de estética', cidade: 'Belo Horizonte', pais: 'BR' }, falso);
  assert.ok(urls.length === 1 && urls.every((u) => new URL(u).hostname === 'html.duckduckgo.com'), 'só o buscador é consultado');
  assert.match(decodeURIComponent(urls[0]), /site:instagram\.com clínica de estética Belo Horizonte/);
  for (const u of ['https://www.instagram.com/clinica.bela/', `https://wa.me/${NUM}`, 'https://www.facebook.com/clinicabela']) {
    const a = await analisarSite(u, { navegador: navegadorProibido, canal: 'whatsapp' });
    assert.equal(a.semVisita, true);
    assert.equal(a.capturas.length, 0);
    assert.equal(a.achados[0].codigo, 'sem-site');
  }
  const zap = await analisarSite(`https://wa.me/${NUM}`, { navegador: navegadorProibido, canal: 'whatsapp' });
  assert.equal(zap.veredito.abordar, true, 'sem site + WhatsApp do próprio link qualifica');
});

test('intervalo entre consultas e nova tentativa no bloqueio (Instagram também)', async () => {
  const ws = criarWsTeste();
  const horas = [];
  const urls = [];
  let n = 0;
  const falso = async (url) => {
    horas.push(Date.now());
    urls.push(decodeURIComponent(url));
    n += 1;
    if (n === 1) return { ok: true, text: async () => '<html>desafio</html>' }; // 1ª tentativa do Instagram bloqueada
    return { ok: true, text: async () => (/instagram/.test(decodeURIComponent(url)) ? ddg([['https://www.instagram.com/clinica.bela/', 'Clínica Bela', '']]) : ddg([['https://clinica.test/', 'Clínica']])) };
  };
  const busca = await executarBusca(ws, { nicho: 'dentista', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', canal: 'whatsapp', fontes: ['duckduckgo', 'instagram'] }, { buscar: falso, pausa: 40, navegador: navegadorProibido, analisar: async (url) => analiseFalsa(url, []) });
  assert.equal(horas.length, 4); // Instagram primeiro (bloqueado, depois ok) + 2 consultas de sites
  assert.ok(/instagram/.test(urls[0]) && /instagram/.test(urls[1]) && !/instagram/.test(urls[2]), 'Instagram roda antes dos sites');
  for (let i = 1; i < horas.length; i += 1) assert.ok(horas[i] - horas[i - 1] >= 35, `pausa entre consultas (${horas[i] - horas[i - 1]} ms)`);
  assert.equal(busca.fontesInfo.instagram.tentativa, 2);
  const perfil = ws.leads.todos().find((l) => l.dominio === 'instagram.com/clinica.bela');
  assert.equal(perfil.estado, 'conferir');
});

test('anúncio colado com wa.me: lead sem site, número do anúncio, prova e texto "no anúncio de vocês"', async () => {
  const ws = criarWsTeste();
  const busca = await executarBusca(ws, {
    nicho: 'clínica de estética', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [],
    anuncios: `https://www.facebook.com/ads/library/?id=555555 | wa.me/${NUM} | Clínica Zap | 01/11/2026`,
  }, { navegador: navegadorProibido, pausa: 0 });
  const lead = ws.leads.obter(busca.leadIds[0]);
  assert.equal(lead.estado, 'analisado');
  assert.equal(lead.anuncio.destino, 'whatsapp-direto');
  assert.equal(lead.anuncio.anuncioId, '555555');
  assert.equal(lead.motivos[0].nivel, 'muito-alto');
  assert.match(lead.motivos[0].motivo, /anuncia .* WhatsApp/);
  const prova = ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'anuncio-ativo')[0];
  assert.match(prova.rotulo, /anúncio 555555, ativo desde 01\/11\/2026/);
  const zap = ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'whatsapp-publico')[0];
  assert.equal(zap.valor.fonteNumero, 'anuncio');
  const r = criarRascunhoModelo(ws, lead.id);
  const texto = r.frases.map((f) => f.texto).join(' ');
  assert.match(texto, /Peguei seu número no anúncio de vocês \(Biblioteca de Anúncios do Meta\)\./);
  assert.match(texto, /anúncio leva direto para o WhatsApp/);
});

test('sem duplicar: anúncio, Instagram e site do mesmo negócio viram um lead só', async () => {
  const ws = criarWsTeste();
  const site = ws.leads.inserir({ empresa: 'Clínica Bela', dominio: 'clinicabela.test', site: 'https://clinicabela.test/', estado: 'descartado', descarte: { motivo: 'sem dor forte: só detalhes (cta-so-no-menu)' }, nicho: 'clínica de estética', cidade: 'Belo Horizonte', canal: 'whatsapp', whatsapp: { numero: NUM }, sinais: {} });
  assert.equal(acharExistente(ws, { url: `https://wa.me/${NUM}` }).id, site.id, 'mesmo WhatsApp');
  const falso = async () => ({ ok: true, text: async () => ddg([['https://www.instagram.com/clinica.bela/', 'Clínica Bela (@clinica.bela)', '5.100 seguidores']]) });
  const medidas = [];
  const busca = await executarBusca(ws, {
    nicho: 'clínica de estética', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', canal: 'whatsapp', fontes: ['instagram'],
    anuncios: [`https://www.facebook.com/ads/library/?id=777777 | https://clinicabela.test/promo | Clínica Bela`, `https://www.facebook.com/ads/library/?id=888888 | wa.me/${NUM} | Clínica Bela`].join('\n'),
  }, { buscar: falso, navegador: navegadorProibido, pausa: 0, analisar: async (url) => { medidas.push(url); return analiseFalsa(url, ['sem-cta']); } });
  assert.deepEqual(medidas, ['https://clinicabela.test/promo'], 'só a página de destino do anúncio é medida');
  assert.equal(busca.fontesInfo.anuncios.anexados, 1, 'dois anúncios do mesmo lead: fica o de destino mais fraco (o primeiro)');
  assert.ok(busca.descartados.some((d) => /mantido o de destino mais fraco/.test(d.motivo)));
  const leads = ws.leads.todos();
  assert.equal(leads.filter((l) => l.dominio === 'instagram.com/clinica.bela').length, 1);
  const ig = leads.find((l) => l.dominio === 'instagram.com/clinica.bela');
  const depois = ws.leads.obter(site.id);
  assert.equal(depois.anuncio.anuncioId, '777777');
  assert.equal(depois.anuncio.destino, 'pagina-sem-agendar');
  assert.equal(depois.estado, 'analisado', 'descartado só por "sem dor forte" volta com o anúncio de destino fraco');
  assert.ok(busca.descartados.some((d) => /anúncio unido ao lead Clínica Bela/.test(d.motivo)));
  // Conferência do Instagram: o link da bio é o site que já existe → une ao lead, não mede de novo.
  const r = await conferirInstagram(ws, ig.id, { linkBio: 'https://www.clinicabela.test/', bioTexto: 'Estética avançada em BH', seguidores: '5100' }, { analisar: async () => { throw new Error('não deveria medir'); } });
  assert.equal(r.unidoA, site.id);
  assert.equal(ws.leads.obter(ig.id).estado, 'descartado');
  assert.equal(ws.leads.obter(site.id).instagram.usuario, 'clinica.bela');
});

test('conferência do Instagram sem site: prova conferida, WhatsApp da bio e "sem site próprio" qualifica', async () => {
  const ws = criarWsTeste();
  const falso = async () => ({ ok: true, text: async () => ddg([['https://www.instagram.com/estetica.sol/', 'Estética Sol (@estetica.sol)', '1.800 seguidores, 300 publicações - Estética em Montes Claros']]) });
  const busca = await executarBusca(ws, { nicho: 'clínica de estética', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] }, { buscar: falso, pausa: 0 });
  assert.equal(busca.diagnostico.motivo, 'conferir');
  const id = busca.leadIds[0];
  await assert.rejects(conferirInstagram(ws, id, { linkBio: '' }), /texto da bio/);
  await conferirInstagram(ws, id, { linkBio: `wa.me/${NUM2}`, bioTexto: 'Estética em Montes Claros. Agende pelo WhatsApp', ultimaPublicacao: '2026-01-10', bioTemAgendar: 'sim' }, { analisar: async () => { throw new Error('não deveria abrir'); } });
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'analisado');
  assert.equal(lead.whatsapp.numero, NUM2);
  assert.equal(lead.instagram.parado, true);
  const perfil = ws.provas.filtrar((p) => p.leadId === id && p.codigo === 'instagram-perfil')[0];
  assert.equal(perfil.conferida, true);
  assert.match(perfil.rotulo, /bio "Estética em Montes Claros/);
  assert.ok(lead.motivos.some((m) => /1\.800 seguidores no Instagram \(trecho do resultado do DuckDuckGo\)/.test(m.motivo)));
  const texto = criarRascunhoModelo(ws, id).frases.map((f) => f.texto).join(' ');
  assert.match(texto, /Peguei seu número no perfil do Instagram \(link do WhatsApp na bio\)\./);
});

test('link curto do WhatsApp Business na bio (…/message/…): pede o número em vez de descartar; com o número, o lead volta a valer', async () => {
  const ws = criarWsTeste();
  const falso = async () => ({ ok: true, text: async () => ddg([['https://www.instagram.com/dra.lua/', 'Dra Lua | Harmonização em BH (@dra.lua)', '9.900 seguidores - Harmonização facial em Belo Horizonte']]) });
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: ['instagram'] }, { buscar: falso, pausa: 0 });
  const id = busca.leadIds[0];
  const nunca = { analisar: async () => { throw new Error('não deveria abrir'); } };
  const dados = { linkBio: 'https://api.whatsapp.com/message/ABCDEF123?autoload=1&app_absent=0&utm_source=ig', bioTexto: 'Especialista em Harmonização Facial. Agende sua consulta', bioTemAgendar: 'sim' };
  await assert.rejects(conferirInstagram(ws, id, dados, nunca), /link curto do WhatsApp Business/);
  assert.equal(ws.leads.obter(id).estado, 'conferir', 'não descarta: espera o número');
  await assert.rejects(conferirInstagram(ws, id, { ...dados, whatsappNumero: '3199' }, nunca), /inválido/);
  ws.leads.atualizar(id, { estado: 'descartado', descarte: { motivo: 'sem WhatsApp público na página' } }); // como ficou antes da correção
  await conferirInstagram(ws, id, { ...dados, whatsappNumero: NUM2 }, nunca);
  const lead = ws.leads.obter(id);
  assert.equal(lead.estado, 'analisado');
  assert.equal(lead.whatsapp.numero, NUM2);
});

test('nota: anúncio com destino fraco vem antes de tudo; Instagram é só sinal', () => {
  const r = pontuar({ achados: [{ codigo: 'sem-site', rotulo: 'Sem site' }], sinais: { instagram: { seguidores: 20000, fonteNumeros: 'conferido à mão no perfil' } }, nicho: 'clínica de estética', anuncio: { plataforma: 'meta', destino: 'instagram' } });
  assert.equal(r.motivos[0].nivel, 'muito-alto');
  assert.match(r.motivos[0].motivo, /^anuncia/);
  assert.equal(r.motivos[1].motivo, 'Sem site');
  assert.equal(r.motivos.find((m) => /seguidores/.test(m.motivo)).nivel, 'sinal');
  const soInstagram = pontuar({ achados: [], sinais: { instagram: { seguidores: 50000, parado: true, ultimaPublicacao: '2025-01-01', bioTemAgendar: 'nao' } }, nicho: 'clínica de estética' });
  assert.equal(soInstagram.qualifica, false, 'perfil grande sem dor forte não qualifica');
  assert.equal(pontuar({ achados: [], anuncio: { plataforma: 'meta', destino: 'formulario' } }).qualifica, false);
});

test('rotação: fontes por linha; Maps e anúncios recusados com o motivo', () => {
  const [linha] = lerRotacaoTexto('clínica de estética | Belo Horizonte | MG | BR | pt-BR | whatsapp | busca+instagram');
  assert.deepEqual(linha.fontes, ['duckduckgo', 'instagram']);
  assert.equal(rotacaoParaTexto([linha]), 'clínica de estética | Belo Horizonte | MG | BR | pt-BR | whatsapp | busca+instagram');
  assert.equal(lerRotacaoTexto('dentista | Montes Claros | MG | BR | pt-BR | whatsapp')[0].fontes, undefined);
  assert.throws(() => lerRotacaoTexto('dentista | BH | MG | BR | pt-BR | whatsapp | maps'), /aprovação do Gabriel/);
  assert.throws(() => lerRotacaoTexto('dentista | BH | MG | BR | pt-BR | whatsapp | anuncios'), /colando os links/);
});

test('nome do perfil do Instagram: a pessoa (começo), não a especialidade (fim)', () => {
  const ctx = { cidade: 'Belo Horizonte', regiao: 'MG' };
  assert.equal(escolherNome({ nomePerfil: 'Patrícia B. - Harmonização, Botox Facial', titulo: 'Patrícia B. - Harmonização, Botox Facial', ...ctx }).nome, 'Patrícia B.');
  assert.equal(escolherNome({ nomePerfil: 'Clínica Bela', ...ctx }).nome, 'Clínica Bela');
  // Título de site continua: nome no fim.
  assert.equal(escolherNome({ titulo: 'Harmonização facial em BH | Clínica Bela', ...ctx }).nome, 'Clínica Bela');
});

test('prioridade sem site: Brasil busca Instagram por padrão; quem só tem WhatsApp entra antes dos sites', async () => {
  assert.deepEqual(fontesDaLinha({ pais: 'BR' }), ['instagram', 'duckduckgo']);
  assert.deepEqual(fontesDaLinha({ pais: 'US' }), ['duckduckgo', 'expertise']);
  assert.deepEqual(fontesDaLinha({ pais: 'BR', fontes: ['duckduckgo'] }), ['duckduckgo']);
  const ws = criarWsTeste();
  // Busca colada com dois sites e um wa.me (como o perfil de diretório sem site próprio).
  const falso = async () => ({ ok: true, text: async () => '' });
  const medidas = [];
  const busca = await executarBusca(ws, { nicho: 'dentista', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], urls: `https://clinica-a.test/\nhttps://clinica-b.test/\nhttps://wa.me/${NUM}`, maximo: 1 }, { buscar: falso, pausa: 0, navegador: navegadorProibido, analisar: async (url) => { medidas.push(url); return analiseFalsa(url, []); } });
  assert.deepEqual(medidas, [`https://wa.me/${NUM}`], 'a vaga única foi para quem não tem site');
  assert.ok(busca.descartados.filter((d) => d.motivo === 'acima do máximo desta busca').length >= 2);
});
