/**
 * Interpretação das medições (sem navegador, testável).
 * Regra: só vira achado um problema que aparece na tela renderizada. Uma tag diferente
 * ou um botão que leva a outra página, sozinhos, não são problema.
 * Severidade: 3 = problema claro no celular; 2 = atrapalha o pedido de orçamento; 1 = detalhe; 0 = fraco demais sozinho.
 */
import { normalizarBR, NUMERO_PRINCIPAL } from '../regras/whatsapp.js';

export const SEVERIDADE = {
  'sem-viewport': 3,
  'overflow-horizontal': 3,
  'cta-abaixo-da-dobra': 2,
  'sem-cta': 2,
  'menu-cortado': 2,
  'texto-pequeno': 2,
  'cta-so-no-menu': 1,
  'overflow-leve': 1,
  'cta-outra-pagina': 1,
  'sem-telefone-clicavel': 1,
  sobreposicao: 1,
  'copyright-antigo': 0,
  'medicao-incerta': 0,
};

/** Qual recorte de captura mostra cada achado (ver `data-prosp` em medir.js). */
export const ALVO_CAPTURA = {
  'cta-abaixo-da-dobra': 'cta',
  'cta-outra-pagina': 'cta',
  'sem-telefone-clicavel': 'tel',
  'menu-cortado': 'nav',
  sobreposicao: 'sobreposicao',
};

/** Texto de botão em CAIXA ALTA vira "Título" (não citar caixa alta literal). */
export function textoBotao(t) {
  if (!t) return t;
  const limpo = t.replace(/\s*[→›»]+\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (limpo === limpo.toUpperCase() && /[A-Z]/.test(limpo)) return limpo.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, s, l) => s + l.toUpperCase());
  return limpo;
}

