// D-059: animações só com transform e opacity (e cores, que não mexem no layout), nas durações do
// Volume 08. Este teste lê todo o CSS da interface e falha se alguma animação voltar a mexer no layout.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'ui');

function arquivosCss(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(dir, e.name);
    if (e.isDirectory()) return arquivosCss(caminho);
    return e.name.endsWith('.css') ? [caminho] : [];
  });
}

/** Junta cada declaração `transition`/`animation` numa linha só, mesmo quando ocupa várias. */
function declaracoes(css, prop) {
  const re = new RegExp(`(?:^|[;{\\s])${prop}\\s*:([^;}]*)`, 'g');
  return [...css.matchAll(re)].map((m) => (m[1] ?? '').replace(/\s+/g, ' ').trim());
}

const css = arquivosCss(RAIZ).map((f) => ({ f: f.slice(RAIZ.length + 1), texto: readFileSync(f, 'utf8') }));
// Propriedades que só repintam ou recompõem: não refazem o layout a cada quadro.
const PERMITIDAS = new Set([
  'transform',
  'opacity',
  'color',
  'background-color',
  'border-color',
  'box-shadow',
  'outline-color',
  'none',
]);

describe('movimento da interface (D-059)', () => {
  it('encontra o CSS da interface', () => {
    expect(css.length).toBeGreaterThan(4);
  });

  it('transições só animam transform, opacity e cores', () => {
    const ruins = [];
    for (const { f, texto } of css) {
      for (const d of declaracoes(texto, 'transition')) {
        for (const parte of d.split(',')) {
          const prop = parte.trim().split(' ')[0] ?? '';
          if (!PERMITIDAS.has(prop)) ruins.push(`${f}: ${prop}`);
        }
      }
    }
    expect(ruins).toEqual([]);
  });

  it('keyframes só mexem em transform e opacity', () => {
    const ruins = [];
    for (const { f, texto } of css) {
      for (const bloco of texto.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
        for (const m of (bloco[2] ?? '').matchAll(/([a-z-]+)\s*:/g)) {
          if (!['transform', 'opacity'].includes(m[1] ?? ''))
            ruins.push(`${f} @${bloco[1] ?? ''}: ${m[1] ?? ''}`);
        }
      }
    }
    expect(ruins).toEqual([]);
  });

  it('durações vêm dos tokens (150, 220 ou 320 ms), salvo o giro de "carregando"', () => {
    const ruins = [];
    for (const { f, texto } of css) {
      for (const prop of ['transition', 'animation']) {
        for (const d of declaracoes(texto, prop)) {
          for (const ms of d.matchAll(/(\d+(?:\.\d+)?)m?s\b/g)) {
            const valor = ms[0];
            if (!d.includes('rz-spin') && valor !== '0.01ms') ruins.push(`${f}: ${prop}: ${d}`);
          }
        }
      }
    }
    expect(ruins).toEqual([]);
  });

  it('com redução de movimento, tudo fica instantâneo', () => {
    const base = css.find((c) => c.f.endsWith('base.css'))?.texto ?? '';
    expect(base).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation-duration: 0\.01ms !important/);
    expect(base).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition-duration: 0\.01ms !important/);
  });
});
