import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { normalizarBR, validarNumeroProspeccao, formatarBR, linkWaMe, NUMERO_PRINCIPAL } from '../regras/whatsapp.js';
import { procurarSegredos } from '../seguranca/verificar-segredos.js';
import { listaDeVerificacao, aprovar } from '../regras/checklist.js';
import { registrarResultado, salvarRegras, marcarEnviado } from '../regras/operacoes.js';
import { Supressao } from '../regras/supressao.js';
import { situacaoPais } from '../regras/paises.js';
import { escreverComModelo, nomeDePessoa } from '../escrita/escritor-modelo.js';
import { anotarElogio, montarElogio, opcoesElogio, criarRascunhoModelo } from '../escrita/rascunhos.js';
import fs from 'node:fs';
import path from 'node:path';
import { avaliarRascunho } from '../qualidade/pipeline.js';
import { montarCorpo } from '../qualidade/texto.js';
import { montarFunil } from '../funil/funil.js';
import { executarRodada } from '../rodada/rodada.js';
import { analisarSite, abrirNavegador } from '../analise/analisar.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, desligarEnsaio, entrar, AGORA } from './ajuda.js';

// Números montados em tempo de execução: nenhum celular real fica escrito no código.
const celular = (ddd, a, b) => ['55', ddd, '9', a, b].join('');
const CHIP = celular('38', '8765', '4321');
const DA_EMPRESA = celular('38', '9123', '4567');

/** Lead de WhatsApp com provas conferidas e rascunho pronto, como a busca deixaria. */
function leadWhatsapp(ws, { numero = DA_EMPRESA, conferida = true, dominio = 'clinica.test', elogio = true } = {}) {
  const lead = ws.leads.inserir({ empresa: 'Clínica Sorriso', empresaConfianca: 'alta', site: `https://${dominio}/`, dominio, cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'clínica odontológica', canal: 'whatsapp', emails: [], whatsapp: { numero, onde: 'rodapé', origem: 'link' }, estado: 'analisado', nota: 50, motivos: [], fonte: 'teste' });
  const cap = ws.provas.inserir({ leadId: lead.id, codigo: 'captura-celular', tipo: 'captura', rotulo: 'Captura no celular', valor: {} });
  const achado = ws.provas.inserir({ leadId: lead.id, codigo: 'sem-viewport', tipo: 'medicao', rotulo: 'Sem viewport: página de 980 px reduzida', valor: { larguraLayout: 980 }, conferida });
  const w = ws.provas.inserir({ leadId: lead.id, codigo: 'whatsapp-publico', tipo: 'contato', rotulo: 'WhatsApp público no rodapé', valor: { numero, onde: 'rodapé', origem: 'link', ondeTexto: 'link do WhatsApp no rodapé' }, conferida });
  const el = elogio ? [ws.provas.inserir({ leadId: lead.id, codigo: 'elogio', tipo: 'conferencia', rotulo: 'Você anotou o que chamou sua atenção', valor: { texto: 'Vi os sorrisos que vocês postam, trabalho caprichado.' }, conferida: true })] : [];
  const dados = escreverComModelo({ lead, provas: [cap, achado, w, ...el], config: ws.config(), textos: ws.textos(), variante: 'A' });
  const r = ws.rascunhos.inserir({ leadId: lead.id, ...dados, nivel: 'aprovacao', estado: 'pronto', versoes: [], edicoes: 0 });
  ws.leads.atualizar(lead.id, { estado: 'rascunho', rascunhoId: r.id });
  return { lead, rascunhoId: r.id, rascunho: r, provas: [cap, achado, w, ...el] };
}

function prepararCanal(ws) {
  ws.salvarPrivado({ numeroProspeccao: CHIP });
  salvarRegras(ws, { paisesLiberadosWhatsapp: ['BR'] });
  desligarEnsaio(ws);
}
const falhas = (l) => l.itens.filter((i) => !i.ok).map((i) => i.id);