/** @param {{celular:object, pc?:object, extras?:object}} m @param {number} anoAtual */
export function interpretar(m, anoAtual = new Date().getFullYear()) {
  const c = m.celular;
  const achados = [];
  const add = (codigo, rotulo, valor) => achados.push({ codigo, severidade: SEVERIDADE[codigo], rotulo, valor });

  if (!c || c.erro) return { achados, sinais: {}, veredito: { abordar: false, motivo: `site não abriu${c?.erro ? ` (${c.erro})` : ''}` } };
  if (c.caracteres < 200) return { achados, sinais: {}, veredito: { abordar: false, motivo: 'página praticamente vazia' } };

  const tipo = c.tipoViewport || (!c.viewportMeta ? 'ausente' : /device-width/i.test(c.viewportMeta) ? 'device-width' : 'largura-fixa');
  const dispW = c.larguraDispositivo || 375;
  const dispH = c.alturaDispositivo || c.alturaTela;
  // Página reduzida: o layout é mais largo que o aparelho e o navegador encolhe tudo.
  const reduzida = c.larguraTela > dispW + 5;
  // Altura da primeira tela em px de layout (se a página foi reduzida, cabe mais conteúdo).
  const H = reduzida ? Math.round(dispH * (c.larguraTela / dispW)) : dispH;

  if (tipo !== 'device-width' && reduzida) {
    const motivo = tipo === 'ausente' ? 'Sem a tag de viewport para celular' : `Viewport com largura fixa (${c.viewportMeta})`;
    add('sem-viewport', `${motivo}: a página é montada com ${c.larguraTela} px e reduzida para ${dispW} px`, { tipoViewport: tipo, viewportMeta: c.viewportMeta, larguraLayout: c.larguraTela, larguraTela: dispW });
  }
  if (tipo === 'device-width' && (c.larguraPagina > dispW + 5 || reduzida)) {
    const largura = Math.max(c.larguraPagina, c.larguraTela);
    // Sobra de poucos pixels é real, mas fraca demais para justificar contato.
    if (largura - dispW >= 16) add('overflow-horizontal', `Página com ${largura} px numa tela de ${dispW} px: rola para o lado`, { larguraPagina: largura, larguraTela: dispW });
    else add('overflow-leve', `Página passa ${largura - dispW} px da tela de ${dispW} px (sobra pequena)`, { larguraPagina: largura, larguraTela: dispW });
  }
  // Cortado = começa dentro da tela e termina fora. Item inteiro fora da tela é menu escondido (off-canvas), não corte.
  const cortados = (c.navLinks || []).filter((n) => n.direita > dispW + 2 && (n.esquerda === undefined || n.esquerda < dispW - 2));
  if (tipo === 'device-width' && cortados.length) {
    add('menu-cortado', `Itens do menu passam da borda da tela: ${cortados.map((n) => n.texto).join(', ')}`, { itens: cortados.map((n) => n.texto), larguraTela: dispW });
  }
  const efetiva = c.fonteBase ? c.fonteBase * (c.escala || (reduzida ? dispW / c.larguraTela : 1)) : null;
  if (efetiva && efetiva < 12) add('texto-pequeno', `Texto de parágrafo aparece com ${Math.round(efetiva * 10) / 10} px na tela do celular`, { fonteBase: c.fonteBase, fonteNaTela: Math.round(efetiva * 10) / 10 });

  // Pedido de orçamento: botão OU formulário na primeira tela contam como "pedido disponível".
  const cta = c.ctas?.[0];
  const ctaNaTela = cta && (cta.fixo || cta.topo < H);
  const formNaTela = (c.campos || []).some((x) => x.topo < H);
  if (!ctaNaTela && !formNaTela) {
    const menu = m.extras?.ctasNoMenu || [];
    if (menu.length) add('cta-so-no-menu', `Pedido de orçamento só dentro do menu ("${textoBotao(menu[0])}")`, { ctaTexto: textoBotao(menu[0]) });
    else if (!cta && !(c.campos || []).length) {
      // Cruzamento com o PC: se lá existe botão ou formulário, o celular só não achou; não afirmar "não existe".
      const pc = m.pc;
      if (pc && !pc.erro && ((pc.ctas || []).length || (pc.campos || []).length)) {
        add('medicao-incerta', 'No celular não foi encontrado botão nem formulário de pedido, mas no PC existe: conferir à mão', { pcCtas: (pc.ctas || []).length, pcCampos: (pc.campos || []).length });
      } else add('sem-cta', 'Nenhum botão ou formulário de pedido encontrado na página inicial (medido duas vezes, no celular e no PC)', { ctas: 0 });
    }
    else {
      const primeiro = [cta && { tipo: 'botão', topo: cta.topo, texto: cta.texto }, c.campos?.[0] && { tipo: 'formulário', topo: c.campos[0].topo, texto: c.campos[0].rotulo }].filter(Boolean).sort((a, b) => a.topo - b.topo)[0];
      add('cta-abaixo-da-dobra', `Primeiro ${primeiro.tipo} de pedido ("${textoBotao(primeiro.texto)}") em ${primeiro.topo} px, numa primeira tela de ${H} px`, { ctaTexto: primeiro.tipo === 'botão' ? textoBotao(primeiro.texto) : null, ctaTopo: primeiro.topo, alturaTela: H, tipo: primeiro.tipo });
      if (cta && !c.formularioNaPagina && c.ctas.every((x) => x.outraPagina)) {
        add('cta-outra-pagina', `Sem formulário na página inicial: o pedido ("${textoBotao(cta.texto)}") leva para outra página`, { formularioNaHome: false, href: cta.href });
      }
    }
  }
  if (!c.telefones?.length && c.telefoneNoTexto) {
    add('sem-telefone-clicavel', c.telefoneEmSms
      ? `Telefone ${c.telefoneNoTexto} tem link de SMS, mas nenhum link para ligar`
      : `Telefone ${c.telefoneNoTexto} aparece como texto, sem link para ligar`, { telefone: c.telefoneNoTexto, sms: Boolean(c.telefoneEmSms) });
  }
  const sob = c.sobreposicoes?.[0];
  if (sob) {
    const tipoSob = /cookie/i.test(sob.texto) ? 'aviso de cookies' : sob.chat ? 'janela de chat' : 'janela sobreposta';
    add('sobreposicao', `${tipoSob[0].toUpperCase()}${tipoSob.slice(1)} cobre ${sob.fracao}% da primeira tela${sob.texto ? `: "${sob.texto.slice(0, 50)}"` : ''}`, { fracao: sob.fracao, tipo: tipoSob });
  }
  if (c.copyright && c.copyright <= anoAtual - 3) add('copyright-antigo', `Rodapé com © ${c.copyright}`, { copyright: c.copyright });

  const sinais = sinaisDe(c, anoAtual);
  const fortes = achados.filter((a) => a.severidade >= 2);
  let veredito;
  if (sinais.franquia) veredito = { abordar: false, motivo: `parece franquia ("${sinais.franquia}")` };
  else if (m.canal === 'whatsapp' && !whatsappPublico(c)) veredito = { abordar: false, motivo: 'sem WhatsApp público no site' };
  else if (m.canal !== 'whatsapp' && !c.emails?.length) veredito = { abordar: false, motivo: 'sem e-mail público no site' };
  else if (!fortes.length) veredito = { abordar: false, motivo: 'site bom no celular: sem problema claro para uma abordagem honesta' };
  else veredito = { abordar: true, motivo: fortes.map((a) => a.codigo).join(', ') };
  return { achados: achados.sort((a, b) => b.severidade - a.severidade), sinais, veredito };
}

/** Primeiro WhatsApp público válido do site (número brasileiro normalizado + onde foi achado). */
export function whatsappPublico(c) {
  for (const w of c.whatsapps || []) {
    const r = normalizarBR(w.bruto);
    if (r.ok && r.numero !== NUMERO_PRINCIPAL) return { numero: r.numero, tipoNumero: r.tipo, onde: w.onde, origem: w.tipo, texto: w.texto, href: w.href || null, pagina: w.pagina || null };
  }
  return null;
}

export function sinaisDe(c, anoAtual = new Date().getFullYear()) {
  const s = { anosNoMercado: null, anosTrecho: null, contratando: c.contratando || null, avaliacoes: c.avaliacoes || null, franquia: c.franquia || null, chat: c.chat || null };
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
