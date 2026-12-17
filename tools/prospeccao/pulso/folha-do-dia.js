// Folha do dia para o celular (16/12/2026, pedido do Gabriel): a ferramenta só abre no notebook, e ele passa o dia
// fora. Uma página HTML sozinha, que funciona offline, com as ligações e os áudios devidos hoje: botão de ligar,
// a dor, a abertura e o copiloto da conversa (busca sem IA). Gerada todo dia útil a partir das 8h pela mesma rotina
// dos avisos e gravada na pasta do workspace e, se configurada, numa pasta do Google Drive (config.folha.drive),
// sempre com o mesmo nome: folha-do-dia.html. Tem nomes e números: nunca vai para o Git.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toqueDevido, textoDoToque, dorDe, numeroParaLigar } from '../nucleo/sequencia.js';
import { ETAPAS, MOMENTOS, normalizar, respostasProprias, falaPara } from '../nucleo/conversa.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const JS_COPILOTO = path.join(AQUI, '..', 'interface', 'estatico', 'copiloto.js');
const ORDEM = { ligacao: 0, audio: 1, previa: 2 };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nomeDe = (l) => l.contatoNome || l.empresa || l.instagram?.usuario || 'Lead';
const dataBR = (agora, op) => new Date(agora).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', ...op });

/** Os toques devidos agora, ligações primeiro (as recepções paradas antes), depois os áudios e os projetos. */
export function toquesDoDia(ws, agora) {
  return ws.leads.todos()
    .map((l) => ({ l, t: toqueDevido(l, agora) }))
    .filter((x) => x.t)
    .sort((a, b) => (ORDEM[a.t.tipo] - ORDEM[b.t.tipo]) || (Number(b.t.recepcao) - Number(a.t.recepcao)));
}

function cartao({ l, t }, todos) {
  const n = l.whatsapp?.numero || '';
  // Telefone do Google: o que a recepção atende (o do WhatsApp pode ser de plataforma e não tocar).
  const g = numeroParaLigar(l)?.google ? l.roteiro.telefone : '';
  const ligar = t.tipo === 'ligacao';
  const texto = textoDoToque(l, t.tipo);
  const mom = (m) => `<div class="momento" data-etapa="${m.etapa}" data-chave="${esc(normalizar(`${m.quando} ${m.palavras.join(' ')}`))}" data-palavras="${esc(m.palavras.map(normalizar).join('|'))}"><p><b>${esc(m.quando)}</b></p><p>${esc(falaPara(m, l))}</p>${m.depois ? `<p class="dep">${esc(m.depois)}</p>` : ''}</div>`;
  const copiloto = ligar ? `<div class="ramos"><b>Copiloto: escreva o que disseram</b><div class="cop" data-copiloto="${esc(l.id)}">
<label>Com quem está falando <select data-copiloto-etapa>${Object.entries(ETAPAS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
<label>O que a pessoa disse <textarea rows="2" data-copiloto-disse placeholder="ela não fala com vendedor"></textarea></label>
<div data-copiloto-resultados hidden><div data-copiloto-lista></div></div>
${Object.entries(ETAPAS).map(([k, v]) => `<details><summary>${esc(v)}</summary>${todos.filter((m) => m.etapa === k).map(mom).join('')}</details>`).join('')}</div></div>` : '';
  const rotulo = ligar ? (t.recepcao ? 'Ligar · recepção (já respondeu)' : 'Ligar') : t.tipo === 'audio' ? 'Áudio 30 s' : 'Projeto de exemplo';
  return `<section class="c" id="${esc(l.id)}">
<div class="top"><span class="tag ${t.tipo}">${rotulo}${t.tentativas ? ` · tentativa ${t.tentativas + 1}` : ''}</span><span class="dia">${t.dias != null ? `dia ${t.dias}` : ''}</span></div>
<h2>${esc(nomeDe(l))}</h2>
<p class="sub">${esc([l.cidade, l.nicho, l.instagram?.usuario && `@${l.instagram.usuario}`].filter(Boolean).join(' · '))}${l.roteiro?.secretariaNome ? ` · atende: ${esc(l.roteiro.secretariaNome)}` : ''}</p>
${n || g ? `<div class="bts">${ligar && (g || n) ? `<a class="b" href="tel:+${esc(g || n)}">${g ? 'Ligar (Google)' : 'Ligar'}</a>` : ''}${n ? `<a class="b s" href="https://wa.me/${esc(n)}">WhatsApp</a>` : ''}</div>${ligar && !g ? '<p class="sem">Sem o telefone do Google: o número do WhatsApp pode ser de plataforma e não tocar. Procure a clínica no Google e ligue para o telefone do perfil.</p>' : ''}` : '<p class="sem">Sem número na ferramenta: use a conversa que você já tem.</p>'}
<p class="dor"><b>Dor:</b> ${esc(dorDe(l))}</p>
<div class="txt"><b>${ligar ? 'Abertura' : t.tipo === 'audio' ? 'Texto do áudio' : 'Mensagem'}</b><p>${esc(texto)}</p></div>
${copiloto}
<p class="res">Depois: marcou (dia e hora) · vai repassar · sem interesse · ninguém atendeu. Mande ao Claude ou registre na ferramenta.</p>
</section>`;
}

