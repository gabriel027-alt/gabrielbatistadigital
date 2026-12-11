import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPaginaBiblioteca, lerColagemAnuncios, lerDataBiblioteca } from '../busca/anunciantes.js';

const ZAP = ['wa.me/55', '38', '9111', '12222'].join('');

// Texto como sai do Ctrl+A, Ctrl+C numa busca da Biblioteca (formato aproximado; o leitor é tolerante).
const PAGINA = `Biblioteca de Anúncios
~120 resultados
Ativo
Identificação da biblioteca: 1111111111111111
Veiculação iniciada em 10 de nov de 2026
Plataformas
Ver detalhes do anúncio
Clínica Bela Pele
Patrocinado
Harmonização facial com quem entende. Agende sua avaliação.
CLINICABELAPELE.COM.BR
Avaliação gratuita
Saiba mais
Ativo
Identificação da biblioteca: 2222222222222222
Veiculação iniciada em 2 de out de 2026
Ver detalhes do anúncio
Clínica Bela Pele
Patrocinado
Botox e preenchimento em Montes Claros
CLINICABELAPELE.COM.BR
Saiba mais
Ativo
Identificação da biblioteca: 3333333333333333
Veiculação iniciada em 5 de dez de 2026
Esse anúncio tem várias versões
Ver detalhes do anúncio
Dra. Lua Estética
Patrocinado
Chame no WhatsApp e agende
Enviar mensagem pelo WhatsApp
Ativo
Library ID: 4444444444444444
Started running on Nov 20, 2026
See ad details
Studio Sorriso
Sponsored
Lentes de contato dental
${ZAP}
Send WhatsApp message`;

test('data da Biblioteca: português abreviado, por extenso, inglês e dd/mm/aaaa', () => {
  assert.equal(lerDataBiblioteca('10 de nov de 2026'), '2026-11-10');
  assert.equal(lerDataBiblioteca('3 de março de 2026'), '2026-03-03');
  assert.equal(lerDataBiblioteca('Nov 20, 2026'), '2026-11-20');
  assert.equal(lerDataBiblioteca('07/12/2026'), '2026-12-07');
  assert.equal(lerDataBiblioteca('ontem'), null);
});

test('página da Biblioteca colada: uma linha por página (o anúncio mais antigo), destino, data e "?" no que falta', () => {
  const r = lerPaginaBiblioteca(PAGINA);
  assert.equal(r.anuncios, 4);
  assert.equal(r.paginas, 3);
  assert.deepEqual(r.linhas, [
    'https://www.facebook.com/ads/library/?id=2222222222222222 | clinicabelapele.com.br | Clínica Bela Pele | 02/10/2026',
    `https://www.facebook.com/ads/library/?id=4444444444444444 | ${ZAP} | Studio Sorriso | 20/11/2026`,
  ]);
  assert.equal(r.pendentes.length, 1);
  assert.equal(r.pendentes[0].pagina, 'Dra. Lua Estética');
  assert.match(r.pendentes[0].falta, /WhatsApp, mas o número não aparece/);
  assert.equal(r.pendentes[0].linha, 'https://www.facebook.com/ads/library/?id=3333333333333333 | ? | Dra. Lua Estética | 05/12/2026');
});

test('as linhas montadas entram na colagem de sempre; "?" vira erro com o nome da página', () => {
  const r = lerPaginaBiblioteca(PAGINA);
  const { itens, erros } = lerColagemAnuncios([...r.linhas, ...r.pendentes.map((p) => p.linha)].join('\n'));
  assert.equal(itens.length, 2);
  assert.equal(itens[0].anuncioId, '2222222222222222');
  assert.equal(itens[0].ativoDesde, '2026-10-02');
  assert.equal(erros.length, 1);
  assert.match(erros[0], /Linha 3 \(Dra\. Lua Estética\): falta o destino/);
});

