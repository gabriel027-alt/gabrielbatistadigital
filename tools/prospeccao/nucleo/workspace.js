import fs from 'node:fs';
import path from 'node:path';
import { Colecao, lerJSON, gravarJSON, comTrava } from './armazenamento.js';
import { Registro } from './registro.js';
import { pastaWorkspace, RAIZ_FERRAMENTA } from './caminhos.js';
import * as dpapi from '../seguranca/dpapi.js';

export const COFRE_DPAPI = { proteger: dpapi.proteger, desproteger: dpapi.desproteger };

/**
 * Um workspace = uma empresa. Tudo o que é dela fica na própria pasta:
 * tema, regras, textos, leads, provas, rascunhos, fila, supressão, registro e métricas.
 */
export class Workspace {
  /**
   * @param {string} id
   * @param {{pasta?:string, relogio?:()=>number, cofre?:{proteger:(s:string)=>string, desproteger:(s:string)=>string}}} [opcoes]
   */
  constructor(id, opcoes = {}) {
    this.id = id;
    this.pasta = opcoes.pasta || pastaWorkspace(id);
    this.relogio = opcoes.relogio || Date.now;
    this.cofre = opcoes.cofre || COFRE_DPAPI;
    this._privado = null;
    fs.mkdirSync(this.pasta, { recursive: true });
    const c = (nome, prefixo) => new Colecao(this.pasta, nome, prefixo, this.relogio);
    this.leads = c('leads', 'lead');
    this.buscas = c('buscas', 'busca');
    this.analises = c('analises', 'anl');
    this.provas = c('provas', 'prova');
    this.rascunhos = c('rascunhos', 'rasc');
    this.fila = c('fila', 'fila');
    this.registro = new Registro(this.pasta, this.relogio);
  }

  /** Cria o workspace a partir de um modelo sem dados pessoais, se ainda não existir. */
  static garantir(id, modelo = 'workspace-gabriel', opcoes = {}) {
    const ws = new Workspace(id, opcoes);
    const arquivo = path.join(ws.pasta, 'workspace.json');
    if (!fs.existsSync(arquivo)) {
      const base = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', modelo, 'workspace.json'), null);
      if (!base) throw new Error(`modelo ausente: ${modelo}`);
      base.id = id;
      gravarJSON(arquivo, base);
      fs.copyFileSync(path.join(RAIZ_FERRAMENTA, 'modelos', modelo, 'textos.json'), path.join(ws.pasta, 'textos.json'));
      ws.registro.anotar({ acao: 'workspace-criado', regra: 'instalacao', detalhe: { modelo, ensaio: base.regras.ensaio } });
    }
    return ws;
  }

  get pastaCapturas() {
    return path.join(this.pasta, 'capturas');
  }

  config() {
    return lerJSON(path.join(this.pasta, 'workspace.json'), null);
  }

  salvarConfig(config) {
    gravarJSON(path.join(this.pasta, 'workspace.json'), config);
  }

  /** Lê, altera e grava a configuração sob a trava (seguro com a tela e a rodada ao mesmo tempo). */
  alterarConfig(fn) {
    return comTrava(this.pasta, () => {
      const c = this.config();
      const r = fn(c);
      this.salvarConfig(c);
      return r ?? c;
    });
  }

  /** Dados privados (endereço postal, e-mail do remetente), cifrados com DPAPI. */
  privado() {
    if (this._privado) return this._privado;
    const arquivo = path.join(this.pasta, 'privado.dpapi');
    if (!fs.existsSync(arquivo)) return (this._privado = {});
    const cifrado = fs.readFileSync(arquivo, 'utf8');
    this._privado = JSON.parse(this.cofre.desproteger(cifrado));
    return this._privado;
  }

  salvarPrivado(dados) {
    const atual = { ...this.privado(), ...dados };
    const arquivo = path.join(this.pasta, 'privado.dpapi');
    fs.writeFileSync(arquivo, this.cofre.proteger(JSON.stringify(atual)));
    this._privado = atual;
  }

  /** Modelos de texto da empresa (cópia própria; cada workspace pode ajustar os seus). */
  textos() {
    const arquivo = path.join(this.pasta, 'textos.json');
    const modelo = lerJSON(path.join(RAIZ_FERRAMENTA, 'modelos', 'workspace-gabriel', 'textos.json'), null);
    const proprio = lerJSON(arquivo, null);
    // Modelo novo (versão maior) substitui a cópia; a antiga fica guardada ao lado.
    if (proprio && (proprio.versao || 1) < (modelo.versao || 1)) {
      fs.copyFileSync(arquivo, path.join(this.pasta, `textos.v${proprio.versao || 1}.json`));
      gravarJSON(arquivo, modelo);
      this.registro.anotar({ acao: 'textos-atualizados', regra: 'modelo-novo', detalhe: { de: proprio.versao || 1, para: modelo.versao } });
      return modelo;
    }
    return proprio || modelo;
  }

  aprendizado() {
    return lerJSON(path.join(this.pasta, 'aprendizado.json'), { substituicoes: [], edicoesPorRascunho: {} });
  }

  salvarAprendizado(dados) {
    gravarJSON(path.join(this.pasta, 'aprendizado.json'), dados);
  }
}
