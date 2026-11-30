import { conferirProvas } from './prova.js';
import { revisarCopy } from './copy.js';
import { revisarHumanizador } from './humanizador.js';
import { revisarEstilo } from './estilo.js';
import { compararComOuro, carregarOuro } from './ouro.js';
import { revisarAprendizado } from './aprendizado.js';

/**
 * Todas as camadas de qualidade, na ordem do pedido:
 * 1 prova por frase · 2 copywriting · 3 humanizer · 4 guia do idioma · 5 exemplos de ouro · 6 aprendizado.
 * Qualquer "bloqueio" impede a aprovação. "Aviso" aparece, mas não bloqueia.
 */
export function avaliarRascunho({ rascunho, provas, leadId, aprendizado = { substituicoes: [] }, ouro = carregarOuro() }) {
  const prova = conferirProvas(rascunho.frases, provas, leadId);
  const problemasProva = prova.frases.flatMap((r) => r.problemas.map((m) => ({ severidade: 'bloqueio', frase: r.indice, mensagem: m })));
  const camadas = [
    { id: 'prova', nome: 'Prova por frase', problemas: problemasProva },
    { id: 'copy', nome: 'Copywriting', problemas: revisarCopy(rascunho) },
    { id: 'humanizador', nome: 'Vícios de IA (humanizer)', problemas: revisarHumanizador(rascunho) },
    { id: 'estilo', nome: 'Guia do idioma', problemas: revisarEstilo(rascunho) },
    { id: 'ouro', nome: 'Exemplos de ouro', problemas: compararComOuro(rascunho, ouro) },
    { id: 'aprendizado', nome: 'Suas edições anteriores', problemas: revisarAprendizado(rascunho, aprendizado) },
  ].map((c) => ({ ...c, ok: !c.problemas.some((p) => p.severidade === 'bloqueio') }));
  return {
    ok: camadas.every((c) => c.ok),
    camadas,
    frases: prova.frases,
    frasesSemProva: prova.frases.filter((f) => !f.ok).map((f) => f.indice),
  };
}