test('anúncio que leva ao Instagram: cada página vira o seu perfil para conferir, com o anúncio anexado', async () => {
  const { executarBusca } = await import('../busca/buscar.js');
  const { criarWsTeste } = await import('./ajuda.js');
  const ws = criarWsTeste();
  const html = (url, titulo, trecho) => `<div class="result"><a rel="nofollow" class="result__a" href="${url}">${titulo}</a><a class="result__snippet" href="${url}">${trecho}</a></div>`;
  const consultas = [];
  const buscar = async (url) => {
    const q = decodeURIComponent(String(url)).replace(/\+/g, ' ');
    consultas.push(q);
    const corpo = /Najla/.test(q) ? html('https://www.instagram.com/dranajla/', 'Dra. Najla (@dranajla)', '25 mil seguidores')
      : /Harmoniza Lu/.test(q) ? html('https://www.instagram.com/harmonizalu/', 'Harmoniza Lu (@harmonizalu)', '800 seguidores')
        : /Sol Nascente/.test(q) ? html('https://www.instagram.com/outra.pessoa/', 'Outra Pessoa (@outra.pessoa)', '9 mil seguidores')
          : /Sumida/.test(q) ? html('https://www.exemplo.com.br/', 'Outro site', 'nada a ver')
            : /Bloqueio/.test(q) ? '<html><body></body></html>'
              : '<div class="no-results"></div>';
    return { ok: true, text: async () => corpo };
  };
  const pagina = [
    'Identificação da biblioteca: 5555555555555555', 'Veiculação iniciada em 13 de dez de 2025', 'Ver detalhes do anúncio', 'Dra. Najla', 'Patrocinado', 'O que você acha?', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 6666666666666666', 'Veiculação iniciada em 19 de abr de 2025', 'Ver detalhes do anúncio', 'Harmoniza Lu', 'Patrocinado', 'Resultado', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 7777777777777777', 'Veiculação iniciada em 1 de mai de 2025', 'Ver detalhes do anúncio', 'Página Sumida', 'Patrocinado', 'Texto', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 8888888888888888', 'Veiculação iniciada em 2 de mai de 2025', 'Ver detalhes do anúncio', 'J.A', 'Patrocinado', 'Texto', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 9999999999999999', 'Veiculação iniciada em 3 de mai de 2025', 'Ver detalhes do anúncio', 'Clínica Sol Nascente', 'Patrocinado', 'Texto', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 1212121212121212', 'Veiculação iniciada em 4 de mai de 2025', 'Ver detalhes do anúncio', 'Odonto Sem Número', 'Patrocinado', 'Texto', 'API.WHATSAPP.COM', 'Enviar mensagem pelo WhatsApp',
    'Identificação da biblioteca: 1313131313131313', 'Veiculação iniciada em 5 de mai de 2025', 'Ver detalhes do anúncio', 'Clínica Ampla', 'Patrocinado', 'Texto', 'CLINICAAMPLA.COM.BR',
    'Identificação da biblioteca: 1414141414141414', 'Veiculação iniciada em 6 de mai de 2025', 'Ver detalhes do anúncio', 'Bloqueio Primeiro', 'Patrocinado', 'Texto', 'INSTAGRAM.COM',
    'Identificação da biblioteca: 1515151515151515', 'Veiculação iniciada em 7 de mai de 2025', 'Ver detalhes do anúncio', 'Bloqueio Segundo', 'Patrocinado', 'Texto', 'INSTAGRAM.COM',
  ].join('\n');
  const r = lerPaginaBiblioteca(pagina);
  assert.equal(r.linhas.length, 8);
  assert.match(r.linhas[0], /\| instagram \| Dra\. Najla \| 13\/12\/2025$/);
  assert.deepEqual(r.pendentes.map((p) => p.pagina), ['Odonto Sem Número'], 'WhatsApp sem número fica com "?"');
  assert.match(lerColagemAnuncios('https://www.facebook.com/ads/library/?id=1212121212121212 | api.whatsapp.com | Odonto').erros[0], /WhatsApp sem o número/);
  const nav = { novaPagina: () => { throw new Error('não deveria abrir navegador'); } };
  // Site do anúncio numa busca ampla: o lead sem cidade passa pela análise (antes: erro em toLowerCase de null).
  const analisar = async (url) => ({ url, data: new Date().toISOString(), capturas: [], recortes: {}, achados: [{ codigo: 'sem-cta', rotulo: 'sem botão' }], sinais: {}, medicoes: { celular: { titulo: 'Clínica Ampla | Harmonização', whatsapps: [], nomes: {} } }, veredito: { abordar: true, motivo: 'ok' } });
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Brasil', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], anuncios: r.linhas.join('\n') }, { buscar, pausa: 0, navegador: nav, analisar });
  assert.ok(consultas.some((q) => q.includes('site:instagram.com "Dra. Najla"')));
  assert.ok(!consultas.some((q) => q.includes('"J.A"')), 'nome genérico não vai ao buscador');
  assert.ok(busca.descartados.some((d) => /"J\.A"\) é genérico demais/.test(d.motivo)));
  assert.ok(busca.descartados.some((d) => /não achei o perfil de "Clínica Sol Nascente"/.test(d.motivo)), 'perfil de outra pessoa não vale');
  assert.ok(busca.descartados.some((d) => d.titulo === 'Bloqueio Primeiro' && /bloqueou as consultas/.test(d.motivo)));
  assert.ok(!consultas.some((q) => q.includes('Bloqueio Segundo')), 'bloqueado: não insiste nos outros');
  assert.ok(busca.descartados.some((d) => d.titulo === 'Bloqueio Segundo' && /bloqueou as consultas/.test(d.motivo)));
  const site = busca.leadIds.map((id) => ws.leads.obter(id)).find((l) => !l.instagram);
  assert.equal(site.dominio, 'clinicaampla.com.br');
  assert.equal(site.cidade, null);
  assert.notEqual(site.estado, 'analisando');
  const leads = busca.leadIds.map((id) => ws.leads.obter(id)).filter((l) => l.instagram);
  assert.deepEqual(leads.map((l) => l.instagram.usuario).sort(), ['dranajla', 'harmonizalu']);
  for (const l of leads) {
    assert.equal(l.estado, 'conferir', 'quem anuncia vai para a conferência, mesmo com menos de 1.000 seguidores');
    assert.equal(l.anuncio.destino, 'instagram');
    assert.ok(l.motivos.some((m) => m.nivel === 'muito-alto'), 'anúncio para o Instagram é dor muito alta');
  }
  assert.ok(busca.descartados.some((d) => /não achei o perfil de "Página Sumida"/.test(d.motivo)));

  // Busca ampla ("Brasil"): a cidade fica a conferir; sem ela não há conferência nem mensagem.
  const { conferirInstagram } = await import('../busca/buscar.js');
  const { criarRascunhoModelo, anotarCidade } = await import('../escrita/rascunhos.js');
  const najla = leads.find((l) => l.instagram.usuario === 'dranajla');
  assert.equal(najla.cidade, null);
  assert.throws(() => criarRascunhoModelo(ws, najla.id), /Falta a cidade/);
  const semMedir = { analisar: async () => { throw new Error('não deveria medir'); } };
  const dados = { linkBio: `https://${ZAP}`, bioTexto: 'Harmonização facial. Agende comigo', seguidores: '25000' };
  await assert.rejects(conferirInstagram(ws, najla.id, dados, semMedir), /busca ampla e está sem cidade/);
  await conferirInstagram(ws, najla.id, { ...dados, cidade: 'Goiânia - GO' }, semMedir);
  assert.deepEqual([ws.leads.obter(najla.id).cidade, ws.leads.obter(najla.id).regiao], ['Goiânia', 'GO']);
  assert.deepEqual(anotarCidade(ws, najla.id, 'Juiz de Fora, mg'), { cidade: 'Juiz de Fora', regiao: 'MG' });
  assert.throws(() => anotarCidade(ws, najla.id, 'Brasil'), /Escreva a cidade/);
});

