import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { lerPerfil, numeroAbreviado, dataPublicacao } from '../busca/ler-perfil.js';
import { lerTextoDaImagem, imagemDeDataUrl, ocrDisponivel } from '../nucleo/ocr-windows.js';
import { criarServidor } from '../interface/servidor.js';
import { criarWsTeste, entrar, pastaTemporaria } from './ajuda.js';

// Perfis fictícios. Números de telefone montados em tempo de execução.
const fone = ['(31) 9', '8888', '-7777'].join('');
const HOJE = new Date(Date.UTC(2026, 11, 6, 12));

/** Texto como sai do Ctrl+A, Ctrl+C num perfil aberto no navegador (números em linhas separadas). */
const COPIADO = [
  'clinica.exemplo', 'Seguir', 'Enviar mensagem',
  '320', 'publicações', '12,5 mil', 'seguidores', 'A seguir 444',
  'Dra. Exemplo Silva', 'Saúde/Beleza', 'Harmonização facial | Naturalidade', 'Belo Horizonte e Montes Claros',
  'CRO|MG 12345 | @cursoexemplo', 'AGENDAMENTOS 👇', 'bit.ly/abc123',
  'Destaques', 'PUBLICAÇÕES', 'REELS', 'Linha de legenda com outro-site.com.br',
].join('\n');

test('números do Instagram: mil, mi, ponto de milhar e K', () => {
  assert.equal(numeroAbreviado('76,7', 'mil'), 76700);
  assert.equal(numeroAbreviado('76.7', 'mi'), 76700, 'OCR leu "mil" como "mi": clínica não tem 76 milhões');
  assert.equal(numeroAbreviado('1,2', 'mi'), 1200000);
  assert.equal(numeroAbreviado('1.234'), 1234);
  assert.equal(numeroAbreviado('12.5', 'K'), 12500);
});

test('texto copiado do perfil: seguidores, link, bio, chamada para agendar e registro; a legenda dos posts fica fora', () => {
  const r = lerPerfil(COPIADO, { usuario: 'clinica.exemplo', hoje: HOJE });
  assert.equal(r.campos.seguidores, '12500');
  assert.equal(r.campos.publicacoes, '320');
  assert.equal(r.campos.linkBio, 'https://bit.ly/abc123');
  assert.match(r.campos.bioTexto, /^Dra\. Exemplo Silva\nSaúde\/Beleza\nHarmonização facial/);
  assert.match(r.campos.bioTexto, /bit\.ly\/abc123$/, 'a bio termina no link');
  assert.doesNotMatch(r.campos.bioTexto, /Seguir|A seguir|Destaques|outro-site/);
  assert.equal(r.campos.bioTemAgendar, 'sim');
  assert.equal(r.registro, 'CRO-MG 12345');
  assert.equal(r.usuarioConfere, true);
  assert.equal(r.campos.ultimaPublicacao, undefined);
  assert.ok(r.avisos.some((a) => /data do último post/.test(a)));
});

test('perfil de outra pessoa, OCR com "bit-ly", WhatsApp na bio e link do Instagram ignorado', () => {
  const ocr = ['instagram.com/outra.clinica/', 'outra.clinica', '98 publicaçõe 2.310 seg-lidores 150 seguindo', 'Clínica Outra', `Agende: ${fone}`, '@ bit-ly/Xy9'].join('\n');
  const r = lerPerfil(ocr, { usuario: 'clinica.exemplo', origem: 'print', hoje: HOJE });
  assert.equal(r.usuarioConfere, false);
  assert.ok(r.avisos.some((a) => /Não achei @clinica\.exemplo/.test(a)));
  assert.ok(r.avisos.some((a) => /OCR do Windows: confira/.test(a)));
  assert.equal(r.campos.seguidores, '2310');
  assert.equal(r.campos.linkBio, 'https://bit.ly/Xy9');
  assert.equal(r.campos.whatsappNumero, ['+55 31 9', '8888', '-7777'].join(''));
});

