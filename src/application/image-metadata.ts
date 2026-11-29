// PRIV-08: comprovante sem metadados. Reconhece o tipo pelos primeiros bytes (nunca pelo nome ou pelo
// tipo que o navegador diz) e tira de JPEG, PNG e WebP tudo o que não é a imagem: EXIF com localização,
// XMP, comentários e textos. A tela já redesenha a foto antes; esta limpeza é a segunda barreira,
// e `imageMetadata` confere o resultado antes de qualquer gravação.

export type FileKind = 'jpeg' | 'png' | 'webp' | 'pdf';

export const MIME: Record<FileKind, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

const ascii = (b: Uint8Array, at: number, len: number) => String.fromCharCode(...b.subarray(at, at + len));

/** O tipo de verdade do arquivo, pelos bytes do começo. null se não for um dos aceitos. */
export function sniffKind(b: Uint8Array): FileKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && ascii(b, 1, 3) === 'PNG' && b[0] === 0x89) return 'png';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
  if (b.length >= 5 && ascii(b, 0, 5) === '%PDF-') return 'pdf';
  return null;
}

// JPEG: APP0 (JFIF), APP2 (perfil de cor) e APP14 (Adobe, conversão de cor) ficam; o resto dos APPn e o
// comentário saem. EXIF e XMP moram no APP1.
const JPEG_FICA = new Set([0xe0, 0xe2, 0xee]);
const jpegTira = (m: number) => (m >= 0xe1 && m <= 0xef && !JPEG_FICA.has(m)) || m === 0xfe;

interface JpegParte {
  /** null: dados comprimidos da imagem, entre um SOS e o marcador seguinte. */
  readonly marker: number | null;
  readonly start: number;
  readonly end: number;
}

/**
 * O JPEG inteiro, segmento a segmento, até o fim da imagem (EOI). O que vem depois do EOI (segunda imagem do
 * MPF, "gain map", qualquer anexo) fica de fora: pode ter EXIF próprio (RT-A-06). Lança se não fecha.
 */
function jpegPartes(b: Uint8Array): { partes: JpegParte[]; fim: number } {
  const partes: JpegParte[] = [];
  let i = 2;
  let imagem = false;
  while (i < b.length) {
    if (b[i] !== 0xff) throw new Error('JPEG malformado');
    const marker = b[i + 1] ?? 0;
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0xd9) {
      partes.push({ marker, start: i, end: i + 2 });
      if (!imagem) throw new Error('JPEG sem imagem');
      return { partes, fim: i + 2 };
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      partes.push({ marker, start: i, end: i + 2 });
      i += 2;
      continue;
    }
    if (i + 4 > b.length) throw new Error('JPEG malformado');
    const len = ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0);
    if (len < 2 || i + 2 + len > b.length) throw new Error('JPEG malformado');
    partes.push({ marker, start: i, end: i + 2 + len });
    i += 2 + len;
    if (marker === 0xda) {
      imagem = true;
      // Dados comprimidos: 0xFF só aparece seguido de 0x00 (escape), de RSTn ou de outro 0xFF.
      let j = i;
      while (j < b.length) {
        if (b[j] === 0xff) {
          const n = b[j + 1] ?? 0;
          if (n === 0x00 || (n >= 0xd0 && n <= 0xd7)) {
            j += 2;
            continue;
          }
          if (n === 0xff) {
            j += 1;
            continue;
          }
          break;
        }
        j++;
      }
      partes.push({ marker: null, start: i, end: j });
      i = j;
    }
  }
  if (!imagem) throw new Error('JPEG sem imagem');
  // Sem EOI no fim: o arquivo termina nos dados da imagem, e nada sobra depois.
  return { partes, fim: b.length };
}

function jpegLimpo(b: Uint8Array): Uint8Array {
  const { partes } = jpegPartes(b);
  const fica: Uint8Array[] = [b.subarray(0, 2)];
  for (const p of partes) if (p.marker === null || !jpegTira(p.marker)) fica.push(b.subarray(p.start, p.end));
  return juntar(fica);
}

