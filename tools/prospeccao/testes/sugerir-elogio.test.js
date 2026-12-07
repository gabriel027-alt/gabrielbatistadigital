import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugerirElogio } from '../escrita/sugerir-elogio.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, entrar } from './ajuda.js';

// Perfil fictício, como o OCR do Windows devolve um print.
const HOJE = new Date(Date.UTC(2026, 11, 7, 12));
const PRINT = [
  'clinica.exemplo', 'Seguir', '412 publicações', '8.300 seguidores', '510 seguindo',
  'Dra. Exemplo', 'Harmonização facial com resultado natural', 'Cuidar de você é o meu propósito',
  'Botox | Preenchimento | Lábios | Bioestimulador', 'Destaques', '2 d',
].join('\n');

test('sugere só o que o texto do print sustenta, com o motivo', () => {
  const s = sugerirElogio(PRINT, { hoje: HOJE });
  assert.deepEqual(s.map((x) => x.chave), ['natural', 'proximo', 'organizado']);
  assert.match(s[0].motivo, /resultado natural/);
  assert.match(s[1].motivo, /Cuidar de você/);
  assert.match(s[2].motivo, /botox/);
});

test('constância exige post recente e muitas publicações; consultório nunca é sugerido', () => {
  const s = sugerirElogio(['412 publicações', '2 d'].join('\n'), { hoje: HOJE });
  assert.deepEqual(s.map((x) => x.chave), ['constancia']);
  assert.deepEqual(sugerirElogio(['412 publicações', 'há 3 semanas'].join('\n'), { hoje: HOJE }), []);
  assert.deepEqual(sugerirElogio('Consultório lindo, venha conhecer', { hoje: HOJE }), []);
});

test('palavra inteira com acento: "você" casa e "sobrenatural" não vira "natural"', () => {
  assert.equal(sugerirElogio('Tudo pra você', { hoje: HOJE })[0]?.chave, 'proximo');
  assert.deepEqual(sugerirElogio('sobrenatural', { hoje: HOJE }), []);
});

test('rota /api/sugerir-elogio: lê o print (OCR injetado), não salva nada e exige CSRF', async (t) => {
  const ws = criarWsTeste();
  const lead = ws.leads.inserir({ empresa: 'Clínica Exemplo', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'harmonização', canal: 'whatsapp', emails: [], estado: 'conferir', motivos: [], fonte: 'instagram', instagram: { usuario: 'clinica.exemplo' } });
  const app = criarServidor({ ws, porta: 0, ocrFn: async () => PRINT });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  const pagina = await (await cli.pedir(`/lead/${lead.id}`)).text();
  assert.match(pagina, /data-sugerir-elogio="lead_/);

  const png = `data:image/png;base64,${Buffer.from('falso').toString('base64')}`;
  const r = await cli.pedir('/api/sugerir-elogio', { metodo: 'POST', corpo: { _csrf: cli.csrf, lead: lead.id, print: png } });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.ok(j.sugestoes.length >= 1);
  assert.ok(j.sugestoes.every((s) => s.rotulo && s.motivo));
  assert.equal(ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'elogio').length, 0, 'só sugere: quem salva é o Gabriel');

  const sem = await cli.pedir('/api/sugerir-elogio', { metodo: 'POST', corpo: { _csrf: cli.csrf, lead: lead.id } });
  assert.equal(sem.status, 400);
  const csrf = await cli.pedir('/api/sugerir-elogio', { metodo: 'POST', corpo: { _csrf: 'errado', lead: lead.id, print: png } });
  assert.equal(csrf.status, 403);
});
