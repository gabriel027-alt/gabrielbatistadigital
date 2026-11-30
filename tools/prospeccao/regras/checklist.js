import { avaliarRascunho } from '../qualidade/pipeline.js';
import { situacaoPais, fusoDoLead } from './paises.js';
import { situacaoLimite } from './limite.js';
import { Supressao } from './supressao.js';
import { classificarNivel, ROTULO_NIVEL } from './nivel.js';
import { proximaManha } from './agenda.js';
import { MARCADORES, montarCorpo } from '../qualidade/texto.js';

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
  const provas = ws.provas.filtrar((p) => p.leadId === lead.id);
  const qualidade = avaliarRascunho({ rascunho, provas, leadId: lead.id, aprendizado: ws.aprendizado() });
  const camada = (id) => qualidade.camadas.find((c) => c.id === id);
  const pais = situacaoPais(lead.pais, config.regras.paisesLiberados);
  const limite = situacaoLimite(ws, agoraMs);
  const supr = new Supressao(ws.pasta, ws.relogio).conferirLead(lead);
  const textoTodo = `${rascunho.assunto}\n${montarCorpo(rascunho.frases)}`;
  const nivel = classificarNivel({ texto: textoTodo, primeiroContato: true });
  const assinatura = rascunho.frases.filter((f) => f.tipo === 'assinatura').map((f) => f.texto).join('\n');
  const precisaEndereco = pais.requisitos.includes('endereco_postal') || !pais.liberado;
  const enderecoOk = Boolean(privado.enderecoPostal?.trim()) && assinatura.includes(MARCADORES.endereco);
  const remetenteOk = Boolean(privado.emailRemetente?.trim()) && assinatura.includes(MARCADORES.email);
  const recusaOk = !camada('estilo').problemas.some((p) => p.mensagem.startsWith('linha de recusa'));
  const idiomaOk = !camada('estilo').problemas.some((p) => p.severidade === 'bloqueio' && !p.mensagem.startsWith('linha de recusa'));

  const itens = [
    { id: 'prova', rotulo: 'Prova', ok: camada('prova').ok, detalhe: camada('prova').ok ? 'toda frase factual tem prova' : `${qualidade.frasesSemProva.length} frase(s) sem prova válida` },
    { id: 'vicios', rotulo: 'Revisão de vícios de IA', ok: camada('humanizador').ok && camada('copy').ok && camada('ouro').ok, detalhe: [camada('humanizador'), camada('copy'), camada('ouro')].flatMap((c) => c.problemas.filter((p) => p.severidade === 'bloqueio')).map((p) => p.mensagem)[0] || 'sem bloqueios' },
    { id: 'idioma', rotulo: 'Idioma', ok: idiomaOk, detalhe: idiomaOk ? `texto em ${rascunho.idioma}` : camada('estilo').problemas.find((p) => p.severidade === 'bloqueio')?.mensagem },
    { id: 'recusa', rotulo: 'Linha de recusa', ok: recusaOk, detalhe: recusaOk ? 'presente e no padrão do idioma' : 'ausente' },
    { id: 'endereco', rotulo: 'Endereço', ok: !precisaEndereco || (enderecoOk && remetenteOk), detalhe: enderecoOk && remetenteOk ? 'endereço postal e e-mail na assinatura' : 'preencha endereço postal e e-mail em Configurações e mantenha os marcadores na assinatura' },
    { id: 'pais', rotulo: 'País liberado', ok: pais.liberado, detalhe: pais.motivo },
    { id: 'limite', rotulo: 'Dentro do limite do dia', ok: limite.dentro, detalhe: `${limite.usados}/${limite.limite} hoje` },
    { id: 'supressao', rotulo: 'Fora da lista de recusa', ok: !supr.suprimido, detalhe: supr.suprimido ? `recusou em ${supr.por.data.slice(0, 10)}` : 'nunca recusou' },
    { id: 'contato', rotulo: 'Destinatário', ok: Boolean(lead.emails?.length), detalhe: lead.emails?.length ? 'e-mail público encontrado no site' : 'sem e-mail público' },
    { id: 'nivel', rotulo: 'Nível', ok: nivel.nivel !== 'so-voce', detalhe: `${ROTULO_NIVEL[nivel.nivel]}: ${nivel.motivos.join('; ')}` },
    { id: 'pausa', rotulo: 'Ferramenta ativa', ok: !config.regras.pausado, detalhe: config.regras.pausado ? `pausada: ${config.regras.pausaMotivo || 'pelo usuário'}` : 'não pausada' },
  ];
  const fuso = fusoDoLead(lead.pais, lead.regiao);
  return {
    liberado: itens.every((i) => i.ok),
    itens,
    qualidade,
    nivel,
    ensaio: Boolean(config.regras.ensaio),
    agendamento: { fuso, quando: proximaManha(agoraMs, fuso, config.regras.janelaEnvio) },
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
    ws.registro.anotar({ acao: 'ensaio-aprovacao', regra: 'modo-ensaio', ator, alvo: rascunhoId, detalhe: { faria: 'agendar lembrete e liberar texto para o Gmail', quando: new Date(lista.agendamento.quando).toISOString() } });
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
    ensaio: false,
    nivel: lista.nivel.nivel,
  });
  ws.rascunhos.atualizar(rascunhoId, { estado: 'aprovado' });
  ws.leads.atualizar(rascunho.leadId, { estado: 'aprovado' });
  ws.registro.anotar({ acao: 'aprovado', regra: 'primeiro-contato-com-aprovacao', ator, alvo: rascunhoId, detalhe: { filaId: item.id, agendadoPara: item.agendadoPara, variante: rascunho.variante } });
  return { ensaio: false, item, lista };
}