/** A página inteira. */
export function montarFolha(ws, agora = ws.relogio()) {
  const itens = toquesDoDia(ws, agora);
  const todos = [...respostasProprias(ws), ...MOMENTOS];
  const lig = itens.filter((i) => i.t.tipo === 'ligacao');
  const outros = itens.filter((i) => i.t.tipo !== 'ligacao');
  let js = '';
  try { js = fs.readFileSync(JS_COPILOTO, 'utf8'); } catch { /* sem a busca, a biblioteca continua aberta */ }
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Folha do dia ${dataBR(agora)}</title>
<style>
:root{color-scheme:light dark}body{font:16px/1.45 system-ui,sans-serif;margin:0;background:#f4f2ee;color:#1d1b18}
@media(prefers-color-scheme:dark){body{background:#151412;color:#ece8e1}.c{background:#1f1d1a!important;border-color:#333!important}.txt{background:#26231f!important}[data-copiloto-resultados]{background:#2d2a1c!important}}
header{padding:18px 16px 6px}h1{font-size:21px;margin:0}header p{margin:4px 0 0;opacity:.8;font-size:14px}
nav{display:flex;gap:6px;overflow-x:auto;padding:10px 16px;position:sticky;top:0;background:inherit;z-index:2}nav a{white-space:nowrap;font-size:13px;padding:6px 10px;border-radius:99px;background:#0001;color:inherit;text-decoration:none}
h3{margin:18px 16px 6px;font-size:15px;text-transform:uppercase;letter-spacing:.04em;opacity:.75}
.c{background:#fff;border:1px solid #e3ded6;border-radius:14px;margin:10px 12px;padding:14px}
.top{display:flex;justify-content:space-between;font-size:13px}.tag{font-weight:600;padding:2px 8px;border-radius:99px;background:#e8eefc;color:#1d3c8f}.tag.audio,.tag.previa{background:#fbeede;color:#8a4a10}.dia{opacity:.7}
h2{font-size:19px;margin:8px 0 2px}.sub{margin:0 0 10px;font-size:13px;opacity:.75}
.bts{display:flex;gap:8px;margin:8px 0}.b{flex:1;text-align:center;padding:13px;border-radius:10px;background:#1b7f4b;color:#fff;font-weight:600;text-decoration:none;font-size:17px}.b.s{background:#0002;color:inherit}
.sem{color:#b3261e;font-weight:600}.dor{font-size:15px}.txt{background:#f7f5f1;border-radius:10px;padding:10px 12px;margin:8px 0}.txt p{margin:4px 0 0}
details{border-top:1px solid #0001;padding:8px 0}summary{font-weight:600;cursor:pointer}details p{margin:6px 0 0}
.ramos b{display:block;margin:8px 0 2px}.regra ul{margin:6px 0 0;padding-left:18px}.regra li{margin:4px 0}
.cop label{display:block;margin:8px 0;font-weight:600}.cop select,.cop textarea{display:block;width:100%;margin-top:4px;font:inherit;padding:8px;border-radius:8px;border:1px solid #0003;box-sizing:border-box}
.momento{border-top:1px solid #0001;padding:8px 0}.momento p{margin:3px 0}.dep{font-size:13px;opacity:.75}[data-copiloto-resultados]{background:#fff6d6;border-radius:10px;padding:4px 10px;margin:6px 0}
.res{font-size:13px;opacity:.75;margin:10px 0 0}.vazio{margin:16px}
</style></head><body>
<header><h1>Folha do dia · ${dataBR(agora, { weekday: 'long', day: '2-digit', month: '2-digit' })}</h1>
<p>${lig.length} ligação(ões) · ${outros.length} áudio(s) ou projeto(s). Ligue das 9h às 11h30 ou das 14h às 17h30; os áudios, à tarde. Gerada às ${new Date(agora).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}.</p></header>
${itens.length ? `<nav>${itens.map((i) => `<a href="#${esc(i.l.id)}">${esc(nomeDe(i.l).split(' ').slice(0, 2).join(' '))}</a>`).join('')}</nav>` : '<p class="vazio">Nada devido hoje. Use o dia para novos envios.</p>'}
${lig.length ? `<div class="c regra"><b>Antes de ligar</b><ul>
<li>Objetivo único: sair com <b>dia e hora</b> de 10 minutos com a doutora ou o doutor.</li>
<li>Quem atende costuma ser a recepção. Pergunte o nome e use: "Obrigado, Larissa".</li>
<li>Se passarem para o gestor, o dono ou o marketing, troque "Com quem está falando" no copiloto.</li>
<li>Nada de prazo ou promessa por telefone; preço só para quem decide e só se perguntar. Sem recado na caixa postal.</li>
<li>"Ninguém atendeu": mande a mensagem desse caminho e tente só mais uma vez amanhã.</li></ul></div>
<h3>Ligações</h3>${lig.map((i) => cartao(i, todos)).join('')}` : ''}
${outros.length ? `<h3>Áudios e projetos</h3>${outros.map((i) => cartao(i, todos)).join('')}` : ''}
<script>${js}</script></body></html>`;
}

/**
 * Uma mensagem por lead para o Telegram (16/12/2026, pedido do Gabriel), na ordem da folha: tipo, nome, número com
 * os links de ligar e do WhatsApp, quem atende, a dor e o texto. A primeira mensagem é o resumo do dia.
 */
export function mensagensPorLead(ws, agora = ws.relogio()) {
  const itens = toquesDoDia(ws, agora);
  if (!itens.length) return [];
  const lig = itens.filter((i) => i.t.tipo === 'ligacao').length;
  const msgs = [`Hoje: ${lig} ligação(ões) e ${itens.length - lig} áudio(s). Uma mensagem por lead, na ordem. Ligue das 9h às 11h30 ou das 14h às 17h30; os áudios, à tarde.`];
  itens.forEach(({ l, t }, i) => {
    const num = l.whatsapp?.numero;
    const ligar = t.tipo === 'ligacao';
    const texto = textoDoToque(l, t.tipo);
    const tipo = ligar ? (t.recepcao ? 'LIGAR (recepção já respondeu)' : 'LIGAR') : t.tipo === 'audio' ? 'ÁUDIO 30 s' : 'PROJETO DE EXEMPLO';
    msgs.push([
      `${i + 1}/${itens.length} · ${tipo} · ${nomeDe(l)}`,
      [l.cidade, l.nicho, l.instagram?.usuario && `@${l.instagram.usuario}`].filter(Boolean).join(' · '),
      num || l.roteiro?.telefone ? [l.roteiro?.telefone ? `Telefone do Google: +${l.roteiro.telefone}\nLigar: tel:+${l.roteiro.telefone}` : ligar ? 'Sem o telefone do Google: o número do WhatsApp pode ser de plataforma e não tocar. Procure a clínica no Google e ligue para o telefone do perfil.' : '', num ? `WhatsApp: +${num}${ligar && !l.roteiro?.telefone ? `\nLigar: tel:+${num}` : ''}\nhttps://wa.me/${num}` : ''].filter(Boolean).join('\n') : 'Sem número na ferramenta: use a conversa que você já tem.',
      l.roteiro?.secretariaNome ? `Quem atende: ${l.roteiro.secretariaNome}` : '',
      `Dor: ${dorDe(l)}`,
      `${ligar ? 'Abertura' : t.tipo === 'audio' ? 'Texto do áudio' : 'Mensagem'}:\n${texto}`,
    ].filter(Boolean).join('\n\n'));
  });
  return msgs;
}

/** Grava a folha no workspace (guarda 14 dias) e na pasta do Drive configurada. Devolve onde gravou. */
export function gravarFolha(ws, agora = ws.relogio()) {
  const html = montarFolha(ws, agora);
  const pasta = path.join(ws.pasta, 'folhas');
  fs.mkdirSync(pasta, { recursive: true });
  const dia = dataBR(agora, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-');
  const locais = [path.join(pasta, `folha-${dia}.html`), path.join(pasta, 'folha-do-dia.html')];
  for (const f of locais) fs.writeFileSync(f, html);
  for (const f of fs.readdirSync(pasta).filter((x) => /^folha-\d{4}-\d{2}-\d{2}\.html$/.test(x)).sort().slice(0, -14)) fs.rmSync(path.join(pasta, f));
  const drive = ws.config()?.folha?.drive;
  const erros = [];
  if (drive) {
    try { fs.mkdirSync(drive, { recursive: true }); fs.writeFileSync(path.join(drive, 'folha-do-dia.html'), html); locais.push(path.join(drive, 'folha-do-dia.html')); } catch (e) { erros.push(`Drive: ${e.message}`); }
  }
  // Roda a cada 15 minutos: só o erro vai para o registro.
  if (erros.length) ws.registro.anotar({ acao: 'folha-do-dia-erro', regra: 'rotina', ator: 'sistema', detalhe: { erros } });
  return { locais, erros };
}