test('número: celular brasileiro com 9 dígitos; 8 dígitos pede conferência; principal bloqueado', () => {
  assert.equal(normalizarBR(`+${CHIP.slice(0, 2)} (${CHIP.slice(2, 4)}) ${CHIP.slice(4, 9)}-${CHIP.slice(9)}`).numero, CHIP);
  assert.equal(normalizarBR(CHIP.slice(2)).numero, CHIP, 'sem o +55 também vale');
  const oito = validarNumeroProspeccao(`+55 38 ${CHIP.slice(5, 9)}-${CHIP.slice(9)}`);
  assert.equal(oito.ok, false);
  assert.match(oito.erro, /8 dígitos.*WhatsApp Business/s);
  assert.equal(normalizarBR(`+55 38 ${CHIP.slice(5, 9)}-${CHIP.slice(9)}`).tipo, 'fixo', 'lead com fixo é aceito, com aviso');
  const principal = validarNumeroProspeccao(NUMERO_PRINCIPAL);
  assert.equal(principal.ok, false);
  assert.match(principal.erro, /número principal/);
  assert.match(validarNumeroProspeccao(['55', '20', '9', '1234', '5678'].join('')).erro, /DDD 20/);
  assert.equal(formatarBR(CHIP), `+55 38 ${CHIP.slice(4, 9)}-${CHIP.slice(9)}`);
  assert.equal(linkWaMe(CHIP, 'Olá. "não"'), `https://wa.me/${CHIP}?text=Ol%C3%A1.%20%22n%C3%A3o%22`);
});

test('verificação de segredos acha celular brasileiro no código', () => {
  const linha = `const chip = '+55 38 ${CHIP.slice(4, 9)}-${CHIP.slice(9)}';`;
  assert.deepEqual(procurarSegredos(linha).map((a) => a.tipo), ['telefone']);
  assert.deepEqual(procurarSegredos(`${linha} // segredos:permitir`), []);
});

test('país por canal: Brasil liberável para WhatsApp (LGPD), não para e-mail; Portugal bloqueado', () => {
  assert.equal(situacaoPais('BR', ['BR'], 'whatsapp').liberado, true);
  assert.deepEqual(situacaoPais('BR', ['BR'], 'whatsapp').requisitos, ['numero_publico_comercial', 'fonte_registrada', 'identificacao', 'linha_recusa']);
  assert.equal(situacaoPais('BR', ['BR'], 'email').liberado, false);
  assert.equal(situacaoPais('PT', ['PT'], 'whatsapp').liberado, false);
  assert.equal(situacaoPais('US', ['US'], 'whatsapp').liberado, false);
  const ws = criarWsTeste();
  desligarEnsaio(ws);
  salvarRegras(ws, { paisesLiberadosWhatsapp: ['BR', 'PT'] });
  assert.deepEqual(ws.config().regras.paisesLiberadosWhatsapp, ['BR'], 'país não conferido é ignorado');
  assert.equal(ws.config().regras.ensaio, true, 'regra nova religa o ensaio');
});