test('texto sem anúncios: nada lido', () => {
  assert.equal(lerPaginaBiblioteca('Instagram\n12 mil seguidores').anuncios, 0);
});

test('@ no destino ou página com nome de @: vira o perfil direto, sem buscador', () => {
  const { itens, erros } = lerColagemAnuncios([
    'https://www.facebook.com/ads/library/?id=1616161616161616 | @Dra.Najla | Dra. Najla | 13/12/2025',
    'https://www.facebook.com/ads/library/?id=1717171717171717 | instagram | luagomes_ | 06/05/2025',
    'https://www.facebook.com/ads/library/?id=1818181818181818 | instagram | Rede Exemplo Centro | 03/06/2024',
  ].join('\n'));
  assert.deepEqual(erros, []);
  assert.equal(itens[0].destinoUrl, 'https://www.instagram.com/dra.najla/');
  assert.equal(itens[1].destinoUrl, 'https://www.instagram.com/luagomes_/');
  assert.equal(itens[1].instagramSemPerfil, undefined);
  assert.equal(itens[2].instagramSemPerfil, true);
});
test('com a chave da Tavily: o perfil vem da API (sem pausa nem bloqueio); chave recusada volta ao DuckDuckGo', async () => {
  const { executarBusca } = await import('../busca/buscar.js');
  const { criarWsTeste } = await import('./ajuda.js');
  const linhas = [
    'https://www.facebook.com/ads/library/?id=1616161616161616 | instagram | Dra. Najla Exemplo | 13/12/2025',
    'https://www.facebook.com/ads/library/?id=1919191919191919 | instagram | Dra. Outra Pessoa | 06/08/2025',
  ].join('\n');
  const pedidos = [];
  const fazer = (status) => async (url, opcoes = {}) => {
    pedidos.push({ url: String(url), corpo: opcoes.body ? JSON.parse(opcoes.body) : null, auth: opcoes.headers?.authorization });
    if (String(url).includes('api.tavily.com')) {
      if (status !== 200) return { ok: false, status, json: async () => ({}) };
      const q = JSON.parse(opcoes.body).query;
      const results = /Najla/.test(q) ? [{ url: 'https://www.instagram.com/dranajlaexemplo/', title: 'Dra. Najla Exemplo (@dranajlaexemplo)', content: '12 mil seguidores' }] : [];
      return { ok: true, status: 200, json: async () => ({ results }) };
    }
    return { ok: true, text: async () => '<div class="no-results"></div>' };
  };
  const ws = criarWsTeste();
  ws.salvarPrivado({ tavilyChave: 'tvly-teste-1234567890' });
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Brasil', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], anuncios: linhas }, { buscar: fazer(200), pausa: 60000 });
  const tav = pedidos.filter((p) => p.url.includes('api.tavily.com'));
  assert.equal(tav.length, 2);
  assert.equal(tav[0].auth, 'Bearer tvly-teste-1234567890');
  assert.deepEqual(tav[0].corpo.include_domains, ['instagram.com']);
  assert.ok(!pedidos.some((p) => p.url.includes('duckduckgo')));
  assert.equal(busca.fontesInfo.anuncios.perfisAchados, 1);
  const lead = busca.leadIds.map((id) => ws.leads.obter(id)).find((l) => l.instagram?.usuario === 'dranajlaexemplo');
  assert.ok(lead && /na Tavily/.test(lead.fonte));
  assert.ok(busca.descartados.some((d) => /não achei o perfil de "Dra\. Outra Pessoa"/.test(d.motivo)));

  pedidos.length = 0;
  const ws2 = criarWsTeste();
  ws2.salvarPrivado({ tavilyChave: 'tvly-teste-1234567890' });
  const b2 = await executarBusca(ws2, { nicho: 'harmonização facial', cidade: 'Brasil', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], anuncios: linhas }, { buscar: fazer(401), pausa: 0 });
  assert.equal(pedidos.filter((p) => p.url.includes('api.tavily.com')).length, 1, 'chave recusada: tenta a Tavily uma vez só');
  assert.ok(pedidos.some((p) => p.url.includes('duckduckgo')));
  assert.ok(b2.erros.some((e) => /Tavily: a chave da Tavily não foi aceita/.test(e)));
});
test('perfil pelo nome: com nome e sobrenome, os dois precisam bater (um sobrenome igual não basta)', async () => {
  const { buscarPerfilPorNome } = await import('../busca/instagram.js');
  const tavily = (results) => async () => ({ ok: true, status: 200, json: async () => ({ results }) });
  const outra = { url: 'https://www.instagram.com/dragabrielaexemplo/', title: 'Gabriela Exemplo | Harmonização Facial', content: '' };
  const certa = { url: 'https://www.instagram.com/drlaisexemplo/', title: 'Laís Exemplo (@drlaisexemplo)', content: '' };
  assert.equal(await buscarPerfilPorNome('Dra Laís Exemplo - Harmonização Facial', tavily([outra]), { tavily: 'tvly-x' }), null);
  assert.equal((await buscarPerfilPorNome('Dra Laís Exemplo - Harmonização Facial', tavily([outra, certa]), { tavily: 'tvly-x' })).instagram.usuario, 'drlaisexemplo');
  // Só os sobrenomes batendo (o primeiro nome não): outra pessoa.
  const sobrenomes = { url: 'https://www.instagram.com/zuqui.ulous/', title: 'Fulvio Varella', content: '' };
  assert.equal(await buscarPerfilPorNome('Dra Thalita Zuqui Varella', tavily([sobrenomes]), { tavily: 'tvly-x' }), null);
});
test('Tavily: rede que cita as outras unidades é descartada; perfil pessoal que aponta o @dra vira o profissional', async () => {
  const { executarBusca } = await import('../busca/buscar.js');
  const { criarWsTeste } = await import('./ajuda.js');
  const resultados = {
    'Rede Exemplo Centro': [{ url: 'https://www.instagram.com/redeexemplocentro/', title: 'REDE EXEMPLO - CENTRO (@redeexemplocentro)', content: 'Estética! @redeexemplonorte @redeexemplosul @redeexemplooeste' }],
    'Dra. Lia Exemplar': [{ url: 'https://www.instagram.com/liaexemplar/', title: 'Lia Exemplar', content: '2,205 followers. Dentista | Harmonização Orofacial @dra.liaexemplar. Follow.' }],
  };
  const buscar = async (url, opcoes = {}) => {
    const q = JSON.parse(opcoes.body).query;
    const chave = Object.keys(resultados).find((k) => q.startsWith(k));
    return { ok: true, status: 200, json: async () => ({ results: resultados[chave] || [] }) };
  };
  const ws = criarWsTeste();
  ws.salvarPrivado({ tavilyChave: 'tvly-teste-1234567890' });
  const anuncios = [
    'https://www.facebook.com/ads/library/?id=2121212121212121 | instagram | Rede Exemplo Centro | 03/06/2024',
    'https://www.facebook.com/ads/library/?id=2323232323232323 | instagram | Dra. Lia Exemplar | 13/12/2025',
  ].join('\n');
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Brasil', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], anuncios }, { buscar, pausa: 0 });
  assert.ok(busca.descartados.some((d) => /rede ou franquia: a bio cita outras unidades \(@redeexemplonorte/.test(d.motivo)));
  const leads = busca.leadIds.map((id) => ws.leads.obter(id));
  assert.equal(leads.length, 1);
  assert.equal(leads[0].instagram.usuario, 'dra.liaexemplar');
  assert.equal(leads[0].instagram.perfilPessoal, 'liaexemplar');
  assert.equal(leads[0].instagram.fonteNumeros, 'trecho do resultado da Tavily');
});
test('Tavily: unidade da mesma marca de uma rede já vista sai também; palavras do nicho não bastam para achar o perfil', async () => {
  const { executarBusca } = await import('../busca/buscar.js');
  const { criarWsTeste } = await import('./ajuda.js');
  const resultados = {
    'Rede Exemplo Centro': [{ url: 'https://www.instagram.com/redeexemplocentro/', title: 'REDE EXEMPLO - CENTRO (@redeexemplocentro)', content: 'Estética! @redeexemplonorte @redeexemplosul' }],
    'Rede Exemplo Oficial': [{ url: 'https://www.instagram.com/redeexemplooficial/', title: 'Rede Exemplo - Oficial (@redeexemplooficial)', content: 'Procedimentos acessíveis!' }],
    'Clínica Zuquirino - Cirurgia Plástica': [{ url: 'https://www.instagram.com/cirurgiaplastica.droutronome/', title: 'Clínica de Cirurgia Plástica - Dr. Outro Nome', content: 'Casos que marcam' }],
  };
  const buscar = async (url, opcoes = {}) => {
    const q = JSON.parse(opcoes.body).query;
    const chave = Object.keys(resultados).find((k) => q.startsWith(k));
    return { ok: true, status: 200, json: async () => ({ results: resultados[chave] || [] }) };
  };
  const ws = criarWsTeste();
  ws.salvarPrivado({ tavilyChave: 'tvly-teste-1234567890' });
  const anuncios = [
    'https://www.facebook.com/ads/library/?id=2424242424242424 | instagram | Rede Exemplo Centro | 03/06/2024',
    'https://www.facebook.com/ads/library/?id=2525252525252525 | instagram | Rede Exemplo Oficial | 03/06/2024',
    'https://www.facebook.com/ads/library/?id=2626262626262626 | instagram | Clínica Zuquirino - Cirurgia Plástica | 13/08/2026',
  ].join('\n');
  const busca = await executarBusca(ws, { nicho: 'harmonização facial', cidade: 'Brasil', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp', fontes: [], anuncios }, { buscar, pausa: 0 });
  assert.equal(busca.leadIds.length, 0);
  assert.ok(busca.descartados.some((d) => /@redeexemplooficial é da mesma marca/.test(d.motivo)));
  assert.ok(busca.descartados.some((d) => /não achei o perfil de "Clínica Zuquirino/.test(d.motivo)));
});
test('anunciante só com o primeiro nome: pede o @ em vez de adivinhar o perfil', async () => {
  const { soPrenome } = await import('../busca/instagram.js');
  assert.equal(soPrenome('Dra Maria Clara'), true);
  assert.equal(soPrenome('Dr. João Pedro'), true);
  assert.equal(soPrenome('Dra. Ana Exemplar'), false);
  assert.equal(soPrenome('Clínica Zuquirino'), false);
  assert.equal(soPrenome('Harmonização Facial'), false, 'genérico é outro motivo');
});