import { avaliarRascunho } from '../qualidade/pipeline.js';
import { situacaoPais, fusoDoLead, liberadosDoCanal } from './paises.js';
import { validarNumeroProspeccao, NUMERO_PRINCIPAL } from './whatsapp.js';
import { situacaoLimite } from './limite.js';
import { Supressao } from './supressao.js';
import { classificarNivel, ROTULO_NIVEL } from './nivel.js';
import { proximaManha } from './agenda.js';
import { MARCADORES, montarCorpo } from '../qualidade/texto.js';
import { nomeEquipe, nomeConfiavel } from '../escrita/escritor-modelo.js';
import { pareceTitulo } from '../busca/nome.js';

/**
 * Lista de verificação do envio. O botão Aprovar só acende com todos os itens ✓,
 * e o servidor confere tudo de novo no clique (a interface não consegue pular).
 */
export function listaDeVerificacao(ws, rascunhoId, agoraMs = ws.relogio()) {
  const rascunho = ws.rascunhos.obter(rascunhoId);
  if (!rascunho) throw new Error('rascunho não encontrado');
  const lead = ws.leads.obter(rascunho.leadId);
  const config = ws.config();
  const privado = ws.privado();
  const provas = ws.provas.filtrar((p) => p.leadId === lead.id && !p.obsoleta);
  const qualidade = avaliarRascunho({ rascunho, provas, leadId: lead.id, aprendizado: ws.aprendizado() });
  const camada = (id) => qualidade.camadas.find((c) => c.id === id);
  const canal = rascunho.canal || lead.canal || 'email';
  const whats = canal === 'whatsapp';
  const pais = situacaoPais(lead.pais, liberadosDoCanal(config, canal), canal);
  const limite = situacaoLimite(ws, agoraMs, canal);
  const supr = new Supressao(ws.pasta, ws.relogio).conferirLead(lead);
  const textoTodo = `${rascunho.assunto}\n${montarCorpo(rascunho.frases)}`;
  const nivel = classificarNivel({ texto: textoTodo, primeiroContato: true });
  const assinatura = rascunho.frases.filter((f) => f.tipo === 'assinatura').map((f) => f.texto).join('\n');
  const precisaEndereco = pais.requisitos.includes('endereco_postal') || !pais.liberado;
  const enderecoOk = Boolean(privado.enderecoPostal?.trim()) && assinatura.includes(MARCADORES.endereco);
  const remetenteOk = Boolean(privado.emailRemetente?.trim()) && assinatura.includes(MARCADORES.email);
  const recusaOk = !camada('estilo').problemas.some((p) => p.mensagem.startsWith('linha de recusa'));
  const idiomaOk = !camada('estilo').problemas.some((p) => p.severidade === 'bloqueio' && !p.mensagem.startsWith('linha de recusa'));

  // Nome: se a saudação usa o nome da empresa, ele não pode parecer título de página e precisa ser confiável.
  const saud = rascunho.frases.find((f) => f.tipo === 'saudacao')?.texto || '';
  const equipe = nomeEquipe(lead.empresa || '');
  const usaNome = !lead.contatoNome && equipe && saud.toLowerCase().includes(equipe.toLowerCase());
  const corpoSaud = saud.replace(/,?\s*tudo bem\??\s*$/i, '').replace(/^(hi|hello|dear|hola|olá|oi|bom dia|boa tarde)[,:]?\s*/i, '').replace(/\s*(team|equipo de|equipe da|equipa da|pessoal da|pessoal do)\s*/gi, ' ').replace(/[,:.]$/, '').trim();
  const saudParecetitulo = corpoSaud.length > 0 && !lead.contatoNome && pareceTitulo(corpoSaud, lead);
  const nomeOk = !saudParecetitulo && (!usaNome || nomeConfiavel(lead));
  // Conferência humana: cada prova citada (fora a captura da visita) foi olhada na captura.
  const provaWhats = provas.find((p) => p.codigo === 'whatsapp-publico');
  const idsCitados = [...new Set([...rascunho.frases.flatMap((f) => f.provaIds || []), ...(whats && provaWhats ? [provaWhats.id] : [])])];
  const citadas = idsCitados.map((id) => provas.find((p) => p.id === id)).filter((p) => p && p.tipo !== 'captura');
  // WhatsApp: o chip de prospecção, nunca o número principal.
  const chip = privado.numeroProspeccao ? validarNumeroProspeccao(privado.numeroProspeccao) : { ok: false, erro: 'preencha o número de prospecção em Configurações' };
  const numeroLead = lead.whatsapp?.numero;
  const contatoOk = whats ? Boolean(numeroLead && provaWhats && numeroLead !== NUMERO_PRINCIPAL && provaWhats.valor?.numero === numeroLead) : Boolean(lead.emails?.length);
  const naoConferidas = citadas.filter((p) => !p.conferida);

  const itens = [
    { id: 'nome', rotulo: 'Nome da empresa conferido', ok: nomeOk, detalhe: nomeOk ? (usaNome ? `"${equipe}" (${lead.empresaFonte || 'conferido'})` : 'saudação sem nome da empresa') : `"${saudParecetitulo ? corpoSaud : equipe}" parece título de página ou não foi conferido; confirme o nome no lead ou use saudação neutra` },
    { id: 'conferido', rotulo: 'Achados conferidos na captura', ok: naoConferidas.length === 0, detalhe: naoConferidas.length ? `${naoConferidas.length} de ${citadas.length} ainda sem "Conferi na captura"` : `${citadas.length} conferido(s)` },
    { id: 'prova', rotulo: 'Prova', ok: camada('prova').ok, detalhe: camada('prova').ok ? 'toda frase factual tem prova' : `${qualidade.frasesSemProva.length} frase(s) sem prova válida` },
    { id: 'vicios', rotulo: 'Revisão de vícios de IA', ok: camada('humanizador').ok && camada('copy').ok && camada('ouro').ok, detalhe: [camada('humanizador'), camada('copy'), camada('ouro')].flatMap((c) => c.problemas.filter((p) => p.severidade === 'bloqueio')).map((p) => p.mensagem)[0] || 'sem bloqueios' },
    { id: 'idioma', rotulo: 'Idioma', ok: idiomaOk, detalhe: idiomaOk ? `texto em ${rascunho.idioma}` : camada('estilo').problemas.find((p) => p.severidade === 'bloqueio')?.mensagem },
    // Sequência do WhatsApp: a 1ª mensagem abre com um elogio verdadeiro (anotado por você ou ponto forte medido).
    ...(rascunho.sequencia ? [(() => {
      const ok = rascunho.frases.some((f) => f.paragrafo === 0 && f.tipo === 'forca');
      return { id: 'elogio', rotulo: 'Elogio na 1ª mensagem', ok, detalhe: ok ? 'observação real sobre o trabalho' : 'anote o que chamou sua atenção no perfil ou no site (campo "Elogio")' };
    })()] : []),
    { id: 'recusa', rotulo: 'Linha de recusa', ok: recusaOk, detalhe: recusaOk ? 'presente e no padrão do idioma' : 'ausente' },
    whats
      ? { id: 'remetente', rotulo: 'Chip de prospecção', ok: chip.ok, detalhe: chip.ok ? `envia do chip final ${chip.numero.slice(-4)} (nunca do número principal)` : chip.erro }
      : { id: 'endereco', rotulo: 'Endereço', ok: !precisaEndereco || (enderecoOk && remetenteOk), detalhe: enderecoOk && remetenteOk ? 'endereço postal e e-mail na assinatura' : 'preencha endereço postal e e-mail em Configurações e mantenha os marcadores na assinatura' },
    { id: 'pais', rotulo: 'País liberado', ok: pais.liberado, detalhe: pais.motivo },
    { id: 'limite', rotulo: whats ? 'Dentro do limite do dia (WhatsApp)' : 'Dentro do limite do dia', ok: limite.dentro, detalhe: `${limite.usados}/${limite.limite} hoje` },
    { id: 'supressao', rotulo: 'Fora da lista de recusa', ok: !supr.suprimido, detalhe: supr.suprimido ? `recusou em ${supr.por.data.slice(0, 10)}` : 'nunca recusou' },
    { id: 'contato', rotulo: 'Destinatário', ok: contatoOk, detalhe: whats ? (contatoOk ? `WhatsApp público, com o lugar onde foi achado (${provaWhats.valor?.ondeTexto || 'site'})` : 'sem WhatsApp público com prova de onde foi achado') : (lead.emails?.length ? 'e-mail público encontrado no site' : 'sem e-mail público') },
    { id: 'nivel', rotulo: 'Nível', ok: nivel.nivel !== 'so-voce', detalhe: `${ROTULO_NIVEL[nivel.nivel]}: ${nivel.motivos.join('; ')}` },
    { id: 'pausa', rotulo: 'Ferramenta ativa', ok: !config.regras.pausado, detalhe: config.regras.pausado ? `pausada: ${config.regras.pausaMotivo || 'pelo usuário'}` : 'não pausada' },
  ];
  const fuso = fusoDoLead(lead.pais, lead.regiao);
  const janela = whats ? (config.regras.janelaEnvioWhatsapp || { inicio: '09:00', fim: '11:30', diasUteis: true }) : config.regras.janelaEnvio;
  return {
    canal,
    liberado: itens.every((i) => i.ok),
    itens,
    qualidade,
    nivel,
    ensaio: Boolean(config.regras.ensaio),
    agendamento: { fuso, quando: proximaManha(agoraMs, fuso, janela) },
  };
}

