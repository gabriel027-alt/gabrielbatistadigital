import test from 'node:test';
import assert from 'node:assert/strict';
import { montarRelatorio } from '../diagnostico/relatorio.js';

const diag = {
  achados: [
    { id: 'sem-site', etapa: 'encontrar', titulo: 'Não tem página própria', perda: 'Quem pesquisa não acha.', solucao: 'Uma página.', vimos: 'Só Instagram.', origem: 'medido' },
    { id: 'whatsapp-sem-mensagem', etapa: 'caminho', titulo: 'Conversa em branco', perda: 'Ninguém escreve.', solucao: 'Mensagem pronta.', vimos: 'Você marcou que viu isso.', origem: 'marcado' },
  ],
  perguntas: [{ pergunta: 'Quem pede orçamento e some, alguém chama de novo?' }],
};

test('relatório: prioridades, etapas e só a prova medida aparece como "O que eu vi"', () => {
  const html = montarRelatorio({ nome: 'Dra. Fulana', usuario: 'drafulana', cidade: 'Contagem', data: '20/12/2026', diag });
  assert.match(html, /<ol class="prio"><li><b>Não tem página própria<\/b><\/li><li><b>Conversa em branco/);
  assert.match(html, /O que eu vi:<\/b> Só Instagram\./);
  assert.doesNotMatch(html, /Você marcou que viu isso/);
  assert.match(html, /Quem pede orçamento e some/);
  assert.doesNotMatch(html, /A conta, com os seus números/); // sem números da cliente, sem conta
});

test('relatório: a conta só sai com os números da cliente, e a prévia entra quando existe', () => {
  const html = montarRelatorio({ nome: 'Dra. Fulana', data: '20/12/2026', diag, conta: { perdidos: '4', ticket: 600, mes: 2400, ano: 28800 }, previa: 'data:image/png;base64,AAA' });
  assert.match(html, /R\$ 2\.400 por mês/);
  assert.match(html, /Como ficaria a sua página/);
  assert.match(html, /não promete resultado/);
});
