import fs from 'node:fs';
import path from 'node:path';
import { diagnosticar, contaDaPerda, ETAPAS } from './especialista.js';
import { lerPerfil, lerBusca, concorrentesDaBusca, procedimentoDaLead } from './provas.js';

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

/** Percentual com 3 casas, para posicionar recorte e marcas sobre o print. */
const pc = (n) => `${Math.round(n * 100000) / 1000}%`;

/** O print do perfil recortado no cabeçalho, com a linha de cada ponto destacada e numerada. */
function perfilMarcado(perfil, numero) {
  const { dim, recorte: r, marcas, src } = perfil;
  const img = `<img src="${src}" alt="" style="width:${pc(dim.largura / r.w)};left:${pc(-r.x / r.w)};top:${pc(-r.y / r.h)}">`;
  const pontos = marcas.map((m) => `<span class="marca" style="left:${pc((m.x - r.x) / r.w)};top:${pc((m.y - r.y) / r.h)};width:${pc(m.w / r.w)};height:${pc(m.h / r.h)}"><b>${m.ids.map(numero).join(' · ')}</b></span>`).join('');
  return `<div class="recorte" style="aspect-ratio:${r.w} / ${r.h}">${img}${pontos}</div>`;
}

/**
 * Monta o HTML do diagnóstico (A4). Cada parte só entra quando há prova dela: a busca (print e/ou lista da web),
 * o perfil marcado, a prévia da página e a conta com os números que ela informou.
 */