// PNG: lista do que FICA (RT-A-06): os pedaços da imagem, da cor e da animação. Todo o resto sai, inclusive
// os que esta lista não conhece (EXIF em "caBX", "zxIf", "exIf", textos, data).
const PNG_FICA = new Set([
  'IHDR',
  'PLTE',
  'IDAT',
  'IEND',
  'tRNS',
  'cHRM',
  'gAMA',
  'iCCP',
  'sBIT',
  'sRGB',
  'cICP',
  'mDCV',
  'cLLI',
  'bKGD',
  'hIST',
  'pHYs',
  'sPLT',
  'acTL',
  'fcTL',
  'fdAT',
]);
const pngTira = (type: string) => !PNG_FICA.has(type);

function pngPedacos(b: Uint8Array): { type: string; start: number; end: number }[] {
  const out: { type: string; start: number; end: number }[] = [];
  let i = 8;
  while (i + 12 <= b.length) {
    const len = new DataView(b.buffer, b.byteOffset + i, 4).getUint32(0, false);
    const end = i + 12 + len;
    if (end > b.length) throw new Error('PNG malformado');
    const type = ascii(b, i + 4, 4);
    out.push({ type, start: i, end });
    i = end;
    if (type === 'IEND') return out;
  }
  throw new Error('PNG sem fim');
}

function pngLimpo(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [b.subarray(0, 8)];
  for (const p of pngPedacos(b)) if (!pngTira(p.type)) partes.push(b.subarray(p.start, p.end));
  return juntar(partes);
}

// WebP: lista do que FICA (RT-A-06): imagem, transparência, animação e perfil de cor. O resto sai, e as marcas
// de EXIF e XMP no VP8X são apagadas.
const WEBP_FICA = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
const webpTira = (type: string) => !WEBP_FICA.has(type);
function webpPedacos(b: Uint8Array): { type: string; start: number; end: number }[] {
  const out: { type: string; start: number; end: number }[] = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const len = new DataView(b.buffer, b.byteOffset + i + 4, 4).getUint32(0, true);
    const end = i + 8 + len + (len % 2);
    if (i + 8 + len > b.length) throw new Error('WebP malformado');
    out.push({ type: ascii(b, i, 4), start: i, end: Math.min(end, b.length) });
    i = end;
  }
  return out;
}

function webpLimpo(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [];
  for (const p of webpPedacos(b)) {
    if (webpTira(p.type)) continue;
    const pedaco = b.slice(p.start, p.end);
    if (p.type === 'VP8X' && pedaco.length > 8) pedaco[8] = (pedaco[8] ?? 0) & ~0x0c;
    partes.push(pedaco);
  }
  const corpo = juntar(partes);
  const out = new Uint8Array(12 + corpo.length);
  out.set(b.subarray(0, 12));
  const tam = 4 + corpo.length;
  new DataView(out.buffer).setUint32(4, tam, true);
  out.set(corpo, 12);
  return out;
}

function juntar(partes: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of partes) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A imagem sem metadados. Lança Error se a estrutura do arquivo não fecha. PDF não passa por aqui. */
export function stripImageMetadata(b: Uint8Array, kind: Exclude<FileKind, 'pdf'>): Uint8Array {
  if (kind === 'jpeg') return jpegLimpo(b);
  if (kind === 'png') return pngLimpo(b);
  return webpLimpo(b);
}

/** Os metadados que sobraram na imagem (nomes dos segmentos). Vazio quando está limpa. */
export function imageMetadata(b: Uint8Array, kind: Exclude<FileKind, 'pdf'>): string[] {
  if (kind === 'jpeg') {
    const { partes, fim } = jpegPartes(b);
    const nomes = partes
      .filter((p): p is JpegParte & { marker: number } => p.marker !== null && jpegTira(p.marker))
      .map((p) => (p.marker === 0xfe ? 'COM' : `APP${String(p.marker - 0xe0)}`));
    return fim < b.length ? [...nomes, 'depois do fim'] : nomes;
  }
  if (kind === 'png')
    return pngPedacos(b)
      .filter((p) => pngTira(p.type))
      .map((p) => p.type);
  return webpPedacos(b)
    .filter((p) => webpTira(p.type))
    .map((p) => p.type.trim());
}
