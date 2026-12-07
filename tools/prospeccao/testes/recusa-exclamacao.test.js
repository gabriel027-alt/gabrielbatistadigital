import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIAS } from '../qualidade/estilo.js';
import { revisarCopy } from '../qualidade/copy.js';

test('recusa pt-BR: aceita "é só me dizer que eu não escrevo mais" e continua exigindo recusa clara', () => {
  const re = GUIAS['pt-BR'].recusa;
  for (const ok of [
    'Se não for o momento, é só me dizer que eu não escrevo mais.',
    'Se não fizer sentido, é só me avisar que eu não te escrevo mais.',
    'Se não quiser, basta me dizer que não volto a escrever.',
    'Se não for com você, é só responder "não" que eu não escrevo mais.',
  ]) assert.match(ok, re, ok);
  for (const ruim of [
    'Qualquer coisa, é só me dizer.',
    'Se não for o momento, tudo bem.',
    'Me diga o que achou.',
  ]) assert.doesNotMatch(ruim, re, ruim);
});

test('"!" é aviso no WhatsApp e bloqueio no e-mail', () => {
  const frases = [{ paragrafo: 0, tipo: 'saudacao', texto: 'Oi, Bruna! Tudo ótimo.' }, { paragrafo: 0, tipo: 'pergunta', texto: 'Posso te mostrar?' }];
  const whats = revisarCopy({ canal: 'whatsapp', assunto: '', frases });
  assert.ok(whats.some((p) => p.severidade === 'aviso' && /exclamação/.test(p.mensagem)));
  assert.ok(!whats.some((p) => p.severidade === 'bloqueio' && /exclamação/.test(p.mensagem)));
  const email = revisarCopy({ canal: 'email', assunto: 'Seu site', frases });
  assert.ok(email.some((p) => p.severidade === 'bloqueio' && /exclamação/.test(p.mensagem)));
});
