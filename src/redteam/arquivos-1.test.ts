// RT-A-01: arquivo da beta.20 válido, abaixo de 25 MB, com 130 mil lançamentos não importa:
// importWorkspaces fazia `gravacoes.push(...lista)` e o spread estourava a pilha (RangeError). Corrigido no I-09.
import { describe, expect, it } from 'vitest';
import { cofreAberto } from '@/infra/test-helpers';
import { BETA20_MAX_BYTES } from '@/application/beta20-file';
import { arquivoBeta20 } from './beta20-util';

describe('[RT-A-01 importação grande', () => {
  it('130 mil lançamentos (~18 MB) deveriam importar', async () => {
    const { s } = await cofreAberto();
    const transactions = Array.from({ length: 130_000 }, (_, i) => ({
      id: `t${String(i)}`,
      type: 'despesa',
      status: 'pago',
      date: i % 2 ? '2026-01-10' : '2026-02-10',
      amountCents: 100,
      accountId: 'a',
      description: `compra ${String(i)}`,
    }));
    const texto = arquivoBeta20({ accounts: [{ id: 'a', name: 'A', initialBalanceCents: 0 }], transactions });
    expect(texto.length).toBeLessThan(BETA20_MAX_BYTES);
    const plano = s.previewBeta20(texto);
    expect(plano.quarantine).toHaveLength(0);
    await expect(s.importBeta20(plano)).resolves.toBeUndefined();
  }, 300_000);
});
