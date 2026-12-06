import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PONTOS, ETAPAS, diagnosticar, contaDaPerda, textoParaCliente } from '../diagnostico/especialista.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, entrar } from './ajuda.js';

const NUM = ['55', '31', '9', '8888', '7777'].join('');

function leadInstagram(ws, ig = {}) {
  return ws.leads.inserir({
    empresa: 'Clínica Exemplo', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'harmonização facial', canal: 'whatsapp',
    emails: [], estado: 'analisado', motivos: [], fonte: 'instagram',
    instagram: { usuario: 'clinica.exemplo', conferidoEm: '2026-12-06T12:00:00.000Z', linkBio: `https://wa.me/${NUM}`, bioTexto: 'Dra. Exemplo\nSaúde e bem-estar', bioTemAgendar: null, ultimaPublicacao: '2026-03-01', parado: true, ...ig },
  });
}

test('catálogo: todo ponto tem etapa, perda, solução, frase e pergunta; nenhum promete resultado nem fala preço', () => {
  const etapas = new Set(ETAPAS.map((e) => e.id));
  for (const p of PONTOS) {
    assert.ok(etapas.has(p.etapa), p.id);
    for (const campo of ['titulo', 'perda', 'solucao', 'frase', 'pergunta']) assert.ok(p[campo]?.length > 10, `${p.id}.${campo}`);
    assert.ok(['auto', 'manual', 'pergunta'].includes(p.deteccao), p.id);
    if (p.deteccao === 'auto') assert.equal(typeof p.detectar, 'function', p.id);
    const tudo = `${p.perda} ${p.solucao} ${p.frase}`;
    assert.doesNotMatch(tudo, /garant|\d+ ?%|R\$|dobr(a|ar) |antes e depois(?! fora)/i, `${p.id}: sem promessa nem número inventado`);
  }
  assert.equal(new Set(PONTOS.map((p) => p.id)).size, PONTOS.length);
});

test('perfil só com WhatsApp na bio: pontos medidos, roteiro, e a conta é a do cliente', () => {
  const ws = criarWsTeste();
  const lead = leadInstagram(ws);
  const d = diagnosticar(ws, lead);
  const ids = d.achados.map((a) => a.id);
  for (const id of ['sem-site', 'link-direto-whatsapp', 'bio-sem-chamada', 'bio-sem-cidade', 'bio-sem-especialidade', 'perfil-parado', 'whatsapp-sem-mensagem']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('link-agregador') && !ids.includes('sem-link-bio'));
  assert.equal(d.achados[0].id, 'sem-site', 'o mais caro primeiro');
  assert.match(d.achados[0].frase, /harmonização facial em Belo Horizonte/);
  assert.match(d.achados.find((a) => a.id === 'perfil-parado').frase, /01\/03\/2026/);
  assert.equal(d.roteiro.length, 5);
  assert.ok(d.conferir.some((c) => c.id === 'feed-pessoal'));
  assert.ok(d.perguntas.some((c) => c.id === 'sem-retorno'));
  assert.deepEqual(contaDaPerda({ perdidos: '4', ticket: '1.200', investimento: '3000' }), { mes: 4800, ano: 57600, pagaCom: 3 });
  assert.equal(contaDaPerda({ perdidos: '', ticket: '900' }), null, 'sem o número dela, não há conta');
  const texto = textoParaCliente(d, lead);
  assert.match(texto, /^Olhei o caminho de quem procura Clínica Exemplo/);
  assert.doesNotMatch(texto, new RegExp(NUM));

  // Bio boa: cita tratamento, cidade e chama para agendar; link para site próprio.
  const bom = leadInstagram(ws, { linkBio: 'https://clinica.test/', bioTexto: 'Harmonização facial\n📍 Belo Horizonte\nAgende 👇', bioTemAgendar: 'sim', parado: false });
  const ids2 = diagnosticar(ws, bom).achados.map((a) => a.id);
  assert.deepEqual(ids2, [], 'sem análise do site e com bio boa: nada medido');
});

test('tela do diagnóstico: link no lead, marcar o que viu, calcular a conta', async (t) => {
  const ws = criarWsTeste();
  const lead = leadInstagram(ws);
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  assert.match(await (await cli.pedir(`/lead/${lead.id}`)).text(), new RegExp(`href="/lead/${lead.id}/diagnostico">Diagnóstico do especialista`));
  const pagina = await (await cli.pedir(`/lead/${lead.id}/diagnostico`)).text();
  assert.match(pagina, /Roteiro da conversa/);
  assert.match(pagina, /O que a clínica perde:/);
  assert.match(pagina, /Marque o que você viu/);

  const r = await cli.pedir(`/lead/${lead.id}/diagnostico`, { metodo: 'POST', corpo: new URLSearchParams([['_csrf', cli.csrf], ['marcados', 'feed-pessoal'], ['marcados', 'sem-site'], ['marcados', 'inventado']]) });
  assert.equal(r.status, 303);
  assert.deepEqual(ws.leads.obter(lead.id).diagnostico.marcados, ['feed-pessoal'], 'só pontos manuais do catálogo');
  const depois = await (await cli.pedir(`/lead/${lead.id}/diagnostico?perdidos=4&ticket=1200&investimento=3000`)).text();
  assert.match(depois, /Os últimos posts são pessoais e não mostram o trabalho <span class="suave">\(marcado por você\)/);
  assert.match(depois, /R\$\s?4\.800 por mês/);
  assert.match(depois, /se paga com <strong>3 paciente/);
});
