import { describe, expect, it } from 'vitest';
import { moneyInWords } from './extenso';

describe('valor por extenso (UT-2-02)', () => {
  it.each([
    [459000, 'quatro mil, quinhentos e noventa reais'],
    [4590, 'quarenta e cinco reais e noventa centavos'],
    [100, 'um real'],
    [1, 'um centavo'],
    [10000, 'cem reais'],
    [10100, 'cento e um reais'],
    [120000, 'mil e duzentos reais'],
    [110000, 'mil e cem reais'],
    [100000, 'mil reais'],
    [200000, 'dois mil reais'],
    [138990, 'mil, trezentos e oitenta e nove reais e noventa centavos'],
    [1500000, 'quinze mil reais'],
    [100000000, 'um milhão de reais'],
    [250000000, 'dois milhões e quinhentos mil reais'],
    [1900, 'dezenove reais'],
    [2115, 'vinte e um reais e quinze centavos'],
  ])('%i centavos → %s', (c, texto) => {
    expect(moneyInWords(c)).toBe(texto);
  });
  it('zero, negativo e inválido ficam em branco', () => {
    expect(moneyInWords(0)).toBe('');
    expect(moneyInWords(-5)).toBe('');
    expect(moneyInWords(1.5)).toBe('');
  });
});
