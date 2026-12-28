import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Pin } from '../seguranca/pin.js';
import { cssTema } from './layout.js';
import { paginaEntrar, paginaHoje, paginaBuscar, paginaNumeros, paginaRegistro, paginaFase2 } from './paginas.js';
import { paginaLead } from './pagina-lead.js';
import { paginaConfiguracoes } from './pagina-config.js';
import { paginaFunil } from './pagina-funil.js';
import { paginaFilaDia } from './pagina-fila-dia.js';
import { executarBusca, reanalisarLead, conferirInstagram, aprovarLead } from '../busca/buscar.js';
import { gerarPrevia, salvarFotoPrevia } from '../previa/gerar.js';
import { marcarRetorno, marcarAguardando, encerrarRetorno } from '../nucleo/retorno.js';
import { marcarToque, salvarRoteiro, registrarLigacao, concluirConversa } from '../nucleo/sequencia.js';
import { lerPerfil } from '../busca/ler-perfil.js';
import { lerPaginaBiblioteca } from '../busca/anunciantes.js';
import { PONTOS } from '../diagnostico/especialista.js';
import { paginaDiagnostico } from './pagina-diagnostico.js';
import { paginaPulso } from './pagina-pulso.js';
import { paginaCerebro } from './pagina-cerebro.js';
import { paginaConversas } from './pagina-conversas.js';
import { responder as responderCaixa } from '../agente/caixa.js';
import { decidirProposta } from '../cerebro/leitor.js';
import { verificarAvisos } from '../pulso/avisos.js';
import { descobrirConversaTelegram } from '../pulso/canais.js';
import { lerTextoDaImagem, imagemDeDataUrl } from '../nucleo/ocr-windows.js';
import { lerRotacaoTexto, configRodada, migrarRotacao, aprovarProposta, alternarBloco } from '../rodada/rodada.js';
import { validarNumeroProspeccao } from '../regras/whatsapp.js';
import { salvarAnuncio, recalcularNota, anotarGoogle } from '../busca/anuncio.js';
import { aprovar } from '../regras/checklist.js';
import { pausar, retomar, cancelarFila, marcarEnviado, registrarResultado, salvarRegras, conferirProva, confirmarNome } from '../regras/operacoes.js';
import { Supressao } from '../regras/supressao.js';
import { sugerirElogio } from '../escrita/sugerir-elogio.js';
import { pedirIA } from '../escrita/copiloto-ia.js';
import { respostasProprias, salvarResposta, apagarResposta } from '../nucleo/conversa.js';
import { criarRascunhoModelo, anotarElogio, marcarSecretaria, anotarCidade, opcoesElogio, criarRascunhoApi, pedirAoClaudeCode, importarDoClaudeCode, editarRascunho, descartarLead } from '../escrita/rascunhos.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ESTATICO = path.join(AQUI, 'estatico');
export const HOST = '127.0.0.1';

function caminhoFonte() {
  try {
    const req = createRequire(import.meta.url);
    const pkg = req.resolve('@fontsource-variable/manrope/package.json');
    return path.join(path.dirname(pkg), 'files', 'manrope-latin-wght-normal.woff2');
  } catch {
    return null;
  }
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter(([k]) => k).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (c) => {
      tamanho += c.length;
      // Até 8 MB: o print do elogio vem como imagem no formulário (servidor só local, com PIN e CSRF).
      if (tamanho > 8_000_000) { reject(new Error('corpo grande demais')); req.destroy(); }
      else partes.push(c);
    });
    req.on('end', () => resolve(new URLSearchParams(Buffer.concat(partes).toString('utf8'))));
    req.on('error', reject);
  });
}

const CABECALHOS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; style-src-attr 'unsafe-inline'; script-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  // same-origin: o navegador manda Origin real nos POSTs (com no-referrer ele manda "null").
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
};

/**
 * Servidor local: escuta só em 127.0.0.1, exige PIN, confere Host/Origin e token CSRF em todo POST.
 * @param {{ws:any, porta?:number, buscaFn?:Function, sessaoHoras?:number}} opcoes
 */
