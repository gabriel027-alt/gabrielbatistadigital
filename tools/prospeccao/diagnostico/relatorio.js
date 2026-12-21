import fs from 'node:fs';
import path from 'node:path';
import { diagnosticar, contaDaPerda, ETAPAS } from './especialista.js';

/**
 * Diagnóstico personalizado (produto pago, decidido em 20/12/2026): o mesmo Diagnóstico do especialista,
 * escrito para a própria cliente ler, em PDF. Pensado para não ser "lido e devolvido": é sobre o perfil dela,
 * com o que foi visto, por que custa pacientes, como resolver e a ordem do que corrigir.
 * Regras: nada de número inventado (a conta só sai com os números que ela informou), nenhuma promessa
 * de resultado, nada fora do CFM/CFO. O Gabriel revisa antes de mandar.
 */

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reais = (n) => `R$ ${Number(n).toLocaleString('pt-BR')}`;

/** Oferta padrão do fechamento (preço e prazo são do Gabriel). */
export const OFERTA_RELATORIO = 'Se quiser que eu resolva os pontos acima, a página própria entra no ar em até 7 dias, com 2 rodadas de ajuste e o primeiro ano de hospedagem incluído. Para os primeiros clientes, até 31/01, sai por R$ 1.497. É só responder a mensagem em que você recebeu este diagnóstico.';

/**
 * Monta o HTML do relatório (A4).
 * @param {{ nome:string, usuario?:string, cidade?:string, data:string, diag:object, conta?:object|null, oferta?:string }} d
 */