test('saudação: nome de pessoa só quando conferido; origem do Instagram sem parênteses', () => {
  const ws = criarWsTeste();
  const abrir = (extra, ondeTexto = 'link do WhatsApp na bio') => {
    const lead = ws.leads.inserir({ empresa: 'Dra. Patrícia Lima Harmonização', empresaConfianca: 'alta', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'harmonização facial', canal: 'whatsapp', emails: [], estado: 'analisado', nota: 50, motivos: [], fonte: 'instagram', instagram: { usuario: 'clinica.exemplo' }, ...extra });
    const w = ws.provas.inserir({ leadId: lead.id, codigo: 'whatsapp-publico', tipo: 'contato', rotulo: 'WhatsApp na bio', valor: { numero: DA_EMPRESA, ondeTexto, fonteNumero: 'instagram' }, conferida: true });
    const sem = ws.provas.inserir({ leadId: lead.id, codigo: 'sem-site', tipo: 'medicao', rotulo: 'Sem site', valor: {}, conferida: true });
    const cap = ws.provas.inserir({ leadId: lead.id, codigo: 'captura-celular', tipo: 'captura', rotulo: 'Captura no celular', valor: {} });
    const dados = escreverComModelo({ lead, provas: [cap, w, sem], config: ws.config(), textos: ws.textos(), variante: 'A' });
    return montarCorpo(dados.frases.filter((f) => f.paragrafo === 0));
  };
  assert.match(abrir({ empresaConferida: true }), /^Oi, Dra\. Patrícia, tudo bem\? Aqui é o Gabriel\. Vi seu WhatsApp no link da bio do Instagram\./);
  assert.match(abrir({}), /^Oi, tudo bem\? Aqui é o Gabriel\./, 'nome de pessoa não conferido: sem nome e sem "pessoal da"');
  assert.match(abrir({ contatoNome: 'Patrícia' }), /^Oi, Patrícia, tudo bem\?/);
  assert.match(abrir({}, 'número na bio'), /Vi seu WhatsApp na bio do Instagram\./);
  assert.equal(nomeDePessoa('Clínica Sorriso'), null);
  assert.equal(nomeDePessoa('Dr Fernando Rodrigues'), 'Dr. Fernando');
});

