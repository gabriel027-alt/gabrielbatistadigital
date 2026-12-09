import fs from 'node:fs';
import path from 'node:path';
import { chromeExecutavel } from '../nucleo/caminhos.js';
import { medirPagina, ctasNoMenu } from './medir.js';
import { interpretar, ALVO_CAPTURA, SEVERIDADE, whatsappPublico } from './achados.js';

export const TELAS = {
  pc: { viewport: { width: 1366, height: 768 }, isMobile: false, hasTouch: false },
  celular: { viewport: { width: 375, height: 812 }, screen: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const AGENTE = {
  pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  celular: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};

export async function abrirNavegador() {
  // Alguns sites nunca terminam de carregar fontes; sem isto a captura espera para sempre.
  process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
  const { chromium } = await import('playwright-core');
  return chromium.launch({ executablePath: chromeExecutavel(), headless: true });
}

/**
 * Espera a página assentar: rede quieta, rola até o fim (carrega o que é preguiçoso e dispara
 * animações de entrada), volta ao topo e espera popups com atraso.
 */
export async function assentar(pagina, esperaFinal = 1500) {
  await pagina.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await pagina.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await pagina.evaluate(async () => {
    const passo = Math.max(300, window.innerHeight * 0.8);
    for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 40; y += passo, i += 1) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  }).catch(() => {});
  await pagina.waitForTimeout(esperaFinal);
  await pagina.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
}

/** Recorte da captura em volta do elemento marcado (prova visual de cada achado). */
async function recortar(pagina, alvo, arquivo, larguraTela) {
  const caixa = await pagina.evaluate((nome) => {
    const el = document.querySelector(`[data-prosp="${nome}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    let fixo = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') fixo = true;
    return { top: r.top + (fixo ? 0 : window.scrollY), height: r.height, fixo };
  }, alvo);
  if (!caixa) return false;
  if (caixa.fixo) {
    await pagina.screenshot({ path: arquivo, fullPage: false });
    return true;
  }
  const y = Math.max(0, Math.round(caixa.top - 80));
  const altura = Math.min(700, Math.max(260, Math.round(caixa.height + 160)));
  await pagina.screenshot({ path: arquivo, fullPage: true, clip: { x: 0, y, width: larguraTela, height: altura } });
  return true;
}

async function medirEm(navegador, url, tela, pastaCapturas, prefixo, ignorarSsl = false) {
  const ctx = await navegador.newContext({ ...TELAS[tela], userAgent: AGENTE[tela], locale: 'en-US', serviceWorkers: 'block', ignoreHTTPSErrors: ignorarSsl });
  const pagina = await ctx.newPage();
  pagina.setDefaultTimeout(20000);
  // Teto por tela: página que trava não segura a busca inteira.
  const teto = setTimeout(() => ctx.close().catch(() => {}), 120000);
  try {
    const resp = await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!resp || resp.status() >= 400) throw new Error(`HTTP ${resp ? resp.status() : 'sem resposta'}`);
    await assentar(pagina);
    let medicoes = await pagina.evaluate(medirPagina);
    // "Não existe" exige confirmação: sem botão nem formulário, espera mais e mede de novo.
    if (!medicoes.ctas.length && !medicoes.campos.length) {
      await assentar(pagina, 4000);
      medicoes = await pagina.evaluate(medirPagina);
      medicoes.remedido = true;
    }
    const capturas = [];
    const recortes = {};
    if (pastaCapturas) {
      fs.mkdirSync(pastaCapturas, { recursive: true });
      // Captura que falha não derruba a análise: a medição continua valendo, só sem aquela imagem.
      const capturar = (opcoes) => pagina.screenshot({ timeout: 20000, ...opcoes }).then(() => true, () => false);
      const tela1 = `${prefixo}-${tela}-tela.png`;
      if (await capturar({ path: path.join(pastaCapturas, tela1), fullPage: false })) capturas.push({ arquivo: tela1, tela, tipo: 'primeira-tela' });
      if (tela === 'celular') {
        const longa = `${prefixo}-${tela}-pagina.png`;
        const altura = Math.min(medicoes.alturaPagina, 4000);
        if (await capturar({ path: path.join(pastaCapturas, longa), clip: { x: 0, y: 0, width: medicoes.larguraTela, height: altura }, fullPage: true })) capturas.push({ arquivo: longa, tela, tipo: 'pagina-ate-4000px' });
        for (const alvo of new Set([...Object.values(ALVO_CAPTURA), 'form', 'whatsapp'])) {
          const nome = `${prefixo}-${tela}-${alvo}.png`;
          if (await recortar(pagina, alvo, path.join(pastaCapturas, nome), medicoes.larguraTela).catch(() => false)) recortes[alvo] = nome;
        }
      }
    }
    const extras = {};
    if (tela === 'celular') medicoes.linksQuebrados = await conferirLinksDePedido(ctx, pagina.url(), medicoes.ctas);
    if (tela === 'celular') {
      // Botão de pedido escondido no menu de celular: abre o menu e procura.
      // Botões de menu comuns: ARIA, WordPress/Divi (.mobile_menu_bar), Bootstrap, Wix/Squarespace (burger).
      const botao = pagina.locator('button[aria-label*="menu" i], [aria-label*="navigation" i][aria-expanded], .menu-toggle, [class*="menu-toggle" i], [class*="nav-toggle" i], .navbar-toggler, .mobile_menu_bar, [class*="hamburger" i], [class*="burger" i], button[aria-controls][aria-expanded="false"]').first();
      if (await botao.isVisible().catch(() => false)) {
        await botao.click({ timeout: 3000 }).catch(() => {});
        await pagina.waitForTimeout(600);
        extras.ctasNoMenu = await pagina.evaluate(ctasNoMenu).catch(() => []);
      }
    }
    // Sem e-mail ou sem WhatsApp na inicial: tenta a página de contato do mesmo site.
    if ((!medicoes.emails.length || !medicoes.whatsapps.length) && medicoes.linksContato.length && tela === 'celular') {
      for (const link of medicoes.linksContato.slice(0, 2)) {
        try {
          await pagina.goto(link, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await pagina.waitForTimeout(800);
          const extra = await pagina.evaluate(medirPagina);
          if (!medicoes.emails.length && extra.emails.length) {
            medicoes.emails = extra.emails;
            medicoes.emailsOrigem = link;
          }
          if (!medicoes.whatsapps.length && extra.whatsapps.length) {
            medicoes.whatsapps = extra.whatsapps.map((w) => ({ ...w, onde: `${w.onde} da página de contato`, pagina: link }));
            if (pastaCapturas) {
              const nome = `${prefixo}-${tela}-whatsapp.png`;
              if (await recortar(pagina, 'whatsapp', path.join(pastaCapturas, nome), extra.larguraTela).catch(() => false)) recortes.whatsapp = nome;
            }
          }
          if (medicoes.emails.length && medicoes.whatsapps.length) break;
        } catch { /* contato não abriu: segue sem */ }
      }
    }
    return { medicoes, capturas, recortes, extras };
  } catch (erro) {
    // Só a primeira linha, sem códigos de cor do terminal nem o "Call log" do Playwright.
    const msg = String(erro.message || erro).split('\n')[0].replace(/\u001b\[\d+m/g, '').replace(/^page\.\w+:\s*/, '');
    return { medicoes: { erro: msg.slice(0, 160) }, capturas: [], recortes: {}, extras: {} };
  } finally {
    clearTimeout(teto);
    await ctx.close().catch(() => {});
  }
}

/** Erro de certificado (o navegador mostraria a tela de aviso). */
export const ERRO_SSL = /ERR_CERT|ERR_SSL|SSL_ERROR|certificate|CERT_/i;

/** Endereços que não são site próprio: link na bio, WhatsApp, rede social. */
export const PLATAFORMAS_SEM_SITE = [
  { re: /(^|\.)linktr\.ee$/i, nome: 'uma página do Linktree', id: 'linktree' },
  { re: /(^|\.)(beacons\.ai|bio\.link|linkbio\.co|campsite\.bio|taplink\.(?:cc|at)|lnk\.bio|pink\.med|linkin\.bio|solo\.to|linkme\.bio|allmylinks\.com)$/i, nome: 'uma página de link na bio', id: 'linkbio' },
  { re: /(^|\.)(wa\.me|api\.whatsapp\.com|whatsapp\.com)$/i, nome: 'um link do WhatsApp', id: 'whatsapp' },
  { re: /(^|\.)instagram\.com$/i, nome: 'o perfil do Instagram', id: 'instagram' },
  { re: /(^|\.)(facebook\.com|fb\.com)$/i, nome: 'a página do Facebook', id: 'facebook' },
];
export function plataformaSemSite(url) {
  try {
    const host = new URL(url).hostname;
    return PLATAFORMAS_SEM_SITE.find((p) => p.re.test(host)) || null;
  } catch { return null; }
}

/**
 * Links de pedido/agendamento que levam a outra página: uma visita simples (GET, como um visitante) a cada um.
 * Só 404 e 410 contam como quebrado; 401/403/429/5xx costumam ser proteção contra robôs e não viram achado.
 */
export async function conferirLinksDePedido(ctx, base, ctas = []) {
  const vistos = new Set();
  const quebrados = [];
  for (const cta of ctas) {
    if (!cta.href || /^(#|tel:|sms:|mailto:|javascript|whatsapp:)/i.test(cta.href)) continue;
    let abs;
    try { abs = new URL(cta.href, base); } catch { continue; }
    if (!/^https?:$/.test(abs.protocol) || /(^|\.)(wa\.me|whatsapp\.com)$/i.test(abs.hostname)) continue;
    abs.hash = '';
    if (abs.href === base.replace(/#.*$/, '') || vistos.has(abs.href)) continue;
    vistos.add(abs.href);
    if (vistos.size > 3) break;
    try {
      const r = await ctx.request.get(abs.href, { timeout: 10000, failOnStatusCode: false, maxRedirects: 5 });
      if ([404, 410].includes(r.status())) quebrados.push({ href: abs.href, texto: cta.texto, status: r.status() });
    } catch { /* sem resposta não prova nada: segue */ }
  }
  return quebrados;
}

/**
 * Analisa um site no PC (1366x768) e no celular (375x812), com capturas como prova.
 * Cada achado leva o recorte da captura que o mostra (`achado.captura`), para conferência humana.
 */
/**
 * Endereços do Meta (WhatsApp, Instagram, Facebook) nunca são abertos por automação: o robots.txt do
 * facebook.com proíbe todos os robôs e os Termos de Coleta Automatizada do Meta exigem autorização (conferido em 03/12/2026).
 * A análise sai do próprio link: "sem site próprio", e o número do wa.me (quando houver), com o lugar de onde veio.
 */
export const META_SEM_VISITA = ['whatsapp', 'instagram', 'facebook'];

export function analiseSemVisita(url, { relogio = Date.now, canal = 'email', whatsapp = null } = {}) {
  const ps = plataformaSemSite(url);
  const whatsapps = [];
  const doLink = /wa\.me\/(\d{10,13})|[?&]phone=(\d{10,13})/.exec(url);
  if (whatsapp) whatsapps.push({ tipo: 'link', ...whatsapp });
  else if (doLink) whatsapps.push({ bruto: doLink[1] || doLink[2], tipo: 'link', onde: 'link wa.me', href: url });
  const celular = { url, titulo: '', emails: [], whatsapps, caracteres: 0, semVisita: true };
  const semSite = { plataforma: ps.nome, id: ps.id, url };
  const interpretacao = interpretar({ celular, pc: null, extras: {}, canal, semSite }, new Date(relogio()).getFullYear());
  return { data: new Date(relogio()).toISOString(), url, canal, semVisita: true, medicoes: { celular, pc: null }, extras: {}, recortes: {}, capturas: [], ...interpretacao };
}

/**
 * Site que não abre para o visitante, conferido à mão pelo Gabriel no navegador dele (ex.: 403 também no Chrome).
 * A ferramenta trata 401/403/429/503 como bloqueio de robô; a conferência humana é o que prova que está fora do ar.
 * Com o WhatsApp público (da bio ou da página de links), o lead pode ser abordado.
 */
export function analiseForaDoAr(url, { relogio = Date.now, canal = 'whatsapp', whatsapp = null, erro = 'não abre' } = {}) {
  const whatsapps = whatsapp ? [{ tipo: 'link', ...whatsapp }] : [];
  const celular = { url, titulo: '', emails: [], whatsapps, caracteres: 0, semVisita: true };
  const achados = [{ codigo: 'site-fora-do-ar', severidade: SEVERIDADE['site-fora-do-ar'], rotulo: `O site ${url.replace(/^https?:\/\//, '').replace(/\/$/, '')} não abre para quem visita (${erro}), conferido à mão no navegador`, valor: { erro, conferidoAMao: true, url } }];
  const contato = canal !== 'whatsapp' || whatsappPublico(celular);
  const veredito = contato ? { abordar: true, motivo: 'site fora do ar (conferido à mão)' } : { abordar: false, motivo: 'site fora do ar e sem WhatsApp público' };
  return { data: new Date(relogio()).toISOString(), url, canal, semVisita: true, medicoes: { celular, pc: null }, extras: {}, recortes: {}, capturas: [], achados, sinais: {}, veredito };
}

export async function analisarSite(url, { navegador, pastaCapturas, prefixo = 'site', relogio = Date.now, canal = 'email', whatsapp = null } = {}) {
  const meta = plataformaSemSite(url);
  if (meta && META_SEM_VISITA.includes(meta.id)) return analiseSemVisita(url, { relogio, canal, whatsapp });
  const proprio = !navegador;
  const nav = navegador || (await abrirNavegador());
  try {
    let celular = await medirEm(nav, url, 'celular', pastaCapturas, prefixo);
    // Certificado inválido: o visitante vê um aviso. Mede assim mesmo (ignorando o aviso) e guarda o erro como prova.
    let ssl = null;
    if (celular.medicoes.erro && ERRO_SSL.test(celular.medicoes.erro)) {
      ssl = { invalido: true, erro: celular.medicoes.erro.replace(/\s+at\s+https?:\S+.*$/, '').slice(0, 120) };
      celular = await medirEm(nav, url, 'celular', pastaCapturas, prefixo, true);
      if (!celular.medicoes.erro) celular.medicoes.ssl = ssl;
    }
    const pc = celular.medicoes.erro ? { medicoes: null, capturas: [] } : await medirEm(nav, url, 'pc', pastaCapturas, prefixo, Boolean(ssl));
    const data = new Date(relogio()).toISOString();
    const ps = plataformaSemSite(url);
    const semSite = ps ? { plataforma: ps.nome, id: ps.id, url } : null;
    const interpretacao = interpretar({ celular: celular.medicoes, pc: pc.medicoes, extras: celular.extras, canal, semSite }, new Date(relogio()).getFullYear());
    const telaCel = celular.capturas.find((c) => c.tipo === 'primeira-tela')?.arquivo || null;
    for (const a of interpretacao.achados) {
      const alvo = a.codigo === 'cta-abaixo-da-dobra' && a.valor?.tipo === 'formulário' ? 'form' : ALVO_CAPTURA[a.codigo];
      a.captura = celular.recortes[alvo] || telaCel;
    }
    return { data, url, canal, medicoes: { celular: celular.medicoes, pc: pc.medicoes }, extras: celular.extras, recortes: celular.recortes, capturas: [...celular.capturas, ...pc.capturas], ...interpretacao };
  } finally {
    if (proprio) await nav.close();
  }
}