export function montarRelatorio({ nome, usuario = '', cidade = '', data, diag, conta = null, oferta = OFERTA_RELATORIO, previa = '' }) {
  const prioridades = diag.achados.slice(0, 3);
  const etapas = ETAPAS.map((e) => {
    const itens = diag.achados.filter((a) => a.etapa === e.id);
    const corpo = itens.length
      ? itens.map((a) => `
        <article class="ponto">
          <h4>${esc(a.titulo)}</h4>
          ${a.vimos && a.origem === 'medido' ? `<p class="vi"><b>O que eu vi:</b> ${esc(a.vimos)}</p>` : ''}
          <p><b>Por que custa pacientes:</b> ${esc(a.perda)}</p>
          <p class="sol"><b>Como resolver:</b> ${esc(a.solucao)}</p>
        </article>`).join('')
      : '<p class="ok">Nada preocupante nesta etapa pelo que deu para ver de fora.</p>';
    return `<section class="etapa"><h3>${esc(e.titulo)}</h3><p class="pergunta">${esc(e.resumo)}</p>${corpo}</section>`;
  }).join('');
  const contaHtml = conta ? `
    <section class="conta">
      <h2>A conta, com os seus números</h2>
      <p>Você me disse que perde cerca de <b>${esc(conta.perdidos)}</b> paciente(s) por mês nesse caminho, com um valor médio de <b>${reais(conta.ticket)}</b> por atendimento.</p>
      <p class="grande">${reais(conta.mes)} por mês &nbsp;·&nbsp; ${reais(conta.ano)} por ano</p>
      <p class="nota">Conta feita só com os números que você informou. Não é promessa de resultado: é o tamanho do que vale a pena proteger.</p>
    </section>` : '';
  const perguntas = diag.perguntas.slice(0, 3).map((p) => `<li>${esc(p.pergunta)}</li>`).join('');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Diagnóstico · ${esc(nome)}</title><style>
  @page { size:A4; margin:16mm 15mm; }
  :root { --bg:#f6f0ea; --deep:#241a17; --accent:#c8553d; --peach:#f2c4a8; --muted:#6b5b55; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:"Segoe UI", system-ui, sans-serif; color:var(--deep); font-size:11pt; line-height:1.5; }
  h1, h2, h3, h4 { font-family:Georgia, "Times New Roman", serif; font-weight:400; margin:0; }
  .capa { background:var(--deep); color:#f3ebe3; padding:34px 32px 30px; border-radius:14px; }
  .capa .marca { font-size:9pt; letter-spacing:.18em; text-transform:uppercase; color:var(--peach); }
  .capa .marca i { display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--accent); margin-left:3px; }
  .capa h1 { font-size:26pt; margin:18px 0 6px; line-height:1.15; }
  .capa h1 em { color:var(--peach); }
  .capa p { margin:2px 0; color:#d9cbc2; }
  .resumo { margin:22px 0 8px; }
  .resumo h2, .conta h2, .final h2 { font-size:16pt; margin-bottom:8px; }
  .prio { list-style:none; padding:0; margin:10px 0 0; counter-reset:p; }
  .prio li { counter-increment:p; background:var(--bg); border-radius:10px; padding:10px 14px 10px 48px; margin:6px 0; position:relative; }
  .prio li::before { content:counter(p); position:absolute; left:14px; top:9px; width:24px; height:24px; border-radius:50%; background:var(--accent); color:#fff; font-weight:700; text-align:center; line-height:24px; font-size:10pt; }
  .etapa { margin-top:18px; break-inside:auto; }
  .etapa h3 { font-size:14pt; border-bottom:1px solid #e6d9cf; padding-bottom:4px; }
  .pergunta { color:var(--muted); font-style:italic; margin:4px 0 8px; break-after:avoid; }
  .etapa h3 { break-after:avoid; }
  .previa { margin-top:22px; break-inside:avoid; display:flex; gap:22px; align-items:center; }
  .previa img { width:230px; border-radius:22px; box-shadow:0 10px 30px rgba(36,26,23,.25); }
  .previa h2 { font-size:16pt; margin-bottom:8px; }
  .ponto { border-left:3px solid var(--accent); padding:4px 0 4px 12px; margin:10px 0; break-inside:avoid; }
  .ponto h4 { font-size:12pt; margin-bottom:4px; }
  .ponto p { margin:3px 0; }
  .vi { color:var(--muted); }
  .sol { background:var(--bg); padding:6px 10px; border-radius:8px; }
  .ok { color:var(--muted); }
  .conta { margin-top:22px; background:var(--bg); border-radius:14px; padding:18px 20px; break-inside:avoid; }
  .grande { font-family:Georgia, serif; font-size:20pt; color:var(--accent); margin:8px 0; }
  .nota { font-size:9pt; color:var(--muted); }
  .final { margin-top:22px; background:var(--deep); color:#f3ebe3; border-radius:14px; padding:20px 22px; break-inside:avoid; }
  .final ul { margin:6px 0 12px; padding-left:18px; color:#d9cbc2; }
  .final .oferta { color:#fff; }
  .rodape { margin-top:14px; font-size:8.5pt; color:var(--muted); }
  </style></head><body>
  <header class="capa">
    <div class="marca">Gabriel Batista Digital<i></i></div>
    <h1>Onde os seus pacientes<br><em>se perdem antes de chegar</em></h1>
    <p><b>${esc(nome)}</b>${usuario ? ` · @${esc(usuario)}` : ''}${cidade ? ` · ${esc(cidade)}` : ''}</p>
    <p>Diagnóstico do caminho do paciente · ${esc(data)}</p>
  </header>
  <section class="resumo">
    <h2>Resumo</h2>
    <p>Olhei o caminho de quem procura você, do Google e do Instagram até a conversa no WhatsApp. ${diag.achados.length ? `Encontrei <b>${diag.achados.length} ponto(s)</b> onde pacientes se perdem. Se for corrigir só três coisas, comece por estas:` : 'Pelo que deu para ver de fora, o caminho está bem cuidado.'}</p>
    ${prioridades.length ? `<ol class="prio">${prioridades.map((p) => `<li><b>${esc(p.titulo)}</b></li>`).join('')}</ol>` : ''}
  </section>
  ${contaHtml}
  <h2 style="margin-top:22px;font-size:16pt;break-after:avoid;page-break-after:avoid">O caminho, etapa por etapa</h2>
  ${etapas}
  ${previa ? `<section class="previa"><img src="${esc(previa)}" alt=""><div><h2>Como ficaria a sua página</h2><p>Montei uma prévia com o seu nome, os seus tratamentos e o botão do WhatsApp com a mensagem pronta. É assim que quem pesquisa no Google chegaria até você.</p><p class="nota">Prévia para mostrar a ideia; textos e fotos finais são combinados com você.</p></div></section>` : ''}
  <section class="final">
    <h2>Próximo passo</h2>
    ${perguntas ? `<p>Três perguntas que só você sabe responder, e que mostram o tamanho da perda:</p><ul>${perguntas}</ul>` : ''}
    <p class="oferta">${esc(oferta)}</p>
  </section>
  <p class="rodape">Diagnóstico feito a partir do que é público (Google, Instagram, links e WhatsApp) e das respostas que você me deu. Não usa dados de pacientes e não promete resultado.</p>
  </body></html>`;
}

/**
 * Gera o diagnóstico personalizado de um lead: HTML em previas/<id>/diagnostico.html e PDF em capturas/<id>/diagnostico.pdf.
 * `perdidos` e `ticket` são os números da própria cliente (opcionais).
 */
export async function gerarRelatorio(ws, leadId, { navegador, perdidos = null, ticket = null, relogio = Date.now, ator = 'gabriel' } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const diag = diagnosticar(ws, lead);
  const calc = contaDaPerda({ perdidos, ticket });
  const conta = calc ? { ...calc, perdidos, ticket: Number(String(ticket).replace(/\./g, '').replace(',', '.')) } : null;
  const nome = lead.contatoNome || lead.empresa || lead.instagram?.usuario || 'Clínica';
  const data = new Date(relogio()).toLocaleDateString('pt-BR');
  const imgPrevia = path.join(ws.pastaCapturas, leadId, 'previa-celular.png');
  const previa = fs.existsSync(imgPrevia) ? `data:image/png;base64,${fs.readFileSync(imgPrevia).toString('base64')}` : '';
  const html = montarRelatorio({ nome, usuario: lead.instagram?.usuario || '', cidade: lead.cidade || '', data, diag, conta, previa });
  const pasta = path.join(ws.pasta, 'previas', leadId);
  fs.mkdirSync(pasta, { recursive: true });
  const arquivoHtml = path.join(pasta, 'diagnostico.html');
  fs.writeFileSync(arquivoHtml, html);
  const capturas = path.join(ws.pastaCapturas, leadId);
  fs.mkdirSync(capturas, { recursive: true });
  const arquivoPdf = path.join(capturas, 'diagnostico.pdf');
  const pagina = await navegador.newPage();
  try {
    await pagina.setContent(html, { waitUntil: 'load' });
    await pagina.pdf({ path: arquivoPdf, format: 'A4', printBackground: true, preferCSSPageSize: true });
  } finally { await pagina.close(); }
  ws.registro.anotar({ acao: 'diagnostico-gerado', regra: 'diagnostico-personalizado', ator, alvo: leadId, detalhe: { pontos: diag.achados.length, comConta: Boolean(conta) } });
  return { pdf: arquivoPdf, html: arquivoHtml, pontos: diag.achados.length };
}
