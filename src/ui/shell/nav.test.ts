import { describe, expect, it } from 'vitest';
import { AREAS, HOME, parseRoute, routeHash } from './nav';

describe('navegação em 5 áreas', () => {
  it('[COF-005] as mesmas 5 áreas em PF e PJ, com as sub-abas próprias do PJ', () => {
    expect(AREAS.map((a) => a.label)).toEqual([
      'Início',
      'Lançamentos',
      'Contas e cartões',
      'Planejamento',
      'Razão IA',
    ]);
    // D-058: só aparece sub-aba que tem conteúdo; área sem nada pronto tem uma página só.
    const subs = (id: string, k: 'PF' | 'PJ') =>
      AREAS.find((a) => a.id === id)
        ?.subs(k)
        .map((s) => s.label);
    for (const k of ['PF', 'PJ'] as const) {
      expect(subs('inicio', k)).toEqual(['Visão geral']);
      expect(subs('lancamentos', k)).toEqual(['Todos', 'Entradas', 'Saídas', 'A vencer']);
      expect(subs('contas', k)).toEqual(['Contas']);
      expect(subs('planejamento', k)).toEqual(['Planejamento']);
      expect(subs('ia', k)).toEqual(['Razão IA']);
    }
  });

  it('[COF-005] rota de sub-aba que não existe cai na primeira; rota desconhecida volta ao Início', () => {
    expect(parseRoute('#/contas/faturas', 'PJ')).toEqual({ area: 'contas', sub: 'contas' });
    expect(parseRoute('#/planejamento/metas', 'PF')).toEqual({ area: 'planejamento', sub: 'visao' });
    expect(parseRoute('#/qualquer/coisa', 'PF')).toEqual(HOME);
    expect(parseRoute('', 'PF')).toEqual(HOME);
    expect(routeHash({ area: 'ia', sub: 'resumos' })).toBe('#/ia/resumos');
    expect(parseRoute('#/config/categorias', 'PJ')).toEqual({ area: 'config', sub: 'categorias' });
    expect(parseRoute('#/config/outra', 'PF')).toEqual({ area: 'config', sub: 'espacos' });
    expect(parseRoute('#/config/ia', 'PF')).toEqual({ area: 'config', sub: 'ia' });
  });
});
