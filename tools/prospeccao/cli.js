#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { Workspace } from './nucleo/workspace.js';
import { pastaDados, RAIZ_REPO } from './nucleo/caminhos.js';
import { criarBackup, restaurarBackup } from './seguranca/backup.js';
import { verificarRepositorio } from './seguranca/verificar-segredos.js';
import { resumoSemanal } from './metricas/metricas.js';
import { importarDoClaudeCode, pedirAoClaudeCode } from './escrita/rascunhos.js';

const [comando, ...args] = process.argv.slice(2);
const ws = () => Workspace.garantir(process.env.PROSPECCAO_WORKSPACE || 'gabriel');

async function perguntar(texto) {
  if (process.env.PROSPECCAO_FRASE) return process.env.PROSPECCAO_FRASE;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(texto);
  rl.close();
  return r;
}

const comandos = {
  async backup() {
    const destino = args[0] || path.join(process.env.USERPROFILE || '.', 'Documents', `prospeccao-${new Date().toISOString().slice(0, 10)}.backup`);
    const frase = await perguntar('Frase da cópia (10+ caracteres; guarde num lugar seguro): ');
    const r = criarBackup(pastaDados(), destino, frase);
    console.log(`Cópia cifrada criada: ${destino} (${r.arquivos} arquivos).`);
  },
  async restaurar() {
    const [origem, destino] = args;
    if (!origem || !destino) throw new Error('uso: restaurar <arquivo.backup> <pasta-nova>');
    const frase = await perguntar('Frase da cópia: ');
    const r = restaurarBackup(origem, frase, destino);
    console.log(`Restaurado em ${destino} (${r.arquivos} arquivos). Para usar: PROSPECCAO_DADOS="${destino}".`);
  },
  'verificar-segredos'() {
    const preparados = args.includes('--preparados');
    const problemas = verificarRepositorio({ modo: preparados ? 'preparados' : 'rastreados' });
    if (!problemas.length) {
      console.log('Nenhum e-mail, endereço ou token encontrado.');
      return;
    }
    console.error('Bloqueado: dado pessoal ou segredo no código.');
    for (const p of problemas) console.error(`  ${p.arquivo}:${p.linha}  ${p.tipo}  ${p.trecho}`);
    console.error('Mova o dado para Configurações (fica em .dados/, fora do Git). Linha legítima: comentário "segredos:permitir".');
    process.exitCode = 1;
  },
  'instalar-hook'() {
    const comum = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: RAIZ_REPO, encoding: 'utf8' }).trim();
    const pasta = path.resolve(RAIZ_REPO, comum, 'hooks');
    const arquivo = path.join(pasta, 'pre-commit');
    const marca = '# prospeccao: verificar segredos';
    const trecho = `${marca}\nif [ -f tools/prospeccao/cli.js ]; then node tools/prospeccao/cli.js verificar-segredos --preparados || exit 1; fi\n`;
    if (fs.existsSync(arquivo)) {
      const atual = fs.readFileSync(arquivo, 'utf8');
      if (atual.includes(marca)) { console.log('Hook já instalado.'); return; }
      fs.appendFileSync(arquivo, `\n${trecho}`);
    } else {
      fs.mkdirSync(pasta, { recursive: true });
      fs.writeFileSync(arquivo, `#!/bin/sh\n${trecho}`, { mode: 0o755 });
    }
    console.log(`Verificação antes do commit instalada em ${arquivo}.`);
  },
  resumo() {
    console.log(resumoSemanal(ws()));
  },
  pedir() {
    if (!args[0]) throw new Error('uso: pedir <leadId>');
    console.log(pedirAoClaudeCode(ws(), args[0]).instrucao);
  },
  importar() {
    if (!args[0]) throw new Error('uso: importar <leadId>');
    const r = importarDoClaudeCode(ws(), args[0]);
    console.log(`Rascunho ${r.id} importado. Abra o lead na ferramenta para conferir a lista de verificação.`);
  },
  registro() {
    console.log(ws().registro.verificar());
  },
};

if (!comandos[comando]) {
  console.log('Comandos: backup [destino] · restaurar <arquivo> <pasta> · verificar-segredos [--preparados] · instalar-hook · resumo · pedir <leadId> · importar <leadId> · registro');
  process.exitCode = comando ? 1 : 0;
} else {
  try {
    await comandos[comando]();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
