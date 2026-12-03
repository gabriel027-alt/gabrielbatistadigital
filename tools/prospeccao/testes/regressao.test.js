import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { analisarSite, abrirNavegador } from '../analise/analisar.js';
import { escolherNome } from '../busca/nome.js';
import { REGRESSAO } from './fixtures/regressao.js';
import { pastaTemporaria } from './ajuda.js';

/** Sites checados à mão (Charlotte e Raleigh): a análise tem de chegar ao mesmo resultado. */
test('regressão: Charlotte (falsos achados corrigidos) e Raleigh (e-mails de ouro)', async (t) => {
  const servidor = http.createServer((req, res) => {
    // Outras páginas do "site" existem (200); só caminho com "quebrado" responde 404.
    const f = REGRESSAO.find((x) => x.caminho === req.url.split('?')[0]);
    const quebrado = !f && /quebrado/.test(req.url);
    res.writeHead(quebrado ? 404 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(f ? f.html : quebrado ? '<!doctype html><title>404</title>' : '<!doctype html><title>Outra página</title><p>Outra página do site.</p>');
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const raiz = `http://127.0.0.1:${servidor.address().port}`;
  const navegador = await abrirNavegador();
  t.after(async () => { await navegador.close(); servidor.close(); });
  const pasta = pastaTemporaria('regressao');

  for (const f of REGRESSAO) {
    await t.test(`${f.caminho}: ${f.nota}`, async () => {
      const prefixo = f.caminho.slice(1);
      const r = await analisarSite(`${raiz}${f.caminho}`, { navegador, pastaCapturas: pasta, prefixo });
      const codigos = r.achados.map((a) => a.codigo);
      for (const c of f.inclui) assert.ok(codigos.includes(c), `faltou ${c}; veio ${codigos.join(', ')}`);
      for (const c of f.exclui) assert.ok(!codigos.includes(c), `achado falso ${c}: ${r.achados.find((a) => a.codigo === c)?.rotulo}`);
      assert.equal(r.veredito.abordar, f.abordar, r.veredito.motivo);
      // Todo achado tem recorte de captura para conferência humana.
      for (const a of r.achados) assert.ok(a.captura && fs.existsSync(`${pasta}/${a.captura}`), `sem recorte: ${a.codigo}`);
      const c = r.medicoes.celular;
      if (f.nome) assert.equal(escolherNome({ ...c.nomes, titulo: c.titulo, cidade: 'Charlotte', regiao: 'NC' }).nome, f.nome);
      if (f.tipoViewport) assert.equal(c.tipoViewport, f.tipoViewport);
      if (f.avaliacoesVisiveis === false) assert.equal(c.avaliacoes.visivel, false);
      if (f.telefoneSms) assert.equal(r.achados.find((a) => a.codigo === 'sem-telefone-clicavel').valor.sms, true);
      if (f.anoFundacao) assert.equal(r.sinais.anoFundacao, f.anoFundacao);
    });
  }
});
