import { html, cru } from './html.js';
import { ROTULO_NIVEL } from '../regras/nivel.js';
import { situacaoLimite } from '../regras/limite.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Versão dos arquivos estáticos (data da última mudança): o navegador não fica com CSS velho. */
const ESTATICO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'estatico');
export const VERSAO = Math.max(...['estilo.css', 'app.js'].map((f) => fs.statSync(path.join(ESTATICO, f)).mtimeMs)).toString(36).slice(0, 8) + Date.now().toString(36).slice(-4);

export const NAV = [
  { href: '/', rotulo: 'Hoje', id: 'hoje' },
  { href: '/cerebro', rotulo: 'Cérebro', id: 'cerebro' },
  { href: '/pulso', rotulo: 'Pulso', id: 'pulso' },
  { href: '/fila-do-dia', rotulo: 'Fila do dia', id: 'fila-dia' },
  { href: '/funil', rotulo: 'Funil', id: 'funil' },
  { href: '/buscar', rotulo: 'Buscar', id: 'buscar' },
  { href: '/conversas', rotulo: 'Conversas', id: 'conversas', fase: 'fase 2' },
  { href: '/respostas', rotulo: 'Respostas', id: 'respostas', fase: 'fase 2' },
  { href: '/numeros', rotulo: 'Números', id: 'numeros' },
  { href: '/registro', rotulo: 'Registro', id: 'registro' },
  { href: '/configuracoes', rotulo: 'Configurações', id: 'configuracoes' },
];

const ICONE_NIVEL = { automatico: '●', aprovacao: '◆', 'so-voce': '■' };

export function seloNivel(nivel) {
  return html`<span class="selo ${nivel}" data-icone="${ICONE_NIVEL[nivel]}">${ROTULO_NIVEL[nivel]}</span>`;
}

/** Selo de estado: rótulo + ícone, nunca só cor. */
export function selo(tipo, rotulo) {
  const icone = { ok: '✓', atencao: '!', erro: '✕', bloqueado: '⊘', neutro: '·', 'so-voce': '■', aprovacao: '◆', automatico: '●' }[tipo] || '·';
  return html`<span class="selo ${tipo}" data-icone="${icone}">${rotulo}</span>`;
}

/** Tokens do workspace viram CSS (white-label: troca de cor sem mexer em componente). */
export function cssTema(config) {
  const bloco = (tokens) => Object.entries(tokens).map(([k, v]) => `${k}:${v};`).join('');
  const claro = bloco(config.tema.claro);
  const escuro = bloco(config.tema.escuro);
  return `:root{${claro}}\n[data-theme="escuro"]{${escuro}}\n@media (prefers-color-scheme: dark){:root:not([data-theme="claro"]){${escuro}color-scheme:dark}}\n`;
}

export function campoCsrf(sessao) {
  return html`<input type="hidden" name="_csrf" value="${sessao?.csrf || ''}">`;
}

/**
 * @param {{ws:any, sessao:any, tema:string, titulo:string, atual:string, corpo:any, barra?:any, aviso?:string}} p
 */
export function pagina({ ws, sessao, tema, titulo, atual, corpo, barra = null, aviso = null, largo = false }) {
  const config = ws.config();
  const lim = situacaoLimite(ws);
  const limW = situacaoLimite(ws, ws.relogio(), 'whatsapp');
  const pausado = config.regras.pausado;
  return html`<!doctype html>
<html lang="pt-BR" data-theme="${tema === 'auto' ? '' : tema}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · ${config.marca?.nomeCurto || config.nome}</title>
<link rel="stylesheet" href="/estatico/tema.css?v=${VERSAO}">
<link rel="stylesheet" href="/estatico/estilo.css?v=${VERSAO}">
<script src="/estatico/app.js?v=${VERSAO}" defer></script>
<script src="/estatico/copiloto.js?v=${VERSAO}" defer></script>
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
  <a class="marca" href="/">${config.marca?.assinatura || 'gabriel batista'}<span class="marca-ponto" aria-hidden="true"></span><span class="produto">Prospecção</span></a>
  <nav class="nav" aria-label="Telas">
    ${NAV.map((n) => html`<a href="${n.href}" ${n.id === atual ? cru('aria-current="page"') : ''}>${n.rotulo}${n.fase ? html`<span class="fase">(${n.fase})</span>` : ''}</a>`)}
  </nav>
  <div class="topo-acoes">
    <span class="num" title="Primeiros contatos aprovados hoje: e-mail e WhatsApp têm limites separados">e-mail ${lim.usados}/${lim.limite} · WhatsApp ${limW.usados}/${limW.limite}</span>
    <form method="post" action="/tema" class="inline">${campoCsrf(sessao)}
      <button class="botao pequeno" type="submit" name="tema" value="${tema === 'escuro' ? 'claro' : 'escuro'}">${tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}</button>
    </form>
    <form method="post" action="${pausado ? '/retomar' : '/pausar'}" class="inline" ${pausado ? '' : cru('data-confirmar="Pausar tudo? Nenhuma aprovação ou lembrete roda até você retomar."')}>${campoCsrf(sessao)}
      <button class="interruptor" type="submit" aria-pressed="${pausado ? 'true' : 'false'}">${pausado ? '■ Pausado · retomar' : '‖ Pausar tudo'}</button>
    </form>
  </div>
</header>
${config.regras.ensaio ? html`<div class="faixa ensaio" role="status">${selo('automatico', 'Modo de ensaio')} A ferramenta mostra o que faria e registra, sem agendar nada. Desligue em Configurações quando quiser usar de verdade.</div>` : ''}
${pausado ? html`<div class="faixa pausa" role="alert">${selo('so-voce', 'Pausado')} ${config.regras.pausaMotivo || 'Pausado por você.'} Aprovações e lembretes estão parados.</div>` : ''}
<main id="conteudo" tabindex="-1" ${largo ? cru('class="largo"') : ''}>
${aviso ? html`<div class="alerta info" role="status">${aviso}</div>` : ''}
${corpo}
</main>
${barra || ''}
</body>
</html>`;
}
