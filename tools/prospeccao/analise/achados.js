/**
 * Interpretação das medições (sem navegador, testável).
 * Cada achado vira uma prova com rótulo em português e valores medidos.
 * Severidade: 3 = problema claro no celular; 2 = atrapalha o pedido de orçamento; 1 = detalhe; 0 = fraco demais sozinho.
 */
export const SEVERIDADE = {
  'sem-viewport': 3,
  'overflow-horizontal': 3,
  'cta-abaixo-da-dobra': 2,
  'cta-outra-pagina': 2,
  'sem-cta': 2,
  'menu-cortado': 2,
  'sem-telefone-clicavel': 1,
  'texto-pequeno': 1,
  'copyright-antigo': 0,
};

/** @param {{celular:object, pc?:object}} m @param {number} anoAtual */
export function interpretar(m, anoAtual = new Date().getFullYear()) {
  const c = m.celular;
  const achados = [];
  const add = (codigo, rotulo, valor) => achados.push({ codigo, severidade: SEVERIDADE[codigo], rotulo, valor });

  if (!c || c.erro) return { achados, sinais: {}, veredito: { abordar: false, motivo: `site não abriu${c?.erro ? ` (${c.erro})` : ''}` } };
  if (c.caracteres < 200) return { achados, sinais: {}, veredito: { abordar: false, motivo: 'página praticamente vazia' } };

  const vpOk = c.viewportMeta && /width\s*=\s*device-width/i.test(c.viewportMeta);
  // Com viewport certo, a tela é a do aparelho (375x812); sem ele, o layout de computador reduzido.
  const W = vpOk ? (c.larguraDispositivo || c.larguraTela) : c.larguraTela;
  const H = vpOk ? (c.alturaDispositivo || c.alturaTela) : c.alturaTela;
  if (!vpOk) add('sem-viewport', `Sem a tag de viewport para celular: a página é montada com ${c.larguraTela} px e reduzida na tela`, { viewportMeta: c.viewportMeta, larguraLayout: c.larguraTela });
  if (vpOk && c.larguraPagina > W + 5) {
    add('overflow-horizontal', `Página com ${c.larguraPagina} px numa tela de ${W} px: rola para o lado`, { larguraPagina: c.larguraPagina, larguraTela: W });
  }
  const cortados = (c.navLinks || []).filter((n) => n.direita > W + 2);
  if (vpOk && cortados.length) {
    add('menu-cortado', `Itens do menu passam da borda da tela: ${cortados.map((n) => n.texto).join(', ')}`, { itens: cortados.map((n) => n.texto), larguraTela: W });
  }
  const cta = c.ctas?.[0];
  if (!cta) add('sem-cta', 'Nenhum botão de orçamento ou contato encontrado na página inicial', { ctas: 0 });
  else if (cta.topo > H) {
    add('cta-abaixo-da-dobra', `Primeiro botão de pedido ("${cta.texto}") em ${cta.topo} px, numa tela de ${H} px`, { ctaTexto: cta.texto, ctaTopo: cta.topo, alturaTela: H });
  }
  if (cta && !c.formularioNaPagina && c.ctas.every((x) => x.outraPagina)) {
    add('cta-outra-pagina', `Sem formulário na página inicial: o pedido ("${cta.texto}") leva para outra página`, { formularioNaHome: false, href: cta.href });
  }
  if (!c.telefones?.length && c.telefoneNoTexto) {
    add('sem-telefone-clicavel', `Telefone ${c.telefoneNoTexto} aparece como texto, sem link para ligar`, { telefone: c.telefoneNoTexto });
  }
  if (vpOk && c.fonteBase && c.fonteBase < 14) add('texto-pequeno', `Texto de parágrafo com ${c.fonteBase} px no celular`, { fonteBase: c.fonteBase });
  if (c.copyright && c.copyright <= anoAtual - 3) add('copyright-antigo', `Rodapé com © ${c.copyright}`, { copyright: c.copyright });

  const sinais = sinaisDe(c, anoAtual);
  const fortes = achados.filter((a) => a.severidade >= 2);
  let veredito;
  if (sinais.franquia) veredito = { abordar: false, motivo: `parece franquia ("${sinais.franquia}")` };
  else if (!c.emails?.length) veredito = { abordar: false, motivo: 'sem e-mail público no site' };
  else if (!fortes.length) veredito = { abordar: false, motivo: 'site bom no celular: sem problema claro para uma abordagem honesta' };
  else veredito = { abordar: true, motivo: fortes.map((a) => a.codigo).join(', ') };
  return { achados: achados.sort((a, b) => b.severidade - a.severidade), sinais, veredito };
}

export function sinaisDe(c, anoAtual = new Date().getFullYear()) {
  const s = { anosNoMercado: null, anosTrecho: null, contratando: c.contratando || null, avaliacoes: c.avaliacoes || null, franquia: c.franquia || null };
  for (const a of c.anos || []) {
    const anos = a.ano ? anoAtual - a.ano : a.anos;
    if (anos > 0 && anos < 150 && (!s.anosNoMercado || anos > s.anosNoMercado)) {
      s.anosNoMercado = anos;
      s.anosTrecho = a.trecho;
      s.anoFundacao = a.ano || null;
    }
  }
  return s;
}