/**
 * Aprovar. Primeiro contato nunca sai sozinho: aprovar não envia nada.
 * Gera o texto final e um lembrete na manhã do destinatário; quem envia é o usuário, no Gmail.
 * Em modo de ensaio, só registra o que faria.
 */
export function aprovar(ws, rascunhoId, ator = 'usuario') {
  const agora = ws.relogio();
  const lista = listaDeVerificacao(ws, rascunhoId, agora);
  if (!lista.liberado) {
    const faltam = lista.itens.filter((i) => !i.ok).map((i) => i.rotulo);
    ws.registro.anotar({ acao: 'aprovacao-recusada', regra: 'lista-de-verificacao', ator, alvo: rascunhoId, detalhe: { faltam } });
    const erro = new Error(`Aprovação bloqueada: ${faltam.join(', ')}`);
    erro.faltam = faltam;
    throw erro;
  }
  const rascunho = ws.rascunhos.obter(rascunhoId);
  if (lista.ensaio) {
    ws.registro.anotar({ acao: 'ensaio-aprovacao', regra: 'modo-ensaio', ator, alvo: rascunhoId, detalhe: { faria: lista.canal === 'whatsapp' ? 'agendar lembrete e liberar o link wa.me (envio manual pelo chip)' : 'agendar lembrete e liberar texto para o Gmail', quando: new Date(lista.agendamento.quando).toISOString() } });
    return { ensaio: true, lista };
  }
  const item = ws.fila.inserir({
    rascunhoId,
    leadId: rascunho.leadId,
    aprovadoEm: new Date(agora).toISOString(),
    aprovadoPor: ator,
    agendadoPara: new Date(lista.agendamento.quando).toISOString(),
    fusoDestino: lista.agendamento.fuso,
    estado: 'agendado',
    canal: lista.canal,
    ensaio: false,
    nivel: lista.nivel.nivel,
  });
  ws.rascunhos.atualizar(rascunhoId, { estado: 'aprovado' });
  ws.leads.atualizar(rascunho.leadId, { estado: 'aprovado' });
  ws.registro.anotar({ acao: 'aprovado', regra: 'primeiro-contato-com-aprovacao', ator, alvo: rascunhoId, detalhe: { filaId: item.id, agendadoPara: item.agendadoPara, variante: rascunho.variante } });
  return { ensaio: false, item, lista };
}