test('mensagem pt-BR do WhatsApp em sequência: elogio e pergunta agora; dor com prova e solução só depois da resposta', () => {
  const ws = criarWsTeste();
  const { rascunho, provas, lead } = leadWhatsapp(ws);
  assert.equal(rascunho.canal, 'whatsapp');
  assert.equal(rascunho.assunto, '');
  assert.equal(rascunho.sequencia, true);
  const msg = (i) => montarCorpo(rascunho.frases.filter((f) => f.paragrafo === i));
  assert.match(msg(0), /^Oi, pessoal da Clínica Sorriso, tudo bem\? Aqui é o Gabriel\. Vi seu WhatsApp no site da clínica\. Vi os sorrisos/);
  assert.doesNotMatch(msg(0) + msg(1), /versão de computador|web designer|Faço sites/, 'a dor e a oferta não vão no primeiro contato');
  assert.match(msg(1), /^Fiquei curioso: hoje os pacientes marcam mais pelo site ou direto pelo WhatsApp\?/);
  assert.match(msg(1), /é só me dizer que eu não escrevo mais\.$/);
  assert.match(msg(2), /^Pergunto porque abri o site clinica\.test no celular\. Ele abre a versão de computador reduzida/);
  assert.match(msg(3), /Quer que eu te mostre um exemplo\?$/);
  const texto = montarCorpo(rascunho.frases);
  assert.doesNotMatch(texto, /\{\{|endere|@|!/);
  const q = avaliarRascunho({ rascunho, provas, leadId: lead.id });
  assert.equal(q.ok, true, JSON.stringify(q.camadas.flatMap((c) => c.problemas)));
});

test('Fila do dia: enviar, aprovar com elogio e escrever numa tela só; as ações voltam para a fila', async (t) => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const pronto = leadWhatsapp(ws, { numero: celular('38', '9100', '4567'), dominio: 'a.test' });
  aprovar(ws, pronto.rascunhoId);
  const semElogio = leadWhatsapp(ws, { numero: celular('38', '9101', '4567'), dominio: 'b.test', elogio: false });
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  let pagina = await (await cli.pedir('/fila-do-dia')).text();
  assert.match(pagina, /1\. Enviar \(1\)/);
  assert.match(pagina, /Abrir no WhatsApp com a mensagem 1/);
  assert.match(pagina, /2\. Aprovar \(1\)/);
  assert.match(pagina, /name="elogio"/);
  assert.match(pagina, /name="opcoes" value="explica"/);
  assert.match(pagina, /data-colar-print/);
  assert.doesNotMatch(pagina, /Pergunto porque/, 'a dor não aparece antes da resposta');
  const r = await cli.pedir(`/lead/${semElogio.lead.id}/elogio`, { metodo: 'POST', corpo: { _csrf: cli.csrf, elogio: 'Vi os sorrisos que vocês postam, trabalho caprichado.', voltar: '/fila-do-dia' } });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/fila-do-dia');
  pagina = await (await cli.pedir('/fila-do-dia')).text();
  assert.match(pagina, />Aprovar</);
  assert.equal(ws.fila.filtrar((f) => f.leadId === semElogio.lead.id).length, 0, 'abrir a fila não aprova nem envia nada');
  // Descartar de cara, com motivo, sem sair da fila.
  assert.match(pagina, /action="\/lead\/[a-z0-9_]+\/descartar"/);
  const d = await cli.pedir(`/lead/${semElogio.lead.id}/descartar`, { metodo: 'POST', corpo: { _csrf: cli.csrf, motivo: 'grande demais (influenciador, rede ou franquia)', voltar: '/fila-do-dia' } });
  assert.equal(d.headers.get('location'), '/fila-do-dia');
  assert.equal(ws.leads.obter(semElogio.lead.id).estado, 'descartado');
  assert.equal(ws.leads.obter(semElogio.lead.id).descarte.motivo, 'grande demais (influenciador, rede ou franquia)');
  pagina = await (await cli.pedir('/fila-do-dia')).text();
  assert.doesNotMatch(pagina, /2\. Aprovar/);
  // A página de um lead ainda sem rascunho também tem o descarte no topo.
  const cru = leadWhatsapp(ws, { numero: celular('38', '9102', '4567'), dominio: 'c.test' });
  ws.leads.atualizar(cru.lead.id, { estado: 'conferir' });
  assert.match(await (await cli.pedir(`/lead/${cru.lead.id}`)).text(), /name="motivo"/);
});

test('lead sem mensagem: salvar o elogio já escreve; o topo mostra a trilha e o próximo passo', async (t) => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const { lead, rascunhoId } = leadWhatsapp(ws, { numero: celular('38', '9103', '4567'), dominio: 'd.test', elogio: false });
  ws.rascunhos.atualizar(rascunhoId, { estado: 'descartado' });
  ws.leads.atualizar(lead.id, { estado: 'analisado' });
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  let pagina = await (await cli.pedir(`/lead/${lead.id}`)).text();
  assert.match(pagina, /Próximo passo:<\/strong> Marque o elogio/);
  await cli.pedir(`/lead/${lead.id}/elogio`, { metodo: 'POST', corpo: { _csrf: cli.csrf, opcoes: 'natural' } });
  const novo = ws.rascunhos.obter(ws.leads.obter(lead.id).rascunhoId);
  assert.equal(novo.estado, 'pronto');
  pagina = await (await cli.pedir(`/lead/${lead.id}`)).text();
  assert.match(pagina, /class="feito"><span aria-hidden="true">✓<\/span> Elogio/);
  assert.match(pagina, /Próximo passo:<\/strong> (Tudo conferido|Antes de aprovar)/);
});

test('elogio sem IA: opções marcadas viram a frase; o print colado fica como prova; arquivo que não é PNG é recusado', () => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const { lead } = leadWhatsapp(ws, { elogio: false });
  assert.equal(montarElogio(ws.textos(), lead, ['explica', 'natural']), 'Gostei muito do site de vocês: a forma como você explica os procedimentos e o cuidado com o resultado natural.');
  assert.equal(montarElogio(ws.textos(), { ...lead, instagram: { usuario: 'x' } }, ['explica', 'natural', 'proximo', 'consultorio']), 'Gostei muito do seu perfil: a forma como você explica os procedimentos, o cuidado com o resultado natural e o jeito próximo como você fala com os pacientes.', 'no máximo 3');
  assert.throws(() => anotarElogio(ws, lead.id, '', {}), /Marque o que chamou sua atenção/);
  assert.throws(() => anotarElogio(ws, lead.id, '', { opcoes: ['natural'], print: 'data:image/png;base64,AAAA' }), /PNG válida/);
  // PNG mínimo de 1x1.
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const novo = anotarElogio(ws, lead.id, '', { opcoes: ['natural'], print: png });
  const prova = ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'elogio' && !p.obsoleta)[0];
  assert.match(prova.captura, /^elogio-\d+\.png$/);
  assert.ok(fs.existsSync(path.join(ws.pastaCapturas, lead.id, prova.captura)));
  assert.match(prova.rotulo, /com print/);
  assert.ok(novo.frases.some((f) => f.paragrafo === 0 && f.texto === 'Gostei muito do site de vocês: o cuidado com o resultado natural.'));
});

