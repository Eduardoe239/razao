// RT-A-06 (média, equipe vermelha do I-09): a segunda barreira do PRIV-08 usava lista do que tirar; agora usa
// lista do que fica, e o JPEG é cortado no fim da imagem. Metadado em pedaço desconhecido não passa mais.
import { describe, expect, it } from 'vitest';
import { prepareAttachment } from '@/application/attachment-ops';

const GPS = 'GPSLatitude=-4.9708;GPSLongitude=-39.0153';
const bytes = (s: string) => new TextEncoder().encode(s);
const tem = (b: Uint8Array, s: string) => new TextDecoder('latin1').decode(b).includes(s);
const cat = (...p: Uint8Array[]) => {
  const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of p) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const o = new Uint8Array(12 + data.length);
  new DataView(o.buffer).setUint32(0, data.length);
  o.set(bytes(type), 4);
  o.set(data, 8);
  return o; // CRC zerado: o limpador não confere CRC
}
const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = (...extra: Uint8Array[]) =>
  cat(
    PNG_SIG,
    pngChunk('IHDR', new Uint8Array(13)),
    ...extra,
    pngChunk('IDAT', new Uint8Array(4)),
    pngChunk('IEND', new Uint8Array()),
  );

function webpChunk(type: string, data: Uint8Array): Uint8Array {
  const pad = data.length % 2;
  const o = new Uint8Array(8 + data.length + pad);
  o.set(bytes(type), 0);
  new DataView(o.buffer).setUint32(4, data.length, true);
  o.set(data, 8);
  return o;
}
function webp(...chunks: Uint8Array[]): Uint8Array {
  const corpo = cat(bytes('WEBP'), ...chunks);
  const o = new Uint8Array(8 + corpo.length);
  o.set(bytes('RIFF'));
  new DataView(o.buffer).setUint32(4, corpo.length, true);
  o.set(corpo, 8);
  return o;
}

const seg = (marker: number, data: Uint8Array) => {
  const o = new Uint8Array(4 + data.length);
  o[0] = 0xff;
  o[1] = marker;
  new DataView(o.buffer).setUint16(2, data.length + 2);
  o.set(data, 4);
  return o;
};
const jpeg = (...depoisDoEoi: Uint8Array[]) =>
  cat(
    new Uint8Array([0xff, 0xd8]),
    seg(0xe0, bytes('JFIF\0\x01\x01\0\0\x01\0\x01\0\0')),
    seg(0xda, new Uint8Array(6)),
    new Uint8Array([0x12, 0x34, 0xff, 0xd9]),
    ...depoisDoEoi,
  );

describe('[RT-A-06] metadado com localização sobrevive à limpeza', () => {
  it('PNG: EXIF no pedaço "caBX" (C2PA) ou "zxIf" (legado) continua lá', () => {
    for (const tipo of ['caBX', 'zxIf', 'exIf']) {
      const { bytes: limpo } = prepareAttachment(png(pngChunk(tipo, bytes(GPS))));
      expect(tem(limpo, GPS), tipo).toBe(false);
    }
  });

  it('WebP: pedaço "C2PA" ou "exif" minúsculo continua lá', () => {
    for (const tipo of ['C2PA', 'exif']) {
      const { bytes: limpo } = prepareAttachment(
        webp(webpChunk('VP8L', new Uint8Array(6)), webpChunk(tipo, bytes(GPS))),
      );
      expect(tem(limpo, GPS), tipo).toBe(false);
    }
  });

  it('JPEG: segunda imagem depois do EOI (MPF / gain map) com APP1 Exif continua lá', () => {
    const secundaria = cat(
      new Uint8Array([0xff, 0xd8]),
      seg(0xe1, bytes(`Exif\0\0${GPS}`)),
      new Uint8Array([0xff, 0xd9]),
    );
    const { bytes: limpo } = prepareAttachment(jpeg(secundaria));
    expect(tem(limpo, GPS)).toBe(false);
  });
});