export function criarServidor({ ws, porta = 4317, buscaFn = executarBusca, sessaoHoras = 12, ocrFn = lerTextoDaImagem, avisosFn = verificarAvisos, telegramFn = descobrirConversaTelegram, buscarWhatsapp = fetch }) {
  // Workspace antigo: limpeza residencial sai da rotação e a proposta nova fica aguardando aprovação.
  migrarRotacao(ws);
  const pin = new Pin(ws.pasta, ws.relogio);
  const sessoes = new Map();
  const jobs = new Map();
  const fonte = caminhoFonte();
  let portaReal = porta;

  const hostsOk = () => new Set([`${HOST}:${portaReal}`, `localhost:${portaReal}`]);

  function sessaoDe(req) {
    const id = cookies(req).sessao;
    const s = id && sessoes.get(id);
    if (!s) return null;
    if (Date.now() - s.ultimo > sessaoHoras * 3600000) { sessoes.delete(id); return null; }
    s.ultimo = Date.now();
    return s;
  }

  function enviar(res, status, corpo, tipo = 'text/html; charset=utf-8', extra = {}) {
    res.writeHead(status, { ...CABECALHOS, 'Content-Type': tipo, ...extra });
    res.end(corpo);
  }
  const redirecionar = (res, para, extra = {}) => { res.writeHead(303, { ...CABECALHOS, Location: para, ...extra }); res.end(); };

  function novaSessao(res, destino = '/') {
    const id = crypto.randomBytes(32).toString('hex');
    sessoes.set(id, { id, csrf: crypto.randomBytes(24).toString('hex'), ultimo: Date.now() });
    redirecionar(res, destino, { 'Set-Cookie': `sessao=${id}; HttpOnly; SameSite=Strict; Path=/` });
  }

  function servirEstatico(res, nome) {
    if (nome === 'tema.css') return enviar(res, 200, cssTema(ws.config()), 'text/css; charset=utf-8');
    if (nome === 'manrope.woff2') {
      if (!fonte || !fs.existsSync(fonte)) return enviar(res, 404, '', 'text/plain');
      return enviar(res, 200, fs.readFileSync(fonte), 'font/woff2', { 'Cache-Control': 'max-age=86400' });
    }
    const tipos = { 'estilo.css': 'text/css; charset=utf-8', 'app.js': 'text/javascript; charset=utf-8', 'copiloto.js': 'text/javascript; charset=utf-8' };
    if (!tipos[nome]) return enviar(res, 404, 'não encontrado', 'text/plain');
    return enviar(res, 200, fs.readFileSync(path.join(ESTATICO, nome)), tipos[nome]);
  }

  function servirCaptura(res, leadId, arquivo) {
    if (!/^lead_[a-z0-9]+$/.test(leadId) || !/^[a-z0-9-]+\.png$/.test(arquivo)) return enviar(res, 404, '', 'text/plain');
    const alvo = path.join(ws.pastaCapturas, leadId, arquivo);
    if (!alvo.startsWith(ws.pastaCapturas) || !fs.existsSync(alvo)) return enviar(res, 404, '', 'text/plain');
    return enviar(res, 200, fs.readFileSync(alvo), 'image/png', { 'Cache-Control': 'private, max-age=3600' });
  }

  function iniciarBusca(pedido) {
    const id = crypto.randomBytes(6).toString('hex');
    jobs.set(id, { etapa: 'inicio', texto: 'Começando', atual: 0, total: 0 });
    buscaFn(ws, pedido, { progresso: (p) => jobs.set(id, { ...jobs.get(id), ...p }) })
      .catch((e) => jobs.set(id, { etapa: 'erro', texto: `Erro: ${e.message}` }));
    return id;
  }

  async function tratar(req, res) {
    const host = req.headers.host || '';
    if (!hostsOk().has(host)) return enviar(res, 421, 'Host não permitido', 'text/plain');
    const url = new URL(req.url, `http://${host}`);
    const rota = url.pathname;
    const tema = ['claro', 'escuro'].includes(cookies(req).tema) ? cookies(req).tema : 'auto';

    if (req.method === 'GET' && rota.startsWith('/estatico/')) return servirEstatico(res, rota.slice('/estatico/'.length));

    if (req.method === 'POST') {
      const origem = req.headers.origin;
      if (origem && origem !== `http://${host}`) return enviar(res, 403, 'Origem não permitida', 'text/plain');
    }

    // Entrar / criar PIN (sem sessão)
    if (rota === '/entrar' || rota === '/pin/criar') {
      const config = ws.config();
      if (req.method === 'GET') return enviar(res, 200, String(paginaEntrar({ config, definido: pin.definido(), tema })));
      const corpo = await lerCorpo(req);
      if (rota === '/pin/criar') {
        if (pin.definido()) return redirecionar(res, '/entrar');
        if (corpo.get('pin') !== corpo.get('pin2')) return enviar(res, 400, String(paginaEntrar({ config, definido: false, erro: 'Os PINs não conferem.', tema })));
        try { pin.definir(corpo.get('pin')); } catch (e) { return enviar(res, 400, String(paginaEntrar({ config, definido: false, erro: e.message, tema }))); }
        ws.registro.anotar({ acao: 'pin-criado', regra: 'seguranca', ator: 'usuario' });
        return novaSessao(res);
      }
      const r = pin.conferir(corpo.get('pin'));
      if (r.ok) return novaSessao(res);
      ws.registro.anotar({ acao: 'pin-errado', regra: 'seguranca', ator: 'desconhecido', detalhe: { motivo: r.motivo } });
      const erro = r.motivo === 'bloqueado' ? `Muitas tentativas. Tente de novo em ${Math.ceil((r.esperarMs || 300000) / 60000)} min.` : r.motivo === 'sem-pin' ? 'Crie um PIN primeiro.' : 'PIN errado.';
      return enviar(res, 401, String(paginaEntrar({ config, definido: pin.definido(), erro, tema })));
    }

    const sessao = sessaoDe(req);
    if (!sessao) {
      if (rota.startsWith('/api/')) return enviar(res, 401, '{"erro":"sem sessão"}', 'application/json');
      return redirecionar(res, pin.definido() ? '/entrar' : '/pin/criar');
    }
    const ctx = { ws, sessao, tema };

    if (req.method === 'GET') {
      let m;
      if (rota === '/') return enviar(res, 200, String(paginaHoje(ctx)));
      if (rota === '/buscar') return enviar(res, 200, String(paginaBuscar(ctx, { job: url.searchParams.get('job'), buscaId: url.searchParams.get('busca') })));
      if (rota === '/numeros') return enviar(res, 200, String(paginaNumeros(ctx)));
      if (rota === '/fila-do-dia') return enviar(res, 200, String(paginaFilaDia(ctx)));
      if (rota === '/cerebro') return enviar(res, 200, String(paginaCerebro(ctx, { aviso: url.searchParams.get('ok'), erro: url.searchParams.get('erro') })));
      if (rota === '/pulso') return enviar(res, 200, String(paginaPulso(ctx, { aviso: url.searchParams.get('ok'), erro: url.searchParams.get('erro') })));
      if (rota === '/funil') {
        const q = url.searchParams;
        const filtros = { canal: q.get('canal') || '', nicho: q.get('nicho') || '', cidade: q.get('cidade') || '', idioma: q.get('idioma') || '', precisa: q.get('precisa') === '1' };
        return enviar(res, 200, String(paginaFunil(ctx, filtros)));
      }
      if (rota === '/registro') return enviar(res, 200, String(paginaRegistro(ctx)));
      if (rota === '/configuracoes') return enviar(res, 200, String(paginaConfiguracoes(ctx)));
      if (rota === '/conversas/qr.png') {
        const qr = path.join(ws.pasta, 'agente-web-qr.png');
        return fs.existsSync(qr) ? enviar(res, 200, fs.readFileSync(qr), 'image/png', { 'Cache-Control': 'no-store' }) : enviar(res, 404, '', 'text/plain');
      }
      if (rota === '/conversas') return enviar(res, 200, String(paginaConversas(ctx, { chave: url.searchParams.get('c') || '', aviso: url.searchParams.get('ok'), erro: url.searchParams.get('erro') })));
      if (rota === '/respostas') return enviar(res, 200, String(paginaFase2(ctx, rota.slice(1))));
      if ((m = rota.match(/^\/lead\/([a-z0-9_]+)$/))) {
        const p = paginaLead(ctx, m[1], { editar: url.searchParams.get('editar') === '1', instrucao: url.searchParams.get('instrucao') === '1' ? sessao.ultimaInstrucao : null, erro: url.searchParams.get('erro') });
        return p ? enviar(res, 200, String(p)) : enviar(res, 404, 'Lead não encontrado', 'text/plain');
      }
      if ((m = rota.match(/^\/lead\/([a-z0-9_]+)\/diagnostico$/))) {
        const p = paginaDiagnostico(ctx, m[1], url.searchParams);
        return p ? enviar(res, 200, String(p)) : enviar(res, 404, 'Lead não encontrado', 'text/plain');
      }
      if ((m = rota.match(/^\/capturas\/([^/]+)\/([^/]+)$/))) return servirCaptura(res, m[1], m[2]);
      if ((m = rota.match(/^\/api\/job\/([a-f0-9]+)$/))) return enviar(res, 200, JSON.stringify(jobs.get(m[1]) || { etapa: 'erro', texto: 'busca não encontrada' }), 'application/json');
      return enviar(res, 404, 'Página não encontrada', 'text/plain');
    }

    if (req.method !== 'POST') return enviar(res, 405, '', 'text/plain');
    const corpo = await lerCorpo(req);
    if (corpo.get('_csrf') !== sessao.csrf) return enviar(res, 403, 'Token inválido. Recarregue a página.', 'text/plain');
    const voltar = (para) => redirecionar(res, para);
    const comErro = (leadId, e) => voltar(`/lead/${leadId}?erro=${encodeURIComponent(e.message)}`);
    let m;

    if (rota === '/sair') { sessoes.delete(sessao.id); return redirecionar(res, '/entrar', { 'Set-Cookie': 'sessao=; Max-Age=0; Path=/' }); }
    if (rota === '/tema') {
      const t = corpo.get('tema') === 'escuro' ? 'escuro' : 'claro';
      return redirecionar(res, req.headers.referer && new URL(req.headers.referer).host === host ? new URL(req.headers.referer).pathname : '/', { 'Set-Cookie': `tema=${t}; SameSite=Strict; Path=/; Max-Age=31536000` });
    }
    if (rota === '/pausar') { pausar(ws, 'Pausado por você (Pausar tudo).'); return voltar('/'); }
    if (rota === '/retomar') { retomar(ws); return voltar('/'); }
    if (rota === '/buscar') {
      const pedido = {
        nicho: (corpo.get('nicho') || '').trim(), cidade: (corpo.get('cidade') || '').trim(), regiao: (corpo.get('regiao') || '').trim(),
        pais: corpo.get('pais') || 'US', idioma: corpo.get('idioma') || 'en', fontes: corpo.getAll('fontes'), canal: corpo.get('canal') === 'whatsapp' ? 'whatsapp' : 'email',
        urls: corpo.get('urls') || '', anuncios: corpo.get('anuncios') || '', expertiseUrl: (corpo.get('expertiseUrl') || '').trim() || undefined,
        maximo: Math.min(25, Math.max(1, Number(corpo.get('maximo')) || 10)),
      };
      if (!pedido.nicho || !pedido.cidade) return voltar('/buscar');
      return voltar(`/buscar?job=${iniciarBusca(pedido)}`);
    }
    if (rota === '/configuracoes/regras') {
      try {
        salvarRegras(ws, {
          limiteDiario: corpo.get('limiteDiario'), ensaio: corpo.get('ensaio') === '1', paisesLiberados: corpo.getAll('paises'),
          janelaEnvio: { inicio: corpo.get('janelaInicio'), fim: corpo.get('janelaFim') },
          horarioSilencio: { inicio: corpo.get('silencioInicio'), fim: corpo.get('silencioFim') },
          limiteDiarioWhatsapp: corpo.get('limiteDiarioWhatsapp') ?? undefined, paisesLiberadosWhatsapp: corpo.getAll('paisesWhatsapp'),
        });
        return voltar('/configuracoes');
      } catch (e) { return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: e.message }))); }
    }
    if (rota === '/configuracoes/rodada') {
      try {
        const rotacao = lerRotacaoTexto(corpo.get('rotacao') || '');
        if (!rotacao.length) throw new Error('A rotação precisa de pelo menos uma linha.');
        const maximo = Number(corpo.get('maximo'));
        if (!Number.isInteger(maximo) || maximo < 1 || maximo > 25) throw new Error('Máximo de sites por rodada: de 1 a 25.');
        ws.alterarConfig((c) => {
          const atual = configRodada(c);
          // Itens de bloco desligado (ex.: capitais) não aparecem no texto e são mantidos; o bloco de cada linha igual também.
          const chave = (x) => `${x.nicho}|${x.cidade}|${x.pais}|${x.canal}`.toLowerCase();
          const blocoDe = new Map(atual.rotacao.map((x) => [chave(x), x.bloco || null]));
          const ativos = rotacao.map((x) => ({ ...x, bloco: blocoDe.get(chave(x)) || null, ativo: true }));
          c.rodada = { ...(c.rodada || {}), versao: atual.versao, rotacao: [...ativos, ...atual.rotacao.filter((x) => x.ativo === false)], maximo, proximo: atual.proximo % rotacao.length };
        });
        ws.registro.anotar({ acao: 'rotacao-alterada', regra: 'configuracoes', ator: 'usuario', detalhe: { itens: rotacao.length, maximo } });
        return voltar('/configuracoes#rodada');
      } catch (e) { return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: e.message }))); }
    }
    if (rota === '/configuracoes/rodada/aprovar') {
      try { aprovarProposta(ws, 'usuario'); return voltar('/configuracoes#rodada'); } catch (e) { return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: e.message }))); }
    }
    if (rota === '/configuracoes/rodada/bloco') {
      try { alternarBloco(ws, corpo.get('bloco'), corpo.get('ativo') === '1', 'usuario'); return voltar('/configuracoes#rodada'); } catch (e) { return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: e.message }))); }
    }
    if (rota === '/configuracoes/privado') {
      // Número de prospecção: celular brasileiro com 9 dígitos, nunca o principal. Vazio = não muda.
      const bruto = (corpo.get('numeroProspeccao') || '').trim();
      let numeroProspeccao;
      if (bruto) {
        const v = validarNumeroProspeccao(bruto);
        if (!v.ok) return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: `Número de prospecção: ${v.erro}` })));
        numeroProspeccao = v.numero;
      }
      const tavilyChave = (corpo.get('tavilyChave') || '').trim();
      if (tavilyChave && !/^tvly-[\w-]{10,}$/.test(tavilyChave)) return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: 'Chave da Tavily: começa com "tvly-" (copie inteira do painel da Tavily).' })));
      const youtubeChave = (corpo.get('youtubeChave') || '').trim();
      if (youtubeChave && !/^AIza[\w-]{30,}$/.test(youtubeChave)) return enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: 'Chave do YouTube: começa com "AIza" (copie inteira do Google Cloud).' })));
      ws.salvarPrivado({ emailRemetente: (corpo.get('emailRemetente') || '').trim(), enderecoPostal: (corpo.get('enderecoPostal') || '').replace(/\s*\n\s*/g, ', ').trim(), ...(numeroProspeccao ? { numeroProspeccao } : {}), ...(tavilyChave ? { tavilyChave } : {}), ...(youtubeChave ? { youtubeChave } : {}) });
      ws.registro.anotar({ acao: 'assinatura-alterada', regra: 'configuracoes', ator: 'usuario' });
      return voltar('/configuracoes#assinatura');
    }
    if (rota === '/configuracoes/agente') {
      // Agente que responde (22/12/2026): token e chave secreta só entram se preenchidos (vazio mantém).
      const token = (corpo.get('agenteToken') || '').trim();
      const segredo = (corpo.get('agenteAppSecret') || '').trim();
      const numeroId = (corpo.get('agenteNumeroId') || '').replace(/\D/g, '');
      const teste = (corpo.get('agenteTesteNumero') || '').replace(/\D/g, '');
      const testeLead = (corpo.get('agenteTesteLead') || '').trim();
      const erro = (m) => enviar(res, 400, String(paginaConfiguracoes(ctx, { erro: m })));
      if (token && !/^EAA[\w-]{40,}$/.test(token)) return erro('Token da Meta: começa com "EAA" e é bem longo. Copie inteiro, sem espaços.');
      if (segredo && !/^[a-f0-9]{32}$/i.test(segredo)) return erro('Chave secreta do app: são 32 letras e números (Configurações do app → Básico).');
      if (testeLead && !ws.leads.obter(testeLead)) return erro(`Lead do teste não encontrado: ${testeLead}`);
      ws.salvarPrivado({ ...(token ? { agenteToken: token } : {}), ...(segredo ? { agenteAppSecret: segredo } : {}), agenteNumeroId: numeroId, agenteTesteNumero: teste, agenteTesteLead: testeLead });
      ws.registro.anotar({ acao: 'agente-configurado', regra: 'configuracoes', ator: 'usuario' });
      return voltar('/configuracoes#agente');
    }
    if (rota === '/cerebro/proposta') {
      try { const p = decidirProposta(ws, String(corpo.get('id') || ''), String(corpo.get('decisao') || '')); return redirecionar(res, '/cerebro?ok=' + encodeURIComponent(p.decisao === 'aprovada' ? 'Proposta aprovada. A memória muda na próxima sessão com o Claude.' : 'Proposta recusada.')); }
      catch (e) { return redirecionar(res, '/cerebro?erro=' + encodeURIComponent(e.message)); }
    }
    if (rota === '/conversas/responder') {
      // A resposta sai pelo número da Meta (o chip do agente), só texto e só dentro das 24 horas.
      const chave = String(corpo.get('c') || '');
      const ir = (k, t) => voltar(`/conversas?c=${encodeURIComponent(chave)}&${k}=${encodeURIComponent(t)}`);
      try { await responderCaixa(ws, chave, String(corpo.get('texto') || ''), { buscar: buscarWhatsapp }); return ir('ok', 'Enviado pelo número do agente.'); }
      catch (e) { return ir('erro', e.message); }
    }
    if (rota.startsWith('/pulso/')) {
      const pulso = (chave, texto) => voltar(`/pulso?${chave}=${encodeURIComponent(texto)}#como-avisar`);
      try {
        if (rota === '/pulso/config') {
          const hora = (v, padrao) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : padrao);
          const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
          const canais = new Set(corpo.getAll('canais'));
          ws.alterarConfig((c) => {
            c.avisos = { manha: hora(corpo.get('manha'), '08:30'), fimDoDia: hora(corpo.get('fimDoDia'), '18:00'), diasUteis: corpo.get('diasUteis') === '1', urgencias: corpo.get('urgencias') === '1', canais: { windows: canais.has('windows'), email: canais.has('email'), telegram: canais.has('telegram') } };
            c.metas = { enviosWhatsapp: num(corpo.get('enviosWhatsapp'), 20), perfisConferidos: num(corpo.get('perfisConferidos'), 50), aprovacaoZerada: corpo.get('aprovacaoZerada') === '1' };
          });
          // Segredos: vazio = mantém o que está guardado (cifrado com DPAPI, fora do Git).
          const novo = { avisoEmail: (corpo.get('avisoEmail') || '').trim(), avisoEmailPara: (corpo.get('avisoEmailPara') || '').trim() };
          if ((corpo.get('avisoSenhaApp') || '').trim()) novo.avisoSenhaApp = corpo.get('avisoSenhaApp').replace(/\s+/g, '');
          const token = (corpo.get('telegramToken') || '').trim();
          if (token) {
            if (!/^\d{5,}:[\w-]{20,}$/.test(token)) throw new Error('O token do Telegram tem o formato 123456789:ABC… (copie inteiro do @BotFather).');
            if (token !== ws.privado().telegramToken) { novo.telegramToken = token; novo.telegramChatId = ''; }
          }
          ws.salvarPrivado(novo);
          ws.registro.anotar({ acao: 'avisos-configurados', regra: 'pulso', ator: 'usuario', detalhe: { canais: [...canais] } });
          return pulso('ok', 'Salvo.');
        }
        if (rota === '/pulso/telegram') {
          const r = await telegramFn(ws.privado().telegramToken);
          ws.salvarPrivado({ telegramChatId: r.chatId });
          ws.registro.anotar({ acao: 'telegram-conectado', regra: 'pulso', ator: 'usuario' });
          return pulso('ok', `Telegram conectado${r.nome ? ` (${r.nome})` : ''}. Ligue o canal e use "Enviar um teste agora".`);
        }
        if (rota === '/pulso/enviar') {
          const tipo = ['teste', 'manha', 'fim'].includes(corpo.get('tipo')) ? corpo.get('tipo') : 'teste';
          const r = await avisosFn(ws, { forcar: tipo });
          if (!r.length) return pulso('erro', 'Nenhum canal ligado: marque pelo menos um e salve.');
          const { ok, erros } = r[0];
          if (erros.length) return pulso('erro', `${ok.length ? `Chegou por: ${ok.join(', ')}. ` : ''}Falhou: ${erros.map((e) => e.erro).join(' · ')}`);
          return pulso('ok', `Enviado por: ${ok.join(', ')}.`);
        }
      } catch (e) { return pulso('erro', e.message); }
    }
    if (rota === '/supressao') {
      new Supressao(ws.pasta, ws.relogio).adicionar(corpo.get('valor'), corpo.get('motivo') || 'manual');
      ws.registro.anotar({ acao: 'suprimido', regra: 'quem-disse-no-nunca-mais', ator: 'usuario' });
      return voltar('/configuracoes');
    }
    if (rota === '/api/ler-biblioteca') {
      // Lê a página da Biblioteca que o Gabriel copiou no navegador dele. Não abre nada do Meta e não salva nada.
      const json = (status, dados) => enviar(res, status, JSON.stringify(dados), 'application/json; charset=utf-8');
      const r = lerPaginaBiblioteca((corpo.get('texto') || '').slice(0, 400000));
      if (!r.anuncios) return json(400, { erro: 'Não achei anúncios no que foi colado: abra a busca da Biblioteca, espere os anúncios aparecerem e copie a página inteira (Ctrl+A, Ctrl+C).' });
      return json(200, r);
    }
    if (rota === '/api/ler-perfil') {
      // Lê o que o Gabriel colou (texto do perfil ou print). Não salva nada: só devolve os campos para ele conferir.
      const json = (status, dados) => enviar(res, status, JSON.stringify(dados), 'application/json; charset=utf-8');
      try {
        const lead = ws.leads.obter(corpo.get('lead') || '');
        let texto = (corpo.get('texto') || '').slice(0, 20000);
        let origem = 'texto';
        if (!texto.trim() && corpo.get('print')) {
          texto = await ocrFn(imagemDeDataUrl(corpo.get('print')), { pastaTemp: path.join(ws.pasta, 'tmp') });
          origem = 'print';
        }
        const r = lerPerfil(texto, { usuario: lead?.instagram?.usuario || '', origem, hoje: new Date(ws.relogio ? ws.relogio() : Date.now()) });
        return json(200, { ...r, origem, texto: texto.slice(0, 4000) });
      } catch (e) { return json(400, { erro: e.message }); }
    }
    if (rota === '/api/sugerir-elogio') {
      // Lê o print do elogio (OCR do Windows) e devolve as opções que o texto sustenta. Não salva nada.
      const json = (status, dados) => enviar(res, status, JSON.stringify(dados), 'application/json; charset=utf-8');
      try {
        const lead = ws.leads.obter(corpo.get('lead') || '');
        if (!lead) return json(404, { erro: 'Lead não encontrado.' });
        if (!corpo.get('print')) return json(400, { erro: 'Cole um print primeiro.' });
        const texto = await ocrFn(imagemDeDataUrl(corpo.get('print')), { pastaTemp: path.join(ws.pasta, 'tmp') });
        const opcoes = opcoesElogio(ws.textos(), lead)?.opcoes || {};
        const sugestoes = sugerirElogio(texto, { hoje: new Date(ws.relogio ? ws.relogio() : Date.now()), opcoes });
        return json(200, { sugestoes: sugestoes.map((s) => ({ ...s, rotulo: opcoes[s.chave].rotulo })), lido: Boolean(texto.trim()) });
      } catch (e) { return json(400, { erro: e.message }); }
    }
    if ((m = rota.match(/^\/lead\/([a-z0-9_]+)\/diagnostico$/))) {
      // Só os pontos que existem no catálogo e que você marca à mão.
      const lead = ws.leads.obter(m[1]);
      if (!lead) return enviar(res, 404, '', 'text/plain');
      const validos = new Set(PONTOS.filter((p) => p.deteccao === 'manual').map((p) => p.id));
      const marcados = corpo.getAll('marcados').filter((x) => validos.has(x));
      ws.leads.atualizar(lead.id, { diagnostico: { ...(lead.diagnostico || {}), marcados, atualizadoEm: new Date(ws.relogio()).toISOString() } });
      ws.registro.anotar({ acao: 'diagnostico-marcado', regra: 'conferencia-manual', ator: 'usuario', alvo: lead.id, detalhe: { marcados } });
      return voltar(`/lead/${lead.id}/diagnostico`);
    }
    if (rota === '/api/copiloto') {
      // A IA do copiloto: só quando o Gabriel aperta o botão; usa o Claude Code logado neste computador.
      const json = (status, dados) => enviar(res, status, JSON.stringify(dados), 'application/json; charset=utf-8');
      try {
        const lead = ws.leads.obter(corpo.get('lead') || '');
        if (!lead) return json(404, { erro: 'Lead não encontrado.' });
        const texto = await pedirIA({ ws, lead, etapa: corpo.get('etapa') || 'qualquer', disse: corpo.get('disse'), contexto: corpo.get('contexto'), proprias: respostasProprias(ws) });
        return json(200, { texto });
      } catch (e) { return json(400, { erro: e.message }); }
    }
    if (rota === '/conversa/resposta' || rota === '/conversa/resposta/apagar') {
      const leadVolta = ws.leads.obter(corpo.get('lead') || '');
      const destino = leadVolta ? `/lead/${leadVolta.id}#copiloto` : '/';
      try {
        if (rota === '/conversa/resposta') salvarResposta(ws, { etapa: corpo.get('etapa'), quando: corpo.get('quando'), fala: corpo.get('fala'), palavras: corpo.get('palavras') || '' });
        else apagarResposta(ws, corpo.get('id') || '');
        return voltar(destino);
      } catch (e) { return voltar(leadVolta ? `/lead/${leadVolta.id}?erro=${encodeURIComponent(e.message)}#copiloto` : '/'); }
    }
    if ((m = rota.match(/^\/prova\/([a-z0-9_]+)\/conferir$/))) {
      const p = ws.provas.obter(m[1]);
      if (!p) return enviar(res, 404, '', 'text/plain');
      conferirProva(ws, p.id, corpo.get('conferida') === '1');
      return voltar(`/lead/${p.leadId}#${p.id}`);
    }
    if ((m = rota.match(/^\/lead\/([a-z0-9_]+)\/(rascunho|pedir-claude|importar-claude|api|descartar|resultado|anuncios|anuncio|nome|reanalisar|instagram|elogio|secretaria|cidade|previa|toque|retorno|google|roteiro|ligacao|conversa-feita|aprovar-lead)$/))) {
      const [, id, acao] = m;
      try {
        // Vindo da Fila do dia ou do Funil, volta para lá.
        const retorno = ['/funil', '/fila-do-dia'].includes(corpo.get('voltar')) ? corpo.get('voltar') : null;
        if (acao === 'cidade') { anotarCidade(ws, id, corpo.get('cidade')); return voltar(retorno || `/lead/${id}`); }
        if (acao === 'google') { anotarGoogle(ws, id, { avaliacoes: corpo.get('avaliacoes') || '', nota: corpo.get('nota') || '' }); return voltar(`/lead/${id}`); }
        if (acao === 'roteiro') { salvarRoteiro(ws, id, { secretariaNome: corpo.get('secretariaNome'), dor: corpo.get('dor'), audio: corpo.get('audio'), ligacao: corpo.get('ligacao'), telefone: corpo.get('telefone') || '' }); return voltar(`/lead/${id}#roteiro`); }
        if (acao === 'ligacao') { registrarLigacao(ws, id, { resultado: corpo.get('resultado'), quando: corpo.get('quando') || '', nota: corpo.get('nota') || '' }); return voltar(retorno || `/lead/${id}#roteiro`); }
        if (acao === 'conversa-feita') { concluirConversa(ws, id); return voltar(retorno || `/lead/${id}#t-res`); }
        if (acao === 'retorno') {
          const op = corpo.get('op');
          if (op === 'feito' || op === 'pular') marcarRetorno(ws, id, { pulado: op === 'pular' });
          else if (op === 'aguardando') marcarAguardando(ws, id, corpo.get('etapa'));
          else if (op === 'encerrar') encerrarRetorno(ws, id, { motivo: corpo.get('motivo') || '' });
          else throw new Error('Ação de retorno desconhecida.');
          return voltar(retorno || `/lead/${id}`);
        }
        if (acao === 'toque') { marcarToque(ws, id, corpo.get('tipo'), { pulado: corpo.get('pulado') === '1' }); return voltar(retorno || `/lead/${id}`); }
        if (acao === 'previa') {
          if (corpo.get('foto')) salvarFotoPrevia(ws, id, corpo.get('foto'));
          const frase = (corpo.get('frase') || '').trim().slice(0, 90);
          if (frase || corpo.has('frase')) ws.leads.atualizar(id, { previaFrase: frase });
          await gerarPrevia(ws, id, { ator: 'usuario' });
          return voltar(`/lead/${id}#previa`);
        }
        if (acao === 'secretaria') { marcarSecretaria(ws, id, corpo.get('secretaria') === 'sim'); return voltar(retorno || `/lead/${id}#t-escrever`); }
        if (acao === 'elogio') { anotarElogio(ws, id, corpo.get('elogio'), { opcoes: corpo.getAll('opcoes'), print: corpo.get('print') || '' }); return voltar(retorno || `/lead/${id}#t-escrever`); }
        if (acao === 'aprovar-lead') {
          const r = await aprovarLead(ws, id, { contato: corpo.get('contato') || '', cidade: corpo.get('cidade') || '' });
          return voltar(`/lead/${r.unidoA || id}`);
        }
        if (acao === 'instagram') {
          const r = await conferirInstagram(ws, id, { linkBio: corpo.get('linkBio'), ultimaPublicacao: corpo.get('ultimaPublicacao'), seguidores: corpo.get('seguidores'), publicacoes: corpo.get('publicacoes') || '', bioTemAgendar: corpo.get('bioTemAgendar'), bioTexto: corpo.get('bioTexto'), cidade: corpo.get('cidade') || '', whatsappNumero: corpo.get('whatsappNumero') || '', siteFinal: corpo.get('siteFinal') || '', siteForaDoAr: corpo.get('siteForaDoAr') === 'sim' ? 'sim' : '', erroSite: corpo.get('erroSite') || '' });
          return voltar(`/lead/${r.unidoA || id}`);
        }
        if (acao === 'reanalisar') await reanalisarLead(ws, id);
        if (acao === 'nome') confirmarNome(ws, id, corpo.get('empresa'));
        if (acao === 'rascunho') { criarRascunhoModelo(ws, id); if (retorno) return voltar(retorno); }
        if (acao === 'api') await criarRascunhoApi(ws, id);
        if (acao === 'pedir-claude') { sessao.ultimaInstrucao = pedirAoClaudeCode(ws, id).instrucao; return voltar(`/lead/${id}?instrucao=1`); }
        if (acao === 'importar-claude') importarDoClaudeCode(ws, id);
        if (acao === 'descartar') { descartarLead(ws, id, corpo.get('motivo')); return voltar(retorno || '/fila-do-dia'); }
        if (acao === 'resultado') registrarResultado(ws, id, corpo.get('tipo'), corpo.get('nota') || '');
        if (acao === 'anuncios') {
          const lead = ws.leads.obter(id);
          const valor = ['sim', 'nao', 'nao-conferido'].includes(corpo.get('anunciaGoogle')) ? corpo.get('anunciaGoogle') : 'nao-conferido';
          ws.leads.atualizar(id, { sinais: { ...lead.sinais, anunciaGoogle: valor } });
          recalcularNota(ws, id);
          ws.registro.anotar({ acao: 'sinal-anuncios', regra: 'conferencia-manual', ator: 'usuario', alvo: id, detalhe: { valor } });
        }
        if (acao === 'anuncio') {
          salvarAnuncio(ws, id, { plataforma: corpo.get('plataforma') || '', destino: corpo.get('destino'), fonte: (corpo.get('fonte') || '').trim() });
          return voltar(`/lead/${id}#anuncio`);
        }
        return voltar(`/lead/${id}`);
      } catch (e) { return comErro(id, e); }
    }
    if ((m = rota.match(/^\/rascunho\/([a-z0-9_]+)\/(aprovar|editar)$/))) {
      const [, id, acao] = m;
      const r = ws.rascunhos.obter(id);
      if (!r) return enviar(res, 404, '', 'text/plain');
      try {
        if (acao === 'aprovar') {
          aprovar(ws, id, 'usuario');
          // Vindo do Funil, volta para o Funil (o servidor conferiu a lista de verificação de novo).
          if (['/funil', '/fila-do-dia'].includes(corpo.get('voltar'))) return voltar(corpo.get('voltar'));
        }
        if (acao === 'editar') {
          const total = Number(corpo.get('total')) || 0;
          const frases = [];
          for (let i = 0; i < total; i += 1) {
            frases.push({ texto: (corpo.get(`texto-${i}`) || '').trim(), tipo: corpo.get(`tipo-${i}`), paragrafo: Number(corpo.get(`paragrafo-${i}`)) || 0, provaIds: corpo.getAll(`prova-${i}`) });
          }
          // Frase apagada sai do rascunho; a versão anterior fica guardada.
          editarRascunho(ws, id, { assunto: (corpo.get('assunto') || '').trim(), frases: frases.filter((f) => f.texto) });
        }
        return voltar(`/lead/${r.leadId}`);
      } catch (e) { return comErro(r.leadId, e); }
    }
    if ((m = rota.match(/^\/fila\/([a-z0-9_]+)\/(cancelar|enviado)$/))) {
      const item = ws.fila.obter(m[1]);
      if (!item) return enviar(res, 404, '', 'text/plain');
      try {
        if (m[2] === 'cancelar') cancelarFila(ws, m[1]);
        else marcarEnviado(ws, m[1]);
        if (corpo.get('voltar') === '/fila-do-dia') return voltar('/fila-do-dia');
        return voltar(`/lead/${item.leadId}`);
      } catch (e) { return comErro(item.leadId, e); }
    }
    return enviar(res, 404, '', 'text/plain');
  }

  const servidor = http.createServer((req, res) => {
    tratar(req, res).catch((e) => {
      console.error(e);
      if (!res.headersSent) enviar(res, 500, `Erro: ${e.message}`, 'text/plain');
    });
  });

  return {
    servidor,
    /** Sempre 127.0.0.1: a interface não aparece na rede. */
    iniciar: () => new Promise((resolve, reject) => {
      servidor.once('error', reject);
      servidor.listen(porta, HOST, () => {
        portaReal = servidor.address().port;
        resolve({ endereco: servidor.address().address, porta: portaReal, url: `http://${HOST}:${portaReal}/` });
      });
    }),
    parar: () => new Promise((resolve) => servidor.close(resolve)),
  };
}