test('elogio: qualquer combinação de 1, 2 ou 3 opções sai gramatical e não repete a origem', () => {
  const ws = criarWsTeste();
  const lead = { idioma: 'pt-BR', nicho: 'harmonização facial', instagram: { usuario: 'x' } };
  assert.equal(montarElogio(ws.textos(), lead, ['organizado', 'consultorio', 'proximo']),
    'Gostei muito do seu perfil: os procedimentos bem organizados, o consultório lindo e o jeito próximo como você fala com os pacientes.');
  const chaves = Object.keys(opcoesElogio(ws.textos(), lead).opcoes);
  const combinacoes = [];
  const montar = (inicio, atual) => {
    if (atual.length) combinacoes.push([...atual]);
    if (atual.length === 3) return;
    for (let i = inicio; i < chaves.length; i += 1) montar(i + 1, [...atual, chaves[i]]);
  };
  montar(0, []);
  assert.equal(combinacoes.length, 6 + 15 + 20);
  for (const c of combinacoes) {
    for (const comInstagram of [true, false]) {
      const frase = montarElogio(ws.textos(), comInstagram ? lead : { ...lead, instagram: null }, c);
      const lista = frase.replace(/^Gostei muito do (seu perfil|site de vocês): /, '');
      assert.notEqual(lista, frase, `abertura: ${frase}`);
      assert.doesNotMatch(frase, /Vi seu|Instagram|WhatsApp|\{|,\s*muito|\bdo jeito\b|\bde ver\b/, frase);
      const partes = lista.replace(/\.$/, '').split(/, | e (?=(?:o|a|os|as) )/);
      assert.equal(partes.length, c.length, frase);
      assert.ok(partes.every((p) => /^(o|a|os|as) /.test(p)), `cada trecho começa com artigo: ${frase}`);
      assert.equal((lista.match(/ e (?=(?:o|a|os|as) )/g) || []).length, c.length > 1 ? 1 : 0, `"e" só antes do último: ${frase}`);
    }
  }
});

test('elogio salvo antes da mudança é remontado com os textos atuais; frase escrita à mão fica igual', () => {
  const ws = criarWsTeste();
  const { lead } = leadWhatsapp(ws, { elogio: false });
  ws.provas.inserir({ leadId: lead.id, codigo: 'elogio', tipo: 'conferencia', rotulo: 'elogio', valor: { texto: 'Vi o site de vocês e gostei do consultório, muito bonito.', opcoes: ['consultorio'] }, conferida: true });
  const novo = criarRascunhoModelo(ws, lead.id);
  assert.ok(novo.frases.some((f) => f.texto === 'Gostei muito do site de vocês: o consultório lindo.'));
  const ws2 = criarWsTeste();
  const { rascunho } = leadWhatsapp(ws2);
  assert.ok(rascunho.frases.some((f) => f.texto === 'Vi os sorrisos que vocês postam, trabalho caprichado.'));
});

test('sequência sem elogio anotado: a aprovação não acende; anotar o elogio refaz o rascunho com ele', () => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const { lead, rascunhoId } = leadWhatsapp(ws, { elogio: false });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('elogio'));
  const novo = anotarElogio(ws, lead.id, 'Vi os sorrisos que vocês postam, trabalho caprichado.');
  assert.equal(ws.rascunhos.obter(rascunhoId).estado, 'descartado');
  assert.ok(novo.frases.some((f) => f.paragrafo === 0 && f.tipo === 'forca' && /trabalho caprichado/.test(f.texto)));
  assert.deepEqual(falhas(listaDeVerificacao(ws, novo.id)), []);
});

