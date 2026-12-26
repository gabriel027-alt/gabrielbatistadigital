// CNPJs novos: negócios abertos há pouco, pela base aberta oficial da Receita Federal (teste de 28/12/2026).
// Fonte: compartilhamento público da Receita (arquivos.receitafederal.gov.br, pasta Dados/Cadastros/CNPJ/<AAAA-MM>),
// atualizado uma vez por mês, grátis e sem cadastro. Os arquivos Estabelecimentos0..9.zip (~5 GB no total) são lidos
// em fluxo, enquanto chegam: nada é gravado em disco além das linhas que passam no filtro.
// Por isso a varredura é MENSAL (cnpjs --varrer) e guarda o resultado; a caça diária só escolhe dessa lista.
import https from 'node:https';
import zlib from 'node:zlib';

export const SERVIDOR = 'arquivos.receitafederal.gov.br';
export const COMPARTILHAMENTO = 'gn672Ad4CF8N6TK';
const BASE = '/public.php/webdav/Dados/Cadastros/CNPJ/';

/** CNAEs dos nichos ativos da memória (só a atividade principal conta). */
export const CNAES = {
  '9313100': 'academia ou estúdio (condicionamento físico, pilates)',
  '9602502': 'estética e cuidados com a beleza',
  '8630504': 'odontologia',
  '8650099': 'profissional de saúde (biomedicina, harmonização)',
  '8690901': 'práticas integrativas',
};

const auth = 'Basic ' + Buffer.from(`${COMPARTILHAMENTO}:`).toString('base64');

function pedir(caminho, { metodo = 'GET', cabecalhos = {} } = {}) {
  return new Promise((ok, falha) => {
    const req = https.request({ host: SERVIDOR, path: caminho, method: metodo, headers: { Authorization: auth, ...cabecalhos }, timeout: 120000 }, (res) => {
      if (res.statusCode >= 400) { res.resume(); falha(new Error(`Receita: HTTP ${res.statusCode} em ${caminho}`)); return; }
      ok({ res, req });
    });
    req.on('timeout', () => req.destroy(new Error('Receita: tempo esgotado')));
    req.on('error', falha);
    req.end();
  });
}

