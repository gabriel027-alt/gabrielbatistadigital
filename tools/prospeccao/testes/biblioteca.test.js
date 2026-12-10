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

test('texto sem anúncios: nada lido', () => {
  assert.equal(lerPaginaBiblioteca('Instagram\n12 mil seguidores').anuncios, 0);
});