test('lista do WhatsApp: exige chip (nunca o principal), país liberado e prova de onde o número foi achado', () => {
  const ws = criarWsTeste();
  desligarEnsaio(ws);
  const { lead, rascunhoId } = leadWhatsapp(ws);
  let f = falhas(listaDeVerificacao(ws, rascunhoId));
  assert.ok(f.includes('remetente') && f.includes('pais'), f.join());
  assert.ok(!f.includes('endereco'), 'WhatsApp não pede endereço postal');
  ws.salvarPrivado({ numeroProspeccao: NUMERO_PRINCIPAL });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('remetente'), 'principal nunca prospecta');
  prepararCanal(ws);
  assert.deepEqual(falhas(listaDeVerificacao(ws, rascunhoId)), []);
  // Número sem a prova de onde foi achado: bloqueia.
  const pw = ws.provas.filtrar((p) => p.leadId === lead.id && p.codigo === 'whatsapp-publico')[0];
  ws.provas.atualizar(pw.id, { obsoleta: true });
  assert.ok(falhas(listaDeVerificacao(ws, rascunhoId)).includes('contato'));
});

test('limite do WhatsApp separado (5/dia); aprovar não envia; "no" suprime o número para sempre', () => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const ids = [];
  for (let i = 0; i < 6; i += 1) ids.push(leadWhatsapp(ws, { numero: celular('38', String(9100 + i), '4567'), dominio: `clinica${'abcdef'[i]}.test` }));
  for (let i = 0; i < 5; i += 1) {
    const { item } = aprovar(ws, ids[i].rascunhoId);
    assert.equal(item.canal, 'whatsapp');
    assert.equal(item.estado, 'agendado', 'aprovar só agenda o lembrete; o envio é manual');
  }
  assert.throws(() => aprovar(ws, ids[5].rascunhoId), /limite do dia \(WhatsApp\)/);
  assert.equal(ws.config().regras.limiteDiario, 3, 'o limite do e-mail não muda');
  // Recusa: o número entra na lista e outro lead com o mesmo número fica bloqueado.
  const item0 = ws.fila.filtrar((f) => f.leadId === ids[0].lead.id)[0];
  marcarEnviado(ws, item0.id);
  registrarResultado(ws, ids[0].lead.id, 'no');
  assert.equal(new Supressao(ws.pasta).conferir(Supressao.valorTelefone(ids[0].lead.whatsapp.numero)).suprimido, true);
  ws.avancar(86400000);
  const repetido = leadWhatsapp(ws, { numero: ids[0].lead.whatsapp.numero, dominio: 'outro.test' });
  assert.ok(falhas(listaDeVerificacao(ws, repetido.rascunhoId)).includes('supressao'));
});

