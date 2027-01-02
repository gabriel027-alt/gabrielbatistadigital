#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { Workspace } from './nucleo/workspace.js';
import { pastaDados, RAIZ_REPO } from './nucleo/caminhos.js';
import { criarBackup, restaurarBackup } from './seguranca/backup.js';
import { verificarRepositorio } from './seguranca/verificar-segredos.js';
import { resumoSemanal } from './metricas/metricas.js';
import { importarDoClaudeCode, pedirAoClaudeCode } from './escrita/rascunhos.js';

const [comando, ...args] = process.argv.slice(2);
const ws = () => Workspace.garantir(process.env.PROSPECCAO_WORKSPACE || 'gabriel');

async function perguntar(texto) {
  if (process.env.PROSPECCAO_FRASE) return process.env.PROSPECCAO_FRASE;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(texto);
  rl.close();
  return r;
}

const comandos = {
  /**
   * Registro do cérebro, usado pelo coordenador para a tela /cerebro mostrar quem está trabalhando:
   * cerebro <agente> <trabalhando|entregou|falhou> "<tarefa>" ["<passo ou o que entregou>"]
   */
  async cerebro() {
    const [agente, estado, tarefa, nota = ''] = args;
    if (!agente || !['trabalhando', 'entregou', 'falhou'].includes(estado) || !tarefa) throw new Error('uso: cerebro <agente> <trabalhando|entregou|falhou> "<tarefa>" ["<nota>"]');
    const { registrarExecucao, ORDEM_AGENTES } = await import('./cerebro/leitor.js');
    if (!ORDEM_AGENTES.some((a) => a.id === agente)) throw new Error(`agente desconhecido: ${agente}`);
    registrarExecucao(await ws(), { agente, estado, tarefa, nota, ok: estado !== 'falhou' });
    console.log(`${agente}: ${estado}`);
  },
  /**
   * Deixa uma proposta na tela Cérebro para o Gabriel aprovar (radar, analista, jurídico):
   * proposta --autor radar --arquivo "<afetado>" --mudanca "<o que mudar>" --prova "<fonte e o que diz>" [--risco "<se não mudar>"]
   */
  async proposta() {
    const valor = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
    const { adicionarProposta } = await import('./cerebro/leitor.js');
    const p = adicionarProposta(ws(), { autor: valor('--autor') || 'analista', arquivo: valor('--arquivo'), mudanca: valor('--mudanca'), prova: valor('--prova'), risco: valor('--risco') });
    console.log(p.repetida ? `Já existe uma proposta igual em aberto (${p.id}).` : `Proposta ${p.id} na tela Cérebro, esperando o Gabriel.`);
  },
  /**
   * Por onde o agente fala no número dele: agente-canal web (o chip no app do celular, agente como aparelho conectado,
   * decisão do Gabriel em 28/12) ou agente-canal meta (API oficial). Sem argumento, mostra o atual. Reinicie o agente depois.
   */
  async ['agente-canal']() {
    const w = await ws();
    const novo = args[0];
    if (novo) {
      if (!['web', 'meta'].includes(novo)) throw new Error('uso: agente-canal web | meta');
      w.salvarPrivado({ agenteCanal: novo });
      w.registro.anotar({ acao: 'agente-canal', regra: 'decisao-do-gabriel', ator: 'claude-code', alvo: 'agente', detalhe: { canal: novo } });
    }
    const atual = w.privado().agenteCanal === 'web' ? 'web' : 'meta';
    console.log(atual === 'web' ? 'Canal do agente: aparelho conectado (o chip no app do celular). Reinicie o agente e leia o QR code na tela Conversas.' : 'Canal do agente: API oficial da Meta.');
  },
  /**
   * Manda um texto ao Telegram do Gabriel (o resumo da caça diária): telegram "<texto>" ou telegram --arquivo <caminho>
   * Usa o bot e a conversa já guardados no cofre (Pulso → Como avisar). Nunca imprime o token.
   */
  async telegram() {
    const iArq = args.indexOf('--arquivo');
    const texto = iArq >= 0 ? fs.readFileSync(args[iArq + 1], 'utf8') : args.join(' ');
    if (!texto.trim()) throw new Error('uso: telegram "<texto>" ou telegram --arquivo <caminho>');
    const w = await ws();
    const p = w.privado();
    const { enviarTelegram } = await import('./pulso/canais.js');
    await enviarTelegram({ token: p.telegramToken, chatId: p.telegramChatId, texto: texto.trim() });
    w.registro.anotar({ acao: 'telegram-enviado', ator: 'claude-code', alvo: 'gabriel', detalhe: { caracteres: texto.trim().length } });
    console.log('Telegram: enviado');
  },
  /**
   * Criadores de conteúdo com produto, pela API do YouTube (teste de 28/12):
   * criadores "<tema>" [--max 25] [--registrar N] [--sem-produto]
   * --sem-produto procura quem ensina e tem público, mas ainda não vende nada (pedido de 02/01/2027).
   * Sem --registrar só mostra; com --registrar N, os N melhores aprovados com e-mail entram em "conferir".
   */
  async criadores() {
    const tema = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a));
    if (!tema) throw new Error('uso: criadores "<tema>" [--max 25] [--registrar N]');
    const num = (flag, padrao) => { const i = args.indexOf(flag); return i >= 0 ? Number(args[i + 1]) || padrao : null; };
    const w = await ws();
    const { cacarCriadores } = await import('./busca/criadores.js');
    const { acharExistente } = await import('./busca/buscar.js');
    const semProduto = args.includes('--sem-produto');
    const lista = await cacarCriadores(tema, { chave: w.privado().youtubeChave, max: num('--max', 25) || 25, semProduto });
    const ativo = (c) => (c.atividade?.dias == null ? 'atividade não conferida' : `último vídeo há ${c.atividade.dias} dias, ${c.atividade.vistas ?? '?'} visualizações por vídeo`);
    for (const c of lista) console.log(`${c.aprovado ? 'APROVADO' : 'fora    '} | ${c.nome} | ${Number.isFinite(c.inscritos) ? c.inscritos : '?'} inscritos | ${c.email ? 'com e-mail' : 'sem e-mail'} | ${c.aprovado ? `${c.dor} | ${ativo(c)} | ${c.url}` : c.motivos.join('; ')}`);
    const quantos = num('--registrar', 0);
    if (!quantos) return;
    let feitos = 0;
    for (const c of lista.filter((x) => x.aprovado)) {
      if (feitos >= quantos) break;
      if (acharExistente(w, { dominio: c.url.replace(/^https:\/\/www\./, '') }) || (c.email && w.leads.todos().some((l) => l.emails?.includes(c.email)))) continue;
      const lead = w.leads.inserir({
        empresa: c.nome, empresaFonte: 'youtube', empresaConfianca: 'alta', empresaConferida: false,
        site: c.url, dominio: c.url.replace(/^https:\/\/www\./, ''), cidade: null, regiao: null, cidadeConferida: false,
        pais: 'BR', idioma: 'pt-BR', nicho: `criador: ${tema}`, fonte: 'youtube', emails: c.email ? [c.email] : [], canal: 'email', estado: 'conferir',
        youtube: { id: c.id, usuario: c.usuario, inscritos: c.inscritos, videos: c.videos },
        notas: `Teste dos criadores (28/12)${semProduto ? ', grupo que ainda não vende' : ''}. ${c.inscritos} inscritos, ${ativo(c)}. Dor: ${c.dor}. Links: ${c.destinos.map((d) => `${d.tipo}${d.plataforma ? ` (${d.plataforma})` : ''}: ${d.final}`).join(' · ')}. Conferir: o produto, a página de vendas e os links do Instagram.${c.email ? '' : ' Sem e-mail na descrição: pegar o e-mail comercial no Sobre do canal (botão Ver endereço de e-mail).'}${c.video ? ` Vídeo que achou: ${c.video.titulo}.` : ''}`,
      });
      w.registro.anotar({ acao: 'lead-criado', ator: 'claude-code', alvo: lead.id, detalhe: { origem: 'youtube', tema } });
      feitos += 1;
      console.log(`registrado: ${c.nome} (${lead.id})`);
    }
  },
  /**
   * Pedidos abertos em plataformas de freelancer (99Freelas e PeoplePerHour, só listas públicas):
   * pedidos [--avisar]   → --avisar manda ao Telegram do Gabriel só os que ele ainda não viu. Nunca envia proposta.
   */
  async pedidos() {
    const w = await ws();
    const { buscarPedidos, linhaDoPedido } = await import('./busca/pedidos.js');
    const { pedidos, falhas } = await buscarPedidos();
    const bons = pedidos.filter((p) => p.ok);
    const arq = path.join(w.pasta, 'pedidos-vistos.json');
    const vistos = new Set(fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : []);
    const novos = bons.filter((p) => !vistos.has(p.id));
    console.log(`Pedidos lidos: ${pedidos.length}. Servem: ${bons.length}. Novos: ${novos.length}.`);
    for (const p of bons) console.log(`${vistos.has(p.id) ? 'já avisado' : 'NOVO'} | ${linhaDoPedido(p)}`);
    for (const f of falhas) console.log(`FALHOU | ${f.url} | ${f.erro}`);
    if (!args.includes('--avisar') || !novos.length) return;
    const p = w.privado();
    const { enviarTelegram } = await import('./pulso/canais.js');
    const texto = `Pedidos abertos agora (${novos.length}). Quem responde primeiro leva vantagem:\n\n${novos.slice(0, 5).map((x) => linhaDoPedido(x)).join('\n\n')}\n\nA proposta vai por você, dentro da plataforma e sem telefone nem link de contato.`;
    await enviarTelegram({ token: p.telegramToken, chatId: p.telegramChatId, texto });
    fs.writeFileSync(arq, JSON.stringify([...vistos, ...novos.slice(0, 5).map((x) => x.id)].slice(-500)));
    w.registro.anotar({ acao: 'pedidos-avisados', ator: 'claude-code', alvo: 'gabriel', detalhe: { quantos: Math.min(5, novos.length) } });
    console.log('Telegram: enviado');
  },
  /**
   * CNPJs novos pela base aberta da Receita (teste de 28/12):
   * cnpjs --varrer [--dias 90] [--mes AAAA-MM]   → lê o mês inteiro em fluxo (~5 GB, uns 20–40 min) e guarda os achados de MG
   * cnpjs --cidades "Montes Claros,Divinópolis" [--max 3] [--registrar N]   → escolhe da última varredura
   * A lista fica só no workspace (cnpj-novos-<mês>.json), nunca no Git.
   */
  async cnpjs() {
    const valor = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
    const w = await ws();
    const mod = await import('./busca/cnpj-novos.js');
    if (args.includes('--varrer')) {
      const inicio = Date.now();
      const arqParcial = path.join(w.pasta, 'cnpj-novos-parcial.json');
      const parcial = fs.existsSync(arqParcial) ? JSON.parse(fs.readFileSync(arqParcial, 'utf8')) : null;
      if (parcial) console.log(`Retomando: ${parcial.feitos.length} de 10 arquivos já lidos (${parcial.mes}).`);
      const r = await mod.varrerMes({
        mes: valor('--mes') || undefined, dias: Number(valor('--dias')) || 90, parcial,
        aoTerminarArquivo: (p) => fs.writeFileSync(arqParcial, JSON.stringify(p)),
        aoProgresso: (n, lidas, achados) => console.log(`${n}: ${typeof lidas === 'number' ? `${lidas} linhas lidas` : lidas}, ${achados} achados até agora (${Math.round((Date.now() - inicio) / 60000)} min)`),
      });
      fs.writeFileSync(path.join(w.pasta, `cnpj-novos-${r.mes}.json`), JSON.stringify({ mes: r.mes, desde: r.desde, varridoEm: new Date().toISOString(), achados: r.achados }));
      fs.rmSync(arqParcial, { force: true });
      w.registro.anotar({ acao: 'cnpjs-varridos', ator: 'claude-code', alvo: 'receita', detalhe: { mes: r.mes, desde: r.desde, achados: r.achados.length } });
      const porCidade = {};
      for (const e of r.achados) porCidade[e.cidade] = (porCidade[e.cidade] || 0) + 1;
      console.log(`Base ${r.mes}: ${r.achados.length} negócios novos em MG desde ${r.desde}. Com celular: ${r.achados.filter((e) => e.celular).length}.`);
      console.log(Object.entries(porCidade).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, n]) => `${c} ${n}`).join(' · '));
      return;
    }
    const arquivos = fs.readdirSync(w.pasta).filter((f) => /^cnpj-novos-\d{4}-\d{2}\.json$/.test(f)).sort();
    if (!arquivos.length) throw new Error('nenhuma varredura ainda: rode "cnpjs --varrer" primeiro');
    const base = JSON.parse(fs.readFileSync(path.join(w.pasta, arquivos.at(-1)), 'utf8'));
    const ja = new Set(w.leads.todos().map((l) => l.cnpj).filter(Boolean));
    const cidades = (valor('--cidades') || '').split(',').map((c) => c.trim()).filter(Boolean);
    const escolhidos = mod.escolherDoDia(base.achados, { cidades, ja, max: Number(valor('--max')) || 3 });
    for (const e of escolhidos) console.log(`${e.nome || '(sem nome fantasia)'} | ${e.cidade} | ${e.atividade} | aberto em ${e.abertura} | ${e.celular ? 'com celular' : e.temFixo ? 'só fixo' : 'sem telefone'} | ${e.email ? 'com e-mail' : 'sem e-mail'}`);
    const quantos = Number(valor('--registrar')) || 0;
    const cidadeBonita = (c) => c.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\s(De|Da|Do|Dos|Das)\s/g, (m) => m.toLowerCase());
    for (const e of escolhidos.slice(0, quantos)) {
      const lead = w.leads.inserir({
        empresa: e.nome ? cidadeBonita(e.nome) : `Negócio novo (${e.atividade})`, empresaFonte: 'receita', empresaConfianca: e.nome ? 'media' : 'baixa', empresaConferida: false,
        site: null, dominio: null, cidade: cidadeBonita(e.cidade), regiao: 'MG', cidadeConferida: true,
        pais: 'BR', idioma: 'pt-BR', nicho: e.atividade, fonte: 'receita', cnpj: e.cnpj,
        emails: e.email ? [e.email] : [], canal: 'whatsapp', estado: 'conferir',
        ...(e.celular ? { whatsapp: { numero: `55${e.celular}`, tipoNumero: 'celular', onde: 'cadastro', origem: 'cadastro', href: `https://wa.me/55${e.celular}`, pagina: null, ondeTexto: 'cadastro do CNPJ na Receita', fonteNumero: 'cadastro do CNPJ (conferir se é WhatsApp)' } } : {}),
        notas: `CNPJ novo (teste de 28/12, base da Receita ${base.mes}). Aberto em ${e.abertura}: ${e.atividade}. Endereço: ${e.endereco}${e.bairro ? `, ${e.bairro}` : ''}. ${e.celular ? '' : e.temFixo ? 'Só telefone fixo no cadastro: achar o WhatsApp no Instagram ou no Maps. ' : 'Sem telefone no cadastro: achar no Instagram ou no Maps. '}Conferir: Instagram e Google pelo nome e bairro; se ainda não tem site nem ficha no Maps, a dor é "acabou de abrir e ninguém acha no Google". Nunca citar o CNPJ na mensagem.`,
      });
      w.registro.anotar({ acao: 'lead-criado', ator: 'claude-code', alvo: lead.id, detalhe: { origem: 'receita', mes: base.mes } });
      console.log(`registrado: ${lead.empresa} (${lead.id})`);
    }
  },
  /**
   * Cadência de retorno (26/12): retornos            → os de hoje, os sem etapa e os próximos
   *                              retornos <leadId> aguardando <repassar|google|previa|preco> [--desde AAAA-MM-DD]
   *                              retornos <leadId> feito | pular | encerrar
   */
  async retornos() {
    const w = await ws();
    const r = await import('./nucleo/retorno.js');
    const [id, op, etapa] = args.filter((a) => !a.startsWith('--'));
    if (id) {
      const desdeI = args.indexOf('--desde');
      if (op === 'aguardando') r.marcarAguardando(w, id, etapa, { ator: 'claude-code', desde: desdeI >= 0 ? new Date(`${args[desdeI + 1]}T12:00:00-03:00`).toISOString() : null });
      else if (op === 'feito' || op === 'pular') r.marcarRetorno(w, id, { pulado: op === 'pular', ator: 'claude-code' });
      else if (op === 'encerrar') r.encerrarRetorno(w, id, { ator: 'claude-code' });
      else throw new Error('uso: retornos <leadId> aguardando <etapa> | feito | pular | encerrar');
      console.log(`${w.leads.obter(id).empresa}: ${op}${etapa ? ` (${etapa})` : ''}`);
      return;
    }
    const p = r.painelRetornos(w);
    console.log(`Hoje (${r.diaDe(w.relogio())}): ${p.hoje.length} retorno(s)`);
    for (const { lead, r: x } of p.hoje) console.log(`- ${lead.empresa} | ${x.trilha} · ${x.titulo}\n  ${x.texto}`);
    if (p.semEtapa.length) console.log(`Sem etapa (${p.semEtapa.length}): ${p.semEtapa.map((l) => `${l.empresa} [${l.id}]`).join(' · ')}`);
    const porDia = {};
    for (const { lead, r: x } of p.proximos) (porDia[x.quando] ||= []).push(lead.empresa);
    for (const [dia, nomes] of Object.entries(porDia).slice(0, 8)) console.log(`${dia}: ${nomes.length} — ${nomes.slice(0, 5).join(', ')}${nomes.length > 5 ? '…' : ''}`);
  },
  /** Gera a prévia da página de um ou mais leads: previa <leadId> [<leadId>...] */
  async previa() {
    if (!args.length) throw new Error('uso: previa <leadId> [<leadId>...]');
    const { gerarPrevia } = await import('./previa/gerar.js');
    const { abrirNavegador } = await import('./analise/analisar.js');
    const w = await ws();
    const navegador = await abrirNavegador();
    try {
      // --dados <arquivo.json>: leitura do print do perfil (procedimentos, cores, frase, rotulo, foto = caminho de um recorte).
      const iDados = args.indexOf('--dados');
      const ids = iDados >= 0 ? args.filter((_, i) => i !== iDados && i !== iDados + 1) : args;
      if (iDados >= 0) {
        const { salvarFotoPrevia } = await import('./previa/gerar.js');
        const dados = JSON.parse(fs.readFileSync(args[iDados + 1], 'utf8'));
        const { foto, ambiente, ...marca } = dados;
        w.leads.atualizar(ids[0], { previaMarca: marca });
        if (ambiente) { const { pastaPrevia } = await import('./previa/gerar.js'); const dir = pastaPrevia(w, ids[0]); fs.mkdirSync(dir, { recursive: true }); for (const e of ['png', 'jpg', 'webp']) fs.rmSync(path.join(dir, `ambiente.${e}`), { force: true }); fs.copyFileSync(ambiente, path.join(dir, `ambiente${path.extname(ambiente).toLowerCase()}`)); }
        if (foto) { const ext = path.extname(foto).slice(1).toLowerCase().replace('jpg', 'jpeg'); salvarFotoPrevia(w, ids[0], `data:image/${ext};base64,${fs.readFileSync(foto).toString('base64')}`); }
      }
      for (const id of ids) {
        const r = await gerarPrevia(w, id, { navegador, ator: 'claude-code' });
        console.log(`${id}: prévia gerada (${r.procedimentos.join(', ')})`);
      }
    } finally { await navegador.close(); }
  },
  /** Diagnóstico personalizado em PDF (produto pago): diagnostico <leadId> [--perdidos N] [--ticket VALOR] */
  async diagnostico() {
    if (!args[0]) throw new Error('uso: diagnostico <leadId> [--perfil print] [--busca print] [--nota id=texto] [--marcar id] [--sem-busca-web] [--perdidos N] [--ticket VALOR]');
    const { gerarRelatorio } = await import('./diagnostico/relatorio.js');
    const { guardarProva } = await import('./diagnostico/provas.js');
    const { abrirNavegador } = await import('./analise/analisar.js');
    const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : null; };
    const todos = (nome) => args.flatMap((a, i) => (a === nome && args[i + 1] ? [args[i + 1]] : []));
    const w = await ws();
    // Prints que o Gabriel tirou (perfil e busca no Google) e o que ele viu à mão viram prova no diagnóstico.
    for (const tipo of ['perfil', 'busca']) if (valor(`--${tipo}`)) guardarProva(w, args[0], tipo, valor(`--${tipo}`));
    const novasNotas = Object.fromEntries(todos('--nota').map((n) => [n.slice(0, n.indexOf('=')), n.slice(n.indexOf('=') + 1)]));
    const novasMarcas = todos('--marcar');
    if (Object.keys(novasNotas).length || novasMarcas.length) {
      const lead = w.leads.obter(args[0]);
      const d = lead.diagnostico || {};
      w.leads.atualizar(args[0], { diagnostico: { ...d, marcados: [...new Set([...(d.marcados || []), ...novasMarcas, ...Object.keys(novasNotas)])], notas: { ...(d.notas || {}), ...novasNotas } } });
    }
    const navegador = await abrirNavegador();
    try {
      const r = await gerarRelatorio(w, args[0], { navegador, perdidos: valor('--perdidos'), ticket: valor('--ticket'), ator: 'claude-code', buscaWeb: !args.includes('--sem-busca-web') });
      console.log(`${args[0]}: diagnóstico com ${r.pontos} ponto(s) em ${r.pdf}`);
    } finally { await navegador.close(); }
  },
  async backup() {
    const destino = args[0] || path.join(process.env.USERPROFILE || '.', 'Documents', `prospeccao-${new Date().toISOString().slice(0, 10)}.backup`);
    const frase = await perguntar('Frase da cópia (10+ caracteres; guarde num lugar seguro): ');
    const r = criarBackup(pastaDados(), destino, frase);
    console.log(`Cópia cifrada criada: ${destino} (${r.arquivos} arquivos).`);
  },
  async restaurar() {
    const [origem, destino] = args;
    if (!origem || !destino) throw new Error('uso: restaurar <arquivo.backup> <pasta-nova>');
    const frase = await perguntar('Frase da cópia: ');
    const r = restaurarBackup(origem, frase, destino);
    console.log(`Restaurado em ${destino} (${r.arquivos} arquivos). Para usar: PROSPECCAO_DADOS="${destino}".`);
  },
  'verificar-segredos'() {
    const preparados = args.includes('--preparados');
    const problemas = verificarRepositorio({ modo: preparados ? 'preparados' : 'rastreados' });
    if (!problemas.length) {
      console.log('Nenhum e-mail, endereço ou token encontrado.');
      return;
    }
    console.error('Bloqueado: dado pessoal ou segredo no código.');
    for (const p of problemas) console.error(`  ${p.arquivo}:${p.linha}  ${p.tipo}  ${p.trecho}`);
    console.error('Mova o dado para Configurações (fica em .dados/, fora do Git). Linha legítima: comentário "segredos:permitir".');
    process.exitCode = 1;
  },
  'instalar-hook'() {
    const comum = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: RAIZ_REPO, encoding: 'utf8' }).trim();
    const pasta = path.resolve(RAIZ_REPO, comum, 'hooks');
    const arquivo = path.join(pasta, 'pre-commit');
    const marca = '# prospeccao: verificar segredos';
    const trecho = `${marca}\nif [ -f tools/prospeccao/cli.js ]; then node tools/prospeccao/cli.js verificar-segredos --preparados || exit 1; fi\n`;
    if (fs.existsSync(arquivo)) {
      const atual = fs.readFileSync(arquivo, 'utf8');
      if (atual.includes(marca)) { console.log('Hook já instalado.'); return; }
      fs.appendFileSync(arquivo, `\n${trecho}`);
    } else {
      fs.mkdirSync(pasta, { recursive: true });
      fs.writeFileSync(arquivo, `#!/bin/sh\n${trecho}`, { mode: 0o755 });
    }
    console.log(`Verificação antes do commit instalada em ${arquivo}.`);
  },
  resumo() {
    console.log(resumoSemanal(ws()));
  },
  pedir() {
    if (!args[0]) throw new Error('uso: pedir <leadId>');
    console.log(pedirAoClaudeCode(ws(), args[0]).instrucao);
  },
  importar() {
    if (!args[0]) throw new Error('uso: importar <leadId>');
    const r = importarDoClaudeCode(ws(), args[0]);
    console.log(`Rascunho ${r.id} importado. Abra o lead na ferramenta para conferir a lista de verificação.`);
  },
  registro() {
    console.log(ws().registro.verificar());
  },
  /**
   * Rodada para o agente agendado. Nunca envia nem agenda nada.
   * Saída 0: feita, já feita neste turno, pausada ou outra rodada em andamento. Saída 1: falhou (ver rodadas.log).
   */
  async rodada() {
    const { executarRodada, textoResumo } = await import('./rodada/rodada.js');
    const w = ws();
    const arquivoLog = path.join(w.pasta, 'rodadas.log');
    const log = (s) => {
      const linha = `${new Date().toISOString()} ${s}`;
      console.log(s);
      fs.appendFileSync(arquivoLog, `${linha}\n`);
    };
    const i = args.indexOf('--maximo');
    const maximo = i >= 0 ? Number(args[i + 1]) : undefined;
    if (maximo !== undefined && !(Number.isInteger(maximo) && maximo >= 1 && maximo <= 25)) throw new Error('--maximo precisa ser um número de 1 a 25');
    const { verificarAvisos } = await import('./pulso/avisos.js');
    // Depois da rodada (deu certo ou não), o Pulso confere se há aviso novo: rodada que falhou é urgência.
    const avisar = () => verificarAvisos(w).then((r) => r.forEach((x) => log(`Aviso (${x.tipo}): ${x.titulo}`))).catch((e) => log(`Avisos: ${e.message}`));
    try {
      const r = await executarRodada(w, { maximo, forcar: args.includes('--forcar'), log });
      if (r.estado === 'ok') log(textoResumo(r.resumo));
      log(`Fim: ${r.estado} (${r.chave}). Nada foi enviado nem agendado.`);
      await avisar();
    } catch (e) {
      log(`FALHOU: ${e.stack || e.message}`);
      await avisar();
      throw new Error(`Rodada falhou: ${e.message} (detalhes em ${arquivoLog})`);
    }
  },
  /** Manda um texto pelos canais do Pulso (Windows e Telegram): avisar <arquivo.md> [título]. Usado pela revisão semanal. */
  /** Imagem de ambiente pela assinatura do ChatGPT (Codex CLI): imagem "<pedido>" <saida.png>. Nunca rosto de pessoa real. */
  async imagem() {
    if (args.length < 2) throw new Error('uso: imagem "<pedido>" <saida.png>');
    const { gerarImagemIA } = await import('./previa/imagem-ia.js');
    console.log(await gerarImagemIA(args[0], args[1]));
  },
  async avisar() {
    if (!args[0]) throw new Error('uso: avisar <arquivo> [título]');
    const texto = fs.readFileSync(args[0], 'utf8').trim();
    const w = await ws();
    const { enviarPorCanais } = await import('./pulso/canais.js');
    const canais = w.config?.()?.avisos?.canais || { windows: true, telegram: true };
    await enviarPorCanais({ titulo: args[1] || 'Revisão semanal', curto: texto.split('\n')[0].slice(0, 120), corpo: texto }, { canais, privado: w.privado(), link: 'http://127.0.0.1:4317/pulso' });
    console.log('aviso enviado');
  },
  /**
   * Caça diária de perfis do Instagram pela Tavily (sem IA). Uma vez por dia útil; --forcar roda de novo, --teste não grava.
   * Avisa no Telegram e no Windows o que entrou em "Conferir à mão", ou que a cota acabou.
   */
  async caca() {
    const { cacarDoDia, textoCaca } = await import('./busca/caca-diaria.js');
    const w = await ws();
    const arquivoLog = path.join(w.pasta, 'caca.log');
    const log = (l) => { const linha = `${new Date().toISOString()} ${l}`; console.log(linha); try { fs.appendFileSync(arquivoLog, `${linha}\n`); } catch { /* sem log */ } };
    const teste = args.includes('--teste');
    const r = await cacarDoDia(w, { forcar: args.includes('--forcar') || teste, gravar: !teste, log });
    log(`Caça: ${r.estado}${r.vistos != null ? `, ${r.vistos} vistos, ${r.aproveitados.length} aproveitados` : ''}${r.erro ? ` (${r.erro})` : ''}`);
    for (const a of r.aproveitados || []) log(`  + @${a.usuario} | ${a.nicho} | ${a.cidade} | ${a.pontos} pts`);
    for (const [m, n] of Object.entries(r.descartes || {})) log(`  - ${n}× ${m}`);
    const texto = textoCaca(r);
    if (texto && !teste) {
      const { enviarPorCanais } = await import('./pulso/canais.js');
      const canais = w.config?.()?.avisos?.canais || { windows: true, telegram: true };
      await enviarPorCanais({ titulo: 'Caça diária', curto: texto.split('\n')[0], corpo: texto }, { canais, privado: w.privado(), link: 'http://127.0.0.1:4317/funil' })
        .catch((e) => log(`Aviso da caça: ${e.message}`));
    }
  },
  /**
   * Caça do exterior (um país por dia útil: seg e qui EUA, ter e sex Portugal, qua Austrália):
   * caca-exterior [--pais US|PT|AU] [--teste] [--forcar]   → --teste só mostra. Nunca envia mensagem a ninguém.
   */
  async 'caca-exterior'() {
    const { cacarExterior } = await import('./busca/caca-exterior.js');
    const w = await ws();
    const i = args.indexOf('--pais');
    const teste = args.includes('--teste');
    const r = await cacarExterior(w, { pais: i >= 0 ? String(args[i + 1] || '').toUpperCase() : null, forcar: args.includes('--forcar') || teste, gravar: !teste, log: console.log });
    console.log(`Caça do exterior: ${r.estado}${r.pais ? ` (${r.pais}${r.trocado ? ', no lugar de Portugal, que rendeu menos de 3 leads em 2 dias' : ''})` : ''}${r.vistos != null ? `, ${r.vistos} vistos, ${r.aproveitados.length} aproveitados` : ''}${r.erro ? ` | ${r.erro}` : ''}`);
    for (const a of r.aproveitados || []) console.log(`  + ${a.id || '(teste)'} | @${a.usuario} | ${a.nicho} | ${a.cidade} | ${a.seguidores ?? '?'} seguidores | post ${a.post} | ${a.prova}`);
    for (const [m, n] of Object.entries(r.descartes || {})) console.log(`  - ${n}× ${m}`);
  },
  /** Pulso: manda o aviso que estiver na hora (manhã, fim do dia, urgências). --teste, --manha ou --fim forçam um. */
  async avisos() {
    const { verificarAvisos } = await import('./pulso/avisos.js');
    const forcar = args.includes('--teste') ? 'teste' : args.includes('--manha') ? 'manha' : args.includes('--fim') ? 'fim' : undefined;
    const r = await verificarAvisos(ws(), { forcar });
    if (!r.length) console.log('Nenhum aviso na hora agora.');
    for (const x of r) console.log(`${x.tipo}: ${x.titulo} · ok: ${x.ok.join(', ') || '—'}${x.erros.length ? ` · falhou: ${x.erros.map((e) => e.erro).join(' · ')}` : ''}`);
  },
  /** Mostra o Pulso no terminal (o mesmo texto do resumo da manhã). */
  async pulso() {
    const { montarPulso } = await import('./pulso/pulso.js');
    const { textoManha } = await import('./pulso/texto.js');
    const t = textoManha(montarPulso(ws()));
    console.log(`${t.titulo}\n\n${t.corpo}`);
  },
  /**
   * Clientes do atendente de WhatsApp (dados no workspace, fora do Git):
   * atendente lista · novo <id> "<Nome>" · numero <id> <numeroId> [wabaId] · token <id> (lê do stdin) · assinar <id>
   * · conferir <id> · ligar <id> · pausar <id> · testar <id> "<msg>" ["<msg>"…] [--hora AAAA-MM-DDTHH:MM]
   * · relatorio <id> [AAAA-MM] · encerrar <id> --confirmar
   */
  async atendente() {
    const cad = await import('./atendente/cadastro.js');
    const { responder, validarRoteiro } = await import('./atendente/roteiro.js');
    const { relatorioDoMes } = await import('./atendente/atendente.js');
    const { VERSAO_GRAPH } = await import('./agente/whatsapp.js');
    const w = ws();
    const [sub, id, ...resto] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--hora');
    const precisa = () => { const c = cad.obter(w, id); if (!c) throw new Error(`Não achei o cliente "${id || ''}". Veja: atendente lista`); return c; };
    const linkBot = async (codigo) => {
      try {
        const r = await fetch(`https://api.telegram.org/bot${w.privado().telegramToken}/getMe`);
        const j = await r.json();
        if (j.ok) return `https://t.me/${j.result.username}?start=${codigo}`;
      } catch { /* sem rede */ }
      return `abra o bot do Telegram e mande: /start ${codigo}`;
    };
    const graph = async (caminho, token, metodo = 'GET') => {
      const r = await fetch(`https://graph.facebook.com/${VERSAO_GRAPH}/${caminho}`, { method: metodo, headers: { Authorization: `Bearer ${token}` } });
      return r.json().catch(() => ({}));
    };
    const pendencias = (c) => [
      ...validarRoteiro(c.roteiro).map((e) => `roteiro: ${e}`),
      ...(c.numeroId ? [] : ['ID do número (atendente numero)']),
      ...(cad.tokenDe(w, c) ? [] : ['token (atendente token)']),
      ...(c.telegramChatId ? [] : ['o dono ligar os avisos no Telegram']),
    ];

    if (!sub || sub === 'lista') {
      const todos = cad.listar(w);
      if (!todos.length) return console.log('Nenhum cliente do atendente ainda. Crie com: atendente novo <id> "<Nome do negócio>"');
      for (const c of todos) console.log(`${c.id} · ${c.nome} · ${c.ativo ? 'LIGADO' : 'pausado'} · número ${c.numeroId || '—'} · avisos ${c.telegramChatId ? 'ok' : 'faltam'}${pendencias(c).length ? ` · falta: ${pendencias(c).join('; ')}` : ''}`);
      return;
    }
    if (sub === 'novo') {
      const c = cad.criar(w, { id, nome: resto.join(' ') });
      console.log(`Cliente "${c.id}" criado (pausado). Roteiro para preencher com o dono: ${path.join(cad.pastaDoCliente(w, c.id), 'config.json')}`);
      console.log(`Link para o dono ligar os avisos no Telegram: ${await linkBot(c.codigoTelegram)}`);
      console.log('Depois: atendente numero <id> <numeroId> · token (se o cliente não compartilhou a conta com o seu usuário do sistema) · assinar · conferir · testar · ligar');
      return;
    }
    if (sub === 'numero') {
      precisa();
      const [numeroId, wabaId = ''] = resto;
      if (!/^\d{6,}$/.test(String(numeroId || ''))) throw new Error('uso: atendente numero <id> <numeroId> [wabaId] (o ID do número fica no WhatsApp Manager → Números de telefone)');
      const dono = cad.listar(w).find((x) => x.numeroId === numeroId && x.id !== id);
      if (dono || numeroId === String(w.privado().agenteNumeroId || '')) throw new Error('Esse ID de número já é seu ou de outro cliente.');
      cad.atualizar(w, id, { numeroId, ...(wabaId ? { wabaId } : {}) });
      return console.log(`Número salvo em "${id}".`);
    }
    if (sub === 'token') {
      precisa();
      if (process.stdin.isTTY) throw new Error('Mande o token pelo stdin, sem aparecer na tela. No PowerShell: Get-Clipboard | node tools/prospeccao/cli.js atendente token <id>');
      let t = ''; for await (const parte of process.stdin) t += parte;
      cad.salvarToken(w, id, t);
      return console.log(`Token de "${id}" guardado no cofre.`);
    }
    if (sub === 'assinar') {
      const c = precisa();
      if (!c.wabaId) throw new Error('Falta o ID da conta do WhatsApp (WABA): atendente numero <id> <numeroId> <wabaId>');
      const j = await graph(`${c.wabaId}/subscribed_apps`, cad.tokenDe(w, c), 'POST');
      return console.log(j.success ? `A conta de "${id}" agora manda as mensagens para o agente.` : `Não deu: ${j.error?.message || JSON.stringify(j)}`);
    }
    if (sub === 'conferir') {
      const c = precisa();
      const token = cad.tokenDe(w, c);
      if (c.numeroId && token) {
        const n = await graph(`${c.numeroId}?fields=display_phone_number,verified_name,status,name_status,platform_type`, token);
        console.log(n.error ? `Número: ${n.error.message}` : `Número: ${n.verified_name} · ${n.status} · ${n.platform_type} · nome ${n.name_status}`);
      }
      if (c.wabaId && token) {
        const a = await graph(`${c.wabaId}/subscribed_apps`, token);
        console.log(a.error ? `Assinatura: ${a.error.message}` : `Assinatura: ${(a.data || []).length ? 'o app recebe as mensagens' : 'falta (atendente assinar)'}`);
      }
      const p = pendencias(c);
      return console.log(p.length ? `Falta: ${p.join('; ')}` : 'Tudo pronto para ligar (atendente ligar).');
    }
    if (sub === 'ligar') {
      const c = precisa();
      const p = pendencias(c);
      if (p.length) throw new Error(`Ainda não dá para ligar. Falta: ${p.join('; ')}`);
      cad.atualizar(w, id, { ativo: true });
      return console.log(`Atendente de "${c.nome}" ligado. O servidor do agente (tarefa do Windows) já atende o número.`);
    }
    if (sub === 'pausar') {
      precisa();
      cad.atualizar(w, id, { ativo: false });
      return console.log(`Atendente de "${id}" pausado: as mensagens só são repassadas ao dono.`);
    }
    if (sub === 'testar') {
      const c = precisa();
      const iHora = args.indexOf('--hora');
      const agora = iHora >= 0 ? Date.parse(`${args[iHora + 1]}:00-03:00`) : Date.now();
      if (!resto.length) throw new Error('uso: atendente testar <id> "<mensagem>" ["<mensagem>"…] [--hora 2026-12-28T23:00]');
      let conversa = { etapa: 'atendendo' };
      for (const texto of resto) {
        const d = responder({ roteiro: c.roteiro, conversa, texto, agora });
        console.log(`\n> ${texto}`);
        for (const e of d.enviar) console.log(`  ${e}`);
        console.log(`  [${d.intencao} · ${d.etapa}${d.avisar !== 'nada' ? ` · avisa o dono (${d.avisar}): ${d.motivo}` : ''}]`);
        conversa = { ...conversa, ...d.estado, etapa: d.etapa, ultimaIntencao: d.intencao, ...(d.etapa === 'com-dono' && conversa.etapa !== 'com-dono' ? { passouEm: new Date(agora).toISOString() } : {}) };
      }
      return;
    }
    if (sub === 'relatorio') {
      const c = precisa();
      const mes = resto[0] || new Date().toISOString().slice(0, 7);
      return console.log(relatorioDoMes(w, c, mes).texto);
    }
    if (sub === 'encerrar') {
      precisa();
      if (!args.includes('--confirmar')) throw new Error(`Isso apaga as conversas e o token de "${id}" (fim do contrato, LGPD). O número continua do cliente. Para confirmar: atendente encerrar ${id} --confirmar`);
      cad.encerrar(w, id);
      return console.log(`"${id}" encerrado: conversas e token apagados. Lembre de tirar o seu acesso da conta da Meta do cliente.`);
    }
    throw new Error('uso: atendente lista | novo | numero | token | assinar | conferir | ligar | pausar | testar | relatorio | encerrar');
  },
  /** Gera agora a folha do dia para o celular (workspace e Drive). A rotina dos avisos já faz isso nos dias úteis. */
  async folha() {
    const { gravarFolha } = await import('./pulso/folha-do-dia.js');
    const r = gravarFolha(ws());
    for (const f of r.locais) console.log(f);
    for (const e of r.erros) console.log(`Erro: ${e}`);
  },
};

if (!comandos[comando]) {
  console.log('Comandos: rodada [--maximo N] [--forcar] · backup [destino] · restaurar <arquivo> <pasta> · verificar-segredos [--preparados] · instalar-hook · resumo · pulso · avisos [--teste|--manha|--fim] · folha · pedir <leadId> · importar <leadId> · registro · atendente <lista|novo|numero|token|assinar|conferir|ligar|pausar|testar|relatorio|encerrar>');
  process.exitCode = comando ? 1 : 0;
} else {
  try {
    await comandos[comando]();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