/** Lista as pastas mensais e devolve a mais recente (ex.: "2026-12"). */
export async function mesMaisRecente() {
  const { res } = await pedir(BASE, { metodo: 'PROPFIND', cabecalhos: { Depth: '1' } });
  let xml = '';
  for await (const p of res) xml += p;
  const meses = [...xml.matchAll(/CNPJ\/(20\d\d-\d\d)\//g)].map((m) => m[1]);
  if (!meses.length) throw new Error('Receita: nenhuma pasta mensal encontrada');
  return meses.sort().at(-1);
}

/**
 * Lê um .zip de uma entrada só, em fluxo, e chama aoLer(linha) para cada linha do CSV (latin1).
 * Entende o cabeçalho local do zip e descomprime o deflate enquanto os bytes chegam (zip64 incluso:
 * os tamanhos não são usados). Aceita uma fonte já aberta (testes) ou baixa da Receita.
 */
export async function lerZipEmFluxo(fonte, aoLer) {
  const entrada = typeof fonte === 'string' ? (await pedir(BASE + fonte)).res : fonte;
  const inflar = zlib.createInflateRaw();
  const texto = new TextDecoder('latin1');
  let resto = '';
  let cabecalho = Buffer.alloc(0);
  let pronto = false;
  let fim = false;
  let linhas = 0;
  const terminou = new Promise((ok, falha) => {
    inflar.on('data', (b) => {
      const partes = (resto + texto.decode(b, { stream: true })).split('\n');
      resto = partes.pop();
      for (const l of partes) { linhas += 1; aoLer(l.replace(/\r$/, '')); }
    });
    inflar.on('end', () => { fim = true; if (resto) { linhas += 1; aoLer(resto); } ok(linhas); entrada.destroy?.(); });
    inflar.on('error', (e) => (fim ? ok(linhas) : falha(e)));
    entrada.on('error', (e) => (fim ? null : falha(e)));
  });
  terminou.catch(() => {}); // a falha chega pelo laço abaixo; evita rejeição sem tratamento
  try {
  for await (const pedaco of entrada) {
    if (fim) break;
    if (!pronto) {
      cabecalho = Buffer.concat([cabecalho, pedaco]);
      if (cabecalho.length < 30) continue;
      if (cabecalho.readUInt32LE(0) !== 0x04034b50) throw new Error('arquivo não é um zip');
      if (cabecalho.readUInt16LE(8) !== 8) throw new Error('zip sem deflate');
      const inicio = 30 + cabecalho.readUInt16LE(26) + cabecalho.readUInt16LE(28);
      if (cabecalho.length < inicio) continue;
      pronto = true;
      const corpo = cabecalho.subarray(inicio);
      if (corpo.length && !inflar.write(corpo)) await new Promise((r) => inflar.once('drain', r));
      continue;
    }
    if (!inflar.write(pedaco)) await new Promise((r) => inflar.once('drain', r));
  }
  } catch (erro) {
    inflar.destroy();
    entrada.destroy?.();
    throw erro;
  }
  if (!fim) inflar.end();
  return terminou;
}

/** Campos do CSV da Receita: todos entre aspas, separados por ";". */
export const campos = (linha) => linha.replace(/^"|"$/g, '').split('";"');

/** Tabela de municípios da Receita (código RFB → nome). */
export async function lerMunicipios(fonte = null, mes) {
  const mapa = new Map();
  await lerZipEmFluxo(fonte || `${mes}/Municipios.zip`, (l) => { const [c, n] = campos(l); if (c && n) mapa.set(c, n); });
  return mapa;
}

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
// A base grava os telefones com 8 dígitos, sem o 9 da frente (conferido em 26/12): celular é o que começa com 6–9.
const celular = (ddd, tel) => /^\d{2}$/.test(ddd || '') && (/^9\d{8}$/.test(tel || '') || /^[6-9]\d{7}$/.test(tel || ''));
const comNove = (tel) => (tel.length === 8 ? '9' + tel : tel);

/**
 * Decide se um estabelecimento entra. Regras (do que os descartes ensinaram):
 * ativo (situação 02), matriz (filial é rede), UF pedida, CNAE principal da lista, aberto a partir de `desde` (AAAAMMDD).
 */
export function filtrarEstabelecimento(f, { ufs = ['MG'], cnaes = Object.keys(CNAES), desde, municipios }) {
  if (f.length < 28) return null;
  const [basico, ordem, dv, matriz, fantasia, situacao, , , , , inicio, cnae, , tipoLog, logradouro, numero, , bairro, cep, uf, municipio, ddd1, tel1, ddd2, tel2, , , email] = f;
  if (situacao !== '02' || matriz !== '1') return null;
  if (!ufs.includes(uf) || !cnaes.includes(cnae)) return null;
  if (desde && !(inicio >= desde)) return null;
  const cidade = municipios?.get(municipio) || municipio;
  const fone = celular(ddd1, tel1) ? ddd1 + comNove(tel1) : celular(ddd2, tel2) ? ddd2 + comNove(tel2) : null;
  return {
    cnpj: basico + ordem + dv,
    nome: fantasia?.trim() || null,
    abertura: `${inicio.slice(6, 8)}/${inicio.slice(4, 6)}/${inicio.slice(0, 4)}`,
    aberturaIso: `${inicio.slice(0, 4)}-${inicio.slice(4, 6)}-${inicio.slice(6, 8)}`,
    cnae, atividade: CNAES[cnae] || cnae,
    uf, cidade, bairro: bairro?.trim() || null, cep,
    endereco: [tipoLog, logradouro, numero].filter(Boolean).join(' ').trim(),
    celular: fone,
    temFixo: !fone && Boolean(tel1 || tel2),
    email: email?.trim().toLowerCase() || null,
  };
}

/**
 * Varre o mês inteiro (10 arquivos) e devolve os estabelecimentos que passam.
 * `dias`: quantos dias antes da data da base contam como "novo". aoProgresso(arquivo, lidas, achados).
 */
export async function varrerMes({ mes, dias = 90, ufs = ['MG'], cnaes = Object.keys(CNAES), aoProgresso = () => {}, abrir = (n) => n, parcial = null, aoTerminarArquivo = () => {}, tentativas = 3, esperaMs = 15000 } = {}) {
  const alvo = mes || (await mesMaisRecente());
  const municipios = await lerMunicipios(abrir(`${alvo}/Municipios.zip`), alvo);
  const base = new Date(`${alvo}-01T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() - dias);
  const desde = base.toISOString().slice(0, 10).replace(/-/g, '');
  // Retomada: arquivos já lidos numa tentativa anterior do mesmo mês e janela não são lidos de novo.
  const pronto = parcial?.mes === alvo && parcial?.desde === desde ? parcial : { mes: alvo, desde, feitos: [], achados: [] };
  const achados = [...pronto.achados];
  const feitos = new Set(pronto.feitos);
  for (let i = 0; i < 10; i += 1) {
    if (feitos.has(i)) continue;
    const nome = `${alvo}/Estabelecimentos${i}.zip`;
    for (let t = 1; ; t += 1) {
      const doArquivo = [];
      try {
        const lidas = await lerZipEmFluxo(abrir(nome), (l) => {
          const e = filtrarEstabelecimento(campos(l), { ufs, cnaes, desde, municipios });
          if (e) doArquivo.push(e);
        });
        achados.push(...doArquivo);
        feitos.add(i);
        aoTerminarArquivo({ mes: alvo, desde, feitos: [...feitos], achados });
        aoProgresso(nome, lidas, achados.length);
        break;
      } catch (erro) {
        if (t >= tentativas) throw new Error(`${nome}: ${erro.message} (depois de ${t} tentativas; rode de novo para retomar)`);
        aoProgresso(nome, `falhou (${erro.message}), tentativa ${t + 1} de ${tentativas}`, achados.length);
        await new Promise((r) => setTimeout(r, esperaMs));
      }
    }
  }
  return { mes: alvo, desde, achados };
}

/** Escolhe os melhores para o dia: cidade pedida, com celular e nome fantasia primeiro, os mais novos antes. */
export function escolherDoDia(achados, { cidades = [], ja = new Set(), max = 3 } = {}) {
  const alvo = new Set(cidades.map(sem));
  return achados
    .filter((e) => !ja.has(e.cnpj) && (!alvo.size || alvo.has(sem(e.cidade))))
    .sort((a, b) => Number(Boolean(b.celular)) - Number(Boolean(a.celular)) || Number(Boolean(b.nome)) - Number(Boolean(a.nome)) || b.aberturaIso.localeCompare(a.aberturaIso))
    .slice(0, max);
}
