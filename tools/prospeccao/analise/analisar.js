import fs from 'node:fs';
import path from 'node:path';
import { chromeExecutavel } from '../nucleo/caminhos.js';
import { medirPagina } from './medir.js';
import { interpretar } from './achados.js';

export const TELAS = {
  pc: { viewport: { width: 1366, height: 768 }, isMobile: false, hasTouch: false },
  celular: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const AGENTE = {
  pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  celular: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};

export async function abrirNavegador() {
  const { chromium } = await import('playwright-core');
  return chromium.launch({ executablePath: chromeExecutavel(), headless: true });
}

async function medirEm(navegador, url, tela, pastaCapturas, prefixo) {
  const ctx = await navegador.newContext({ ...TELAS[tela], userAgent: AGENTE[tela], locale: 'en-US', serviceWorkers: 'block' });
  const pagina = await ctx.newPage();
  try {
    const resp = await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!resp || resp.status() >= 400) throw new Error(`HTTP ${resp ? resp.status() : 'sem resposta'}`);
    await pagina.waitForLoadState('load', { timeout: 10000 }).catch(() => {});
    await pagina.waitForTimeout(800);
    const medicoes = await pagina.evaluate(medirPagina);
    const capturas = [];
    if (pastaCapturas) {
      fs.mkdirSync(pastaCapturas, { recursive: true });
      const tela1 = `${prefixo}-${tela}-tela.png`;
      await pagina.screenshot({ path: path.join(pastaCapturas, tela1), fullPage: false });
      capturas.push({ arquivo: tela1, tela, tipo: 'primeira-tela' });
      if (tela === 'celular') {
        const longa = `${prefixo}-${tela}-pagina.png`;
        const altura = Math.min(medicoes.alturaPagina, 4000);
        await pagina.screenshot({ path: path.join(pastaCapturas, longa), clip: { x: 0, y: 0, width: medicoes.larguraTela, height: altura }, fullPage: true });
        capturas.push({ arquivo: longa, tela, tipo: 'pagina-ate-4000px' });
      }
    }
    // Sem e-mail na inicial: tenta a página de contato do mesmo site.
    if (!medicoes.emails.length && medicoes.linksContato.length && tela === 'celular') {
      for (const link of medicoes.linksContato.slice(0, 2)) {
        try {
          await pagina.goto(link, { waitUntil: 'domcontentloaded', timeout: 20000 });
          const extra = await pagina.evaluate(medirPagina);
          if (extra.emails.length) {
            medicoes.emails = extra.emails;
            medicoes.emailsOrigem = link;
            break;
          }
        } catch { /* contato não abriu: segue sem e-mail */ }
      }
    }
    return { medicoes, capturas };
  } catch (erro) {
    return { medicoes: { erro: String(erro.message || erro).slice(0, 160) }, capturas: [] };
  } finally {
    await ctx.close();
  }
}

/**
 * Analisa um site no PC (1366x768) e no celular (375x812), com capturas como prova.
 * @returns {Promise<{data:string, url:string, medicoes:{pc:object, celular:object}, capturas:object[], achados:object[], sinais:object, veredito:object}>}
 */
export async function analisarSite(url, { navegador, pastaCapturas, prefixo = 'site', relogio = Date.now } = {}) {
  const proprio = !navegador;
  const nav = navegador || (await abrirNavegador());
  try {
    const celular = await medirEm(nav, url, 'celular', pastaCapturas, prefixo);
    const pc = celular.medicoes.erro ? { medicoes: null, capturas: [] } : await medirEm(nav, url, 'pc', pastaCapturas, prefixo);
    const data = new Date(relogio()).toISOString();
    const interpretacao = interpretar({ celular: celular.medicoes, pc: pc.medicoes }, new Date(relogio()).getFullYear());
    return { data, url, medicoes: { celular: celular.medicoes, pc: pc.medicoes }, capturas: [...celular.capturas, ...pc.capturas], ...interpretacao };
  } finally {
    if (proprio) await nav.close();
  }
}