test('print de um post: só a data; bio e link do perfil não são apagados', () => {
  const post = ['clinica.exemplo', 'Seguir', 'Resultado natural, link na bio: outro-site.com.br', '3 de dezembro', '06/12/2026', '12:30'].join('\n');
  const r = lerPerfil(post, { usuario: 'clinica.exemplo', origem: 'print', hoje: HOJE });
  assert.equal(r.campos.ultimaPublicacao, '2026-12-03');
  assert.equal(r.campos.linkBio, undefined);
  assert.equal(r.campos.bioTexto, undefined);
  assert.equal(dataPublicacao('há 2 semanas', HOJE), '2026-11-22');
  assert.equal(dataPublicacao('3 d', HOJE), '2026-12-03');
  assert.equal(dataPublicacao('20 de dezembro', HOJE), '2025-12-20', 'sem ano e no futuro: ano passado');
  assert.equal(dataPublicacao('November 30, 2026', HOJE), '2026-11-30');
  assert.equal(dataPublicacao('Marque 2 horários', HOJE), null);
  assert.equal(dataPublicacao('06/12/2026 12:30', HOJE), null, 'relógio do Windows no print não é data de post');
});

test('rota /api/ler-perfil: texto, print (OCR injetado) e CSRF; nada é salvo', async (t) => {
  const ws = criarWsTeste();
  const lead = ws.leads.inserir({ empresa: 'Clínica Exemplo', cidade: 'Belo Horizonte', regiao: 'MG', pais: 'BR', idioma: 'pt-BR', nicho: 'harmonização', canal: 'whatsapp', emails: [], estado: 'conferir', motivos: [], fonte: 'instagram', instagram: { usuario: 'clinica.exemplo' } });
  const lidos = [];
  const app = criarServidor({ ws, porta: 0, ocrFn: async (img) => { lidos.push(img.length); return COPIADO; } });
  const { url } = await app.iniciar();
  t.after(() => app.parar());
  const cli = await entrar(url);
  const pagina = await (await cli.pedir(`/lead/${lead.id}`)).text();
  assert.match(pagina, /data-ler-perfil="lead_/);
  assert.match(pagina, /Ctrl\+A, Ctrl\+C/);

  const r1 = await cli.pedir('/api/ler-perfil', { metodo: 'POST', corpo: { _csrf: cli.csrf, lead: lead.id, texto: COPIADO } });
  assert.equal(r1.status, 200);
  const j1 = await r1.json();
  assert.equal(j1.origem, 'texto');
  assert.equal(j1.campos.seguidores, '12500');

  const png = `data:image/png;base64,${Buffer.from('falso').toString('base64')}`;
  const j2 = await (await cli.pedir('/api/ler-perfil', { metodo: 'POST', corpo: { _csrf: cli.csrf, lead: lead.id, print: png } })).json();
  assert.equal(j2.origem, 'print');
  assert.equal(lidos.length, 1);

  const r3 = await cli.pedir('/api/ler-perfil', { metodo: 'POST', corpo: { _csrf: cli.csrf, lead: lead.id, print: 'data:text/html;base64,AAAA' } });
  assert.equal(r3.status, 400);
  assert.match((await r3.json()).erro, /Imagem inválida/);

  const r4 = await cli.pedir('/api/ler-perfil', { metodo: 'POST', corpo: { _csrf: 'errado', texto: COPIADO } });
  assert.equal(r4.status, 403);
  assert.equal(ws.leads.obter(lead.id).instagram.seguidores, undefined, 'ler não salva: o Gabriel confere e salva');
});

test('OCR do Windows lê uma imagem gerada (só no Windows)', { skip: !ocrDisponivel() }, async () => {
  const pasta = pastaTemporaria('ocr');
  const arquivo = path.join(pasta, 'perfil.png');
  // Imagem com texto desenhada pelo próprio Windows (System.Drawing), sem dado real.
  const ps = `Add-Type -AssemblyName System.Drawing; $b = New-Object System.Drawing.Bitmap 900,200; $g = [System.Drawing.Graphics]::FromImage($b); $g.Clear([System.Drawing.Color]::White); $f = New-Object System.Drawing.Font('Arial', 28); $g.DrawString('320 publicações 12,5 mil seguidores', $f, [System.Drawing.Brushes]::Black, 10, 20); $g.DrawString('bit.ly/abc123', $f, [System.Drawing.Brushes]::Black, 10, 100); $b.Save('${arquivo.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true });
  const texto = await lerTextoDaImagem(fs.readFileSync(arquivo), { pastaTemp: pasta });
  const r = lerPerfil(texto, { origem: 'print' });
  assert.equal(r.campos.seguidores, '12500', texto);
  assert.equal(r.campos.linkBio, 'https://bit.ly/abc123', texto);
  assert.deepEqual(fs.readdirSync(pasta).filter((f) => f.startsWith('ocr-')), [], 'o arquivo temporário do OCR é apagado');
  assert.throws(() => imagemDeDataUrl('nada'), /Imagem inválida/);
});