test('tela: envio do WhatsApp é só o link wa.me com aviso do chip; Funil mostra o canal', async (t) => {
  const ws = criarWsTeste();
  prepararCanal(ws);
  const { lead, rascunhoId } = leadWhatsapp(ws);
  aprovar(ws, rascunhoId);
  const app = criarServidor({ ws, porta: 0 });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  const pagina = await (await cli.pedir(`/lead/${lead.id}`)).text();
  assert.match(pagina, /Enviar pelo WhatsApp \(você envia\)/);
  assert.match(pagina, new RegExp(`https://wa\\.me/${DA_EMPRESA}\\?text=`));
  assert.match(pagina, /chip de prospecção \(final 4321\)/);
  assert.match(pagina, /Nunca o número principal/);
  // O link abre só com a 1ª mensagem; a dor não vai no primeiro envio.
  const link = decodeURIComponent(pagina.match(/https:\/\/wa\.me\/\d+\?text=([^"&]+)/)[1]);
  assert.match(link, /^Oi, pessoal da Clínica Sorriso, tudo bem\?/);
  assert.doesNotMatch(link, /Fiquei curioso|versão de computador/);
  assert.match(pagina, /Copiar mensagem 2/);
  assert.doesNotMatch(pagina, /Copiar mensagem 3/, 'a 3 só aparece depois da resposta');
  assert.equal(ws.leads.obter(lead.id).estado, 'aprovado', 'abrir a página não envia nada');
  const funil = await (await cli.pedir('/funil')).text();
  assert.match(funil, /WhatsApp/);
  assert.equal(montarFunil(ws).colunas.aprovado[0].proxima.texto, 'enviar agora pelo WhatsApp do chip');
  // Configurações recusa o número principal e o de 8 dígitos.
  const r1 = await cli.pedir('/configuracoes/privado', { metodo: 'POST', corpo: { _csrf: cli.csrf, emailRemetente: '', enderecoPostal: '', numeroProspeccao: NUMERO_PRINCIPAL } });
  assert.equal(r1.status, 400);
  assert.match(await r1.text(), /número principal/);
  const r2 = await cli.pedir('/configuracoes/privado', { metodo: 'POST', corpo: { _csrf: cli.csrf, emailRemetente: '', enderecoPostal: '', numeroProspeccao: `38 ${CHIP.slice(5, 9)}-${CHIP.slice(9)}` } });
  assert.equal(r2.status, 400);
});

test('rodada com item de WhatsApp: busca só fontes públicas brasileiras e nunca envia', async () => {
  const ws = criarWsTeste({ relogio: () => AGORA });
  ws.alterarConfig((c) => { c.rodada = { versao: 2, rotacao: [{ nicho: 'clínica odontológica', cidade: 'Montes Claros', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', canal: 'whatsapp' }], proximo: 0, maximo: 5 }; });
  const pedidos = [];
  const r = await executarRodada(ws, { buscaFn: async (w, p) => { pedidos.push(p); return w.buscas.inserir({ ...p, encontrados: 0, leadIds: [], descartados: [], erros: [] }); }, reanalisarFn: async () => ({ mudou: false }) });
  assert.equal(r.estado, 'ok');
  assert.equal(pedidos[0].canal, 'whatsapp');
  assert.deepEqual(pedidos[0].fontes, ['instagram', 'duckduckgo']); // Brasil: quem não tem site primeiro (04/12/2026)
  assert.equal(ws.fila.todos().length, 0);
});

test('análise acha o WhatsApp público e guarda onde (site local, navegador real)', async (t) => {
  const pad = '<p>Atendemos com hora marcada, equipe experiente e ambiente confortável para toda a família.</p>'.repeat(8);
  const link = `https://wa.me/${DA_EMPRESA}?text=Ol%C3%A1`;
  const paginas = {
    '/com': `<!doctype html><html><head><title>Clínica Sorriso</title></head><body style="width:960px"><h1>Clínica Sorriso</h1>${pad}<footer><a href="${link}">Fale no WhatsApp</a></footer></body></html>`,
    '/texto': `<!doctype html><html><head><title>Clínica Dois</title></head><body style="width:960px"><h1>Clínica Dois</h1>${pad}<p>WhatsApp: (${DA_EMPRESA.slice(2, 4)}) ${DA_EMPRESA.slice(4, 9)}-${DA_EMPRESA.slice(9)}</p></body></html>`,
    '/sem': `<!doctype html><html><head><title>Clínica Três</title></head><body style="width:960px"><h1>Clínica Três</h1>${pad}<a href="mailto:a@b.test">a@b.test</a></body></html>`,
  };
  const srv = http.createServer((req, res) => { res.writeHead(paginas[req.url] ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(paginas[req.url] || ''); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const raiz = `http://127.0.0.1:${srv.address().port}`;
  const nav = await abrirNavegador();
  t.after(async () => { await nav.close(); srv.close(); });
  const com = await analisarSite(`${raiz}/com`, { navegador: nav, canal: 'whatsapp' });
  assert.equal(com.veredito.abordar, true, com.veredito.motivo);
  const w = com.medicoes.celular.whatsapps[0];
  assert.equal(w.tipo, 'link');
  assert.equal(w.onde, 'rodapé');
  const texto = await analisarSite(`${raiz}/texto`, { navegador: nav, canal: 'whatsapp' });
  assert.equal(texto.medicoes.celular.whatsapps[0].tipo, 'texto');
  assert.equal(texto.veredito.abordar, true);
  const sem = await analisarSite(`${raiz}/sem`, { navegador: nav, canal: 'whatsapp' });
  assert.match(sem.veredito.motivo, /sem WhatsApp público/);
});

test('anunciante sem site: pergunta do Google na 2ª mensagem e mensagens prontas para a recepção (textos v14)', () => {
  const ws = criarWsTeste();
  const numero = celular('31', '8888', '1234');
  const lead = ws.leads.inserir({ empresa: 'Dra. Fulana Teste', empresaConferida: true, cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'lipo de papada', canal: 'whatsapp', emails: [], instagram: { usuario: 'dra.fulanateste' }, whatsapp: { numero, onde: 'bio', origem: 'link' }, anuncio: { plataforma: 'meta', destino: 'whatsapp-direto' }, estado: 'analisado', nota: 70, motivos: [], fonte: 'teste' });
  const semSite = ws.provas.inserir({ leadId: lead.id, codigo: 'sem-site', tipo: 'medicao', rotulo: 'Só WhatsApp na bio', valor: { id: 'whatsapp' }, conferida: true });
  const anuncio = ws.provas.inserir({ leadId: lead.id, codigo: 'anuncio-ativo', tipo: 'conferencia', rotulo: 'Anúncio conferido', valor: { plataforma: 'meta', destino: 'whatsapp-direto' }, conferida: true });
  const w = ws.provas.inserir({ leadId: lead.id, codigo: 'whatsapp-publico', tipo: 'contato', rotulo: 'WhatsApp na bio', valor: { numero, fonteNumero: 'instagram', ondeTexto: 'link da bio do Instagram' }, conferida: true });
  const el = ws.provas.inserir({ leadId: lead.id, codigo: 'elogio', tipo: 'conferencia', rotulo: 'elogio', valor: { texto: 'Gostei muito do seu perfil: os procedimentos bem organizados.', opcoes: ['organizado'] }, conferida: true });
  const r = escreverComModelo({ lead, provas: [semSite, anuncio, w, el], config: ws.config(), textos: ws.textos(), variante: 'A' });
  const msg2 = montarCorpo(r.frases.filter((f) => f.paragrafo === 1));
  assert.match(msg2, /quem pesquisa lipo de papada em Belo Horizonte no Google consegue chegar até você, ou os pacientes novos vêm só pelo Instagram\?/);
  assert.match(msg2, /é só me dizer que eu não escrevo mais/);
  assert.ok(r.recepcao?.length, 'traz as mensagens para a recepção');
  const rec = [0, 1, 2].map((p) => montarCorpo(r.recepcao.filter((f) => f.paragrafo === p)));
  assert.match(rec[0], /^Na verdade não sou paciente/);
  assert.match(rec[1], /^Escrevo para avisar uma coisa que notei: quem pesquisa lipo de papada em Belo Horizonte no Google não encontra uma página de vocês.*depende do anúncio pago/);
  assert.match(rec[2], /passar isso para a Dra\. Fulana.*não escrevo mais/);
  // Marcada "tem secretária", a 2ª mensagem já é a da recepção e não há bloco à parte.
  const sec = escreverComModelo({ lead: { ...lead, secretaria: true }, provas: [semSite, anuncio, w, el], config: ws.config(), textos: ws.textos(), variante: 'A' });
  assert.equal(sec.recepcao, undefined);
  assert.match(montarCorpo(sec.frases.filter((f) => f.paragrafo === 1)), /Na verdade não sou paciente/);
});