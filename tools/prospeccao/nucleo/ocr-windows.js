import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * OCR do próprio Windows (Windows.Media.Ocr), em português, sem internet e sem custo.
 * O script vai como -EncodedCommand: não grava .ps1 nem mexe na política de execução.
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`' + String.raw`1' })[0]
function Esperar($op, [Type]$tipo) { $t = $asTask.MakeGenericMethod($tipo).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$arquivo = Esperar ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:OCR_ARQUIVO)) ([Windows.Storage.StorageFile])
$fluxo = Esperar ($arquivo.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
try {
  $decodificador = Esperar ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($fluxo)) ([Windows.Graphics.Imaging.BitmapDecoder])
  # Texto do Instagram no print é pequeno: ampliar (até o limite do OCR) melhora muito a leitura.
  $maior = [Math]::Max($decodificador.PixelWidth, $decodificador.PixelHeight)
  $escala = [Math]::Min([double]$env:OCR_ESCALA, ([Windows.Media.Ocr.OcrEngine]::MaxImageDimension - 1) / $maior)
  $transf = New-Object Windows.Graphics.Imaging.BitmapTransform
  $transf.ScaledWidth = [uint32][Math]::Floor($decodificador.PixelWidth * $escala)
  $transf.ScaledHeight = [uint32][Math]::Floor($decodificador.PixelHeight * $escala)
  $transf.InterpolationMode = [Windows.Graphics.Imaging.BitmapInterpolationMode]::Fant
  $imagem = Esperar ($decodificador.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied, $transf, [Windows.Graphics.Imaging.ExifOrientationMode]::IgnoreExifOrientation, [Windows.Graphics.Imaging.ColorManagementMode]::DoNotColorManage)) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $motor = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('pt-BR'))
  if (-not $motor) { $motor = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  if (-not $motor) { throw 'Sem idioma de OCR instalado no Windows.' }
  $resultado = Esperar ($motor.RecognizeAsync($imagem)) ([Windows.Media.Ocr.OcrResult])
  $resultado.Lines | ForEach-Object { $_.Text }
} finally { $fluxo.Dispose() }
`;

const COMANDO = Buffer.from(SCRIPT, 'utf16le').toString('base64');

export function ocrDisponivel() {
  return process.platform === 'win32';
}

/**
 * Lê o texto de uma imagem (PNG/JPEG). O arquivo temporário é apagado em seguida.
 * @param {Buffer} imagem
 * @param {{pastaTemp:string, tempoMs?:number}} op
 * @returns {Promise<string>} linhas reconhecidas, separadas por \n
 */
export function lerTextoDaImagem(imagem, { pastaTemp, tempoMs = 60000, escala = 3 }) {
  if (!ocrDisponivel()) return Promise.reject(new Error('A leitura de print usa o OCR do Windows; neste sistema, cole o texto do perfil.'));
  fs.mkdirSync(pastaTemp, { recursive: true });
  const arquivo = path.join(pastaTemp, `ocr-${crypto.randomBytes(6).toString('hex')}.img`);
  fs.writeFileSync(arquivo, imagem);
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', COMANDO], {
      env: { ...process.env, OCR_ARQUIVO: arquivo, OCR_ESCALA: String(escala) }, timeout: tempoMs, windowsHide: true, maxBuffer: 4_000_000, encoding: 'utf8',
    }, (erro, saida, falha) => {
      try { fs.unlinkSync(arquivo); } catch { /* já removido */ }
      if (erro) {
        // Com -EncodedCommand o PowerShell devolve o erro em CLIXML: fica só o texto da primeira mensagem.
        const bruto = String(falha || erro.message);
        const msg = (/<S S="Error">([^<]*)<\/S>/.exec(bruto)?.[1] || bruto).replace(/_x000D__x000A_/g, ' ').trim();
        return reject(new Error(`O OCR do Windows não leu a imagem: ${msg}`));
      }
      resolve(saida.replace(/^﻿/, '').replace(/\r/g, '').trim());
    });
  });
}

/** data:image/...;base64,... → Buffer (só PNG, JPEG ou WebP). */
export function imagemDeDataUrl(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || '').trim());
  if (!m) throw new Error('Imagem inválida: cole um print (PNG ou JPEG).');
  return Buffer.from(m[2], 'base64');
}