export function montarRelatorio({ nome, usuario = '', cidade = '', data, diag, conta = null, oferta = OFERTA_RELATORIO, previa = '', previaPc = '', procedimento = 'tratamento', busca = null, web = null, perfil = null, temRecepcao = false }) {
  // Os textos-base falam de 'recepção' e trazem um exemplo de harmonização: para quem atende sozinha, é com ela;
  // o exemplo vira o procedimento dela.
  const ajustar = (s = '') => {
    let v = String(s).replace(/\("Oi, quero saber da harmoniza[cç][aã]o"\)/g, `("Oi, quero saber sobre ${procedimento}")`);
    if (!temRecepcao) v = v.replace(/\bA recep[cç][aã]o\b/g, 'Você').replace(/\ba recep[cç][aã]o\b/g, 'você');
    if (!temRecepcao) v = v.replace(/\bprocura a cl[ií]nica\b/g, 'procura você');
    // Quem lê é a dona do consultório: nada de jargão de quem faz site.
    v = v.replace(/\bLanding page\b/g, 'Uma página própria').replace(/\blanding page\b/g, 'página própria');
    return v;
  };
  const achados = diag.achados.map((a) => ({ ...a, perda: ajustar(a.perda), solucao: ajustar(a.solucao), vimos: a.vimos && ajustar(a.vimos), nota: a.nota && ajustar(a.nota) }));
  const numero = (id) => achados.findIndex((a) => a.id === id) + 1;
  const ondeBusca = cidade ? `${procedimento} em ${cidade}` : procedimento;
  const semPagina = achados.some((a) => a.id === 'sem-site' || a.id === 'anuncio-destino-fraco');
  const titulo = semPagina
    ? `Quem pesquisa <span>“${esc(ondeBusca)}”</span> hoje não chega até você.`
    : `Onde quem procura <span>${esc(ondeBusca)}</span> desiste antes de falar com você.`;
  const etapaDe = (id) => ETAPAS.find((e) => e.id === id)?.titulo.replace(/^\d+\.\s*/, '') || '';
  const visto = (a) => (a.origem === 'medido' || a.nota) ? (a.nota || a.vimos) : '';

  const prioridades = achados.slice(0, 3).map((a, i) => `
    <li><span class="n">${i + 1}</span><b>${esc(a.titulo)}</b><small>${esc(etapaDe(a.etapa))}</small></li>`).join('');

  const buscaHtml = (busca || web?.lista?.length) ? `
  <section class="bloco busca">
    <h2>1 · A busca</h2>
    <p class="lead">Fiz a busca que uma paciente faria${web ? `: <b>“${esc(web.consulta)}”</b>, em ${esc(web.data)}` : ''}.</p>
    <div class="${busca && web?.lista?.length ? 'duas' : 'uma'}">
      ${busca ? `<figure class="tela"><img src="${busca.src}" alt=""><figcaption>Print da busca no Google</figcaption></figure>` : ''}
      ${web?.lista?.length ? `<div class="quem"><h3>Quem aparece primeiro</h3><ol>${web.lista.map((c) => `<li><b>${esc(c.titulo)}</b><small>${esc(c.dominio)}</small></li>`).join('')}</ol>
        ${semPagina ? `<p class="destaque">Você não está nessa lista. Quem pesquisa assim conhece primeiro esses nomes.</p>` : ''}
        <p class="nota">Primeiros resultados de uma busca na web feita no dia; a ordem do Google muda com o lugar e o aparelho de quem pesquisa.</p></div>` : ''}
    </div>
  </section>` : '';

  const legenda = perfil?.marcas?.length ? perfil.marcas.flatMap((m) => m.ids).map((id) => {
    const a = achados.find((x) => x.id === id);
    return `<li><span class="n">${numero(id)}</span><div><b>${esc(a.titulo)}</b>${visto(a) ? `<p>${esc(visto(a))}</p>` : ''}</div></li>`;
  }).join('') : '';
  const perfilHtml = perfil ? `
  <section class="bloco perfil">
    <h2>${buscaHtml ? '2' : '1'} · Quando ela chega no seu perfil</h2>
    <p class="lead">O seu perfil${usuario ? ` (@${esc(usuario)})` : ''}, como a paciente vê.${legenda ? ' Marquei onde ela se perde.' : ''}</p>
    ${perfilMarcado(perfil, numero)}${legenda ? `<ol class="legenda">${legenda}</ol>` : ''}
  </section>` : '';

  const n0 = (buscaHtml ? 1 : 0) + (perfilHtml ? 1 : 0);
  const pontosHtml = achados.length ? `
  <section class="bloco pontos">
    <h2>${n0 + 1} · O que custa pacientes, do mais caro ao mais barato</h2>
    ${achados.map((a, i) => `
    <article class="ponto">
      <div class="cab"><span class="n">${i + 1}</span><h3>${esc(a.titulo)}</h3><small>${esc(etapaDe(a.etapa))}</small></div>
      <div class="corpo">
        ${visto(a) ? `<p><b>O que eu vi</b>${esc(visto(a))}</p>` : ''}
        <p><b>Por que custa pacientes</b>${esc(a.perda)}</p>
        <p class="sol"><b>Como resolver</b>${esc(a.solucao)}</p>
      </div>
    </article>`).join('')}
  </section>` : '';

  const previaHtml = previa ? `
  <section class="bloco previa">
    <h2>${n0 + (achados.length ? 2 : 1)} · Como ficaria a sua página</h2>
    <p class="lead">Montei uma prévia com o seu nome, os seus tratamentos e o botão do WhatsApp com a mensagem pronta. É por ela que quem pesquisa ${esc(ondeBusca)} chegaria até você.</p>
    <div class="telas">${previaPc ? `<img class="pc" src="${previaPc}" alt="">` : ''}<img class="cel" src="${previa}" alt=""></div>
    <p class="nota">Prévia para mostrar a ideia; textos e fotos finais são combinados com você.</p>
  </section>` : '';

  const contaHtml = conta ? `
  <section class="conta">
    <p>Você me disse que perde cerca de <b>${esc(conta.perdidos)}</b> paciente(s) por mês nesse caminho, com um valor médio de <b>${reais(conta.ticket)}</b> por atendimento.</p>
    <p class="grande">${reais(conta.mes)} por mês · ${reais(conta.ano)} por ano</p>
    <p class="nota">Conta feita só com os números que você informou. Não é promessa de resultado: é o tamanho do que vale a pena proteger.</p>
  </section>` : '';
  const perguntas = diag.perguntas.slice(0, 3).map((p) => `<li>${esc(p.pergunta)}</li>`).join('');

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Diagnóstico · ${esc(nome)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Manrope:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
  @page { size:A4; margin:14mm 14mm 16mm; }
  :root { --papel:#faf6ef; --tinta:#2b211d; --suave:#6a564c; --cobre:#a24a2a; --pessego:#ffbc95; --escuro:#201714; --linha:#e8dccf; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:Manrope, "Segoe UI", system-ui, sans-serif; color:var(--tinta); font-size:10.5pt; line-height:1.5; }
  h1, h2, h3 { font-family:"Bricolage Grotesque", Manrope, sans-serif; font-weight:500; letter-spacing:-.02em; margin:0; line-height:1.1; }
  .n { display:inline-flex; align-items:center; justify-content:center; min-width:22px; height:22px; padding:0 6px; border-radius:6px; background:var(--cobre); color:#fff; font:700 9.5pt Manrope, sans-serif; }
  .capa { background:var(--escuro); color:#ecdcd0; border-radius:18px; padding:30px 30px 26px; }
  .capa .topo { display:flex; justify-content:space-between; font-size:8.5pt; color:#b9a497; }
  .capa .topo b { color:#f6eee7; font-weight:600; }
  .capa .topo b i { color:#c4372b; font-style:normal; }
  .capa h1 { font-size:27pt; color:#faf6ef; margin:30px 0 14px; max-width:560px; }
  .capa h1 span { color:var(--pessego); }
  .capa .quem { color:#cdb9ab; margin:0; }
  .achei { margin:22px 0 0; }
  .achei h2 { font-size:14pt; margin-bottom:10px; }
  .achei ol { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  .achei li { background:var(--papel); border:1px solid var(--linha); border-radius:12px; padding:12px 12px 10px; display:flex; flex-direction:column; align-items:flex-start; gap:6px; }
  .achei li b { font-size:10.5pt; line-height:1.3; }
  .achei li small, .ponto small { color:var(--suave); font-size:8.5pt; }
  .bloco { margin-top:24px; }
  .bloco h2 { font-size:17pt; margin-bottom:6px; break-after:avoid; }
  .lead { color:var(--suave); margin:0 0 12px; break-after:avoid; }
  .duas { display:grid; grid-template-columns:1fr 1fr; gap:18px; align-items:start; break-inside:avoid; }
  .tela { margin:0; } .tela img { width:100%; border-radius:12px; border:1px solid var(--linha); }
  figcaption, .nota { font-size:8.5pt; color:var(--suave); margin-top:6px; }
  .quem h3 { font-size:12pt; margin-bottom:8px; }
  .quem ol { margin:0; padding-left:18px; } .quem li { margin:0 0 7px; } .quem li small { display:block; color:var(--suave); font-size:8.5pt; }
  .destaque { background:#fbe9df; border-left:3px solid var(--cobre); padding:8px 10px; border-radius:0 8px 8px 0; font-weight:600; }
  .uma { break-inside:avoid; } .uma .tela { max-width:55%; }
  .recorte { position:relative; overflow:hidden; border-radius:12px; border:1px solid var(--linha); background:#000; width:100%; margin-left:auto; break-inside:avoid; }
  .recorte img { position:absolute; max-width:none; }
  .marca { position:absolute; outline:2px solid var(--pessego); outline-offset:3px; border-radius:3px; background:rgba(255,188,149,.18); }
  .marca b { position:absolute; right:calc(100% + 10px); white-space:nowrap; padding:0 5px; top:50%; transform:translateY(-50%); background:var(--cobre); color:#fff; font:700 9pt Manrope, sans-serif; min-width:20px; height:20px; border-radius:6px; display:flex; align-items:center; justify-content:center; }
  .legenda { list-style:none; padding:0; margin:14px 0 0; display:grid; grid-template-columns:1fr 1fr; gap:10px 18px; break-inside:avoid; }
  .legenda li { display:grid; grid-template-columns:28px 1fr; gap:8px; } .legenda p { margin:3px 0 0; color:var(--suave); }
  .ponto { border-top:1px solid var(--linha); padding:12px 0 10px; break-inside:avoid; }
  .ponto .cab { display:flex; align-items:baseline; gap:10px; margin-bottom:6px; } .ponto .cab h3 { font-size:12.5pt; flex:1; }
  .ponto .corpo { display:grid; grid-template-columns:1fr 1fr; gap:6px 18px; padding-left:32px; }
  .ponto .corpo p { margin:0; } .ponto .corpo b { display:block; font-size:8.5pt; text-transform:uppercase; letter-spacing:.06em; color:var(--cobre); }
  .ponto .corpo .sol { grid-column:1 / -1; background:var(--papel); padding:8px 10px; border-radius:8px; }
  .previa { break-inside:avoid; }
  .telas { position:relative; display:flex; align-items:flex-end; gap:14px; }
  .telas .pc { flex:1; min-width:0; border-radius:10px; border:1px solid var(--linha); }
  .telas .cel { width:150px; border-radius:20px; box-shadow:0 10px 26px rgba(32,23,20,.25); }
  .conta { margin-top:18px; background:var(--papel); border:1px solid var(--linha); border-radius:14px; padding:14px 18px; break-inside:avoid; }
  .conta p { margin:0; } .grande { font:600 18pt "Bricolage Grotesque", sans-serif; color:var(--cobre); margin:8px 0 !important; }
  .final { margin-top:24px; background:var(--escuro); color:#ecdcd0; border-radius:18px; padding:22px 24px; break-inside:avoid; }
  .final h2 { color:#faf6ef; font-size:17pt; margin-bottom:8px; }
  .final ul { margin:6px 0 12px; padding-left:18px; color:#cdb9ab; }
  .final .oferta { color:#faf6ef; margin:0; }
  .rodape { margin-top:12px; font-size:8pt; color:var(--suave); }
  </style></head><body>
  <header class="capa">
    <div class="topo"><b>Gabriel Batista<i>.</i></b><span>Diagnóstico do caminho do paciente · ${esc(data)}</span></div>
    <h1>${titulo}</h1>
    <p class="quem"><b>${esc(nome)}</b>${usuario ? ` · @${esc(usuario)}` : ''}${cidade ? ` · ${esc(cidade)}` : ''}</p>
  </header>
  ${achados.length ? `<section class="achei"><h2>Encontrei ${achados.length} ponto${achados.length > 1 ? 's' : ''} onde pacientes se perdem. Os três mais caros:</h2><ol>${prioridades}</ol></section>` : '<p class="lead" style="margin-top:18px">Pelo que dá para ver de fora, o caminho está bem cuidado.</p>'}
  ${contaHtml}
  ${buscaHtml}
  ${perfilHtml}
  ${pontosHtml}
  ${previaHtml}
  <section class="final">
    <h2>Próximo passo</h2>
    ${perguntas ? `<p>Três perguntas que só você sabe responder, e que mostram o tamanho da perda:</p><ul>${perguntas}</ul>` : ''}
    <p class="oferta">${esc(oferta)}</p>
  </section>
  <p class="rodape">Diagnóstico feito a partir do que é público (Google, Instagram, links e WhatsApp) e do que você me contou. Não usa dados de pacientes e não promete resultado.</p>
  </body></html>`;
}
/**
 * Gera o diagnóstico personalizado de um lead: HTML em previas/<id>/diagnostico.html e PDF em capturas/<id>/diagnostico.pdf.
 * `perdidos` e `ticket` são os números da própria cliente (opcionais).
 */
export async function gerarRelatorio(ws, leadId, { navegador, perdidos = null, ticket = null, relogio = Date.now, ator = 'gabriel', buscar = fetch, buscaWeb = true, lerOcr } = {}) {
  const lead = ws.leads.obter(leadId);
  if (!lead) throw new Error('Lead não encontrado.');
  const diag = diagnosticar(ws, lead);
  // Notas do que foi visto à mão (lead.diagnostico.notas[id]) substituem o genérico 'Você marcou que viu isso'.
  const notas = lead.diagnostico?.notas || {};
  diag.achados = diag.achados.map((a) => (notas[a.id] ? { ...a, nota: notas[a.id] } : a));
  const calc = contaDaPerda({ perdidos, ticket });
  const conta = calc ? { ...calc, perdidos, ticket: Number(String(ticket).replace(/\./g, '').replace(',', '.')) } : null;
  const nome = lead.contatoNome || lead.empresa || lead.instagram?.usuario || 'Clínica';
  const data = new Date(relogio()).toLocaleDateString('pt-BR');
  const imgPrevia = path.join(ws.pastaCapturas, leadId, 'previa-celular.png');
  const previa = fs.existsSync(imgPrevia) ? `data:image/png;base64,${fs.readFileSync(imgPrevia).toString('base64')}` : '';
  const imgPc = path.join(ws.pastaCapturas, leadId, 'previa-pc.png');
  const previaPc = previa && fs.existsSync(imgPc) ? `data:image/png;base64,${fs.readFileSync(imgPc).toString('base64')}` : '';
  const perfil = await lerPerfil(ws, leadId, diag.achados, lerOcr ? { ler: lerOcr } : {});
  const busca = lerBusca(ws, leadId);
  const web = buscaWeb ? await concorrentesDaBusca(ws, lead, { buscar, relogio }) : null;
  const html =montarRelatorio({ nome, usuario: lead.instagram?.usuario || '', cidade: lead.cidade || '', data, diag, conta, previa, previaPc, procedimento: procedimentoDaLead(lead), busca, web, perfil, temRecepcao: Boolean(lead.secretaria) });
  const pasta = path.join(ws.pasta, 'previas', leadId);
  fs.mkdirSync(pasta, { recursive: true });
  const arquivoHtml = path.join(pasta, 'diagnostico.html');
  fs.writeFileSync(arquivoHtml, html);
  const capturas = path.join(ws.pastaCapturas, leadId);
  fs.mkdirSync(capturas, { recursive: true });
  const arquivoPdf = path.join(capturas, 'diagnostico.pdf');
  const pagina = await navegador.newPage();
  try {
    await pagina.setContent(html, { waitUntil: 'networkidle' }).catch(() => pagina.setContent(html, { waitUntil: 'load' }));
    await pagina.evaluate(() => document.fonts?.ready).catch(() => {});
    await pagina.pdf({ path: arquivoPdf, format: 'A4', printBackground: true, preferCSSPageSize: true });
  } finally { await pagina.close(); }
  ws.registro.anotar({ acao: 'diagnostico-gerado', regra: 'diagnostico-personalizado', ator, alvo: leadId, detalhe: { pontos: diag.achados.length, comConta: Boolean(conta), provas: { perfil: Boolean(perfil), marcas: perfil?.marcas?.length || 0, busca: Boolean(busca), web: web?.lista?.length || 0 } } });
  return { pdf: arquivoPdf, html: arquivoHtml, pontos: diag.achados.length };
}
