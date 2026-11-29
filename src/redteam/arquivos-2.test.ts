// RT-A-02 (média, equipe vermelha do I-09): a soma podia passar do limite e a tela da prévia lançava erro;
// o espaço importado não abria. Corrigido: formatação e total do espaço aceitam qualquer inteiro seguro.
import { describe, expect, it } from 'vitest';
import { cofreAberto } from '@/infra/test-helpers';
import { formatBRL } from '@/application/format';
import { arquivoBeta20, lanc } from './beta20-util';

describe('[RT-A-02 soma acima do limite', () => {
  it('a prévia na tela (formatBRL) não pode lançar: sem error boundary, a aba fica em branco', async () => {
    const { s } = await cofreAberto();
    const plano = s.previewBeta20(
      arquivoBeta20({
        accounts: [{ id: 'a', name: 'A', initialBalanceCents: 999_999_999_999 }],
        transactions: [lanc({ amountCents: 1 })],
      }),
    );
    expect(() => plano.spaces.flatMap((e) => e.accounts.map((c) => formatBRL(c.beta20Cents)))).not.toThrow();
  });

  it('a importação não pode criar um espaço que não abre', async () => {
    const { s } = await cofreAberto();
    const plano = s.previewBeta20(
      arquivoBeta20({
        accounts: [{ id: 'a', name: 'A' }],
        transactions: [lanc({ amountCents: 999_999_999_999 }), lanc({ amountCents: 999_999_999_999 })],
      }),
    );
    let gravou = true;
    try {
      await s.importBeta20(plano);
    } catch {
      gravou = false; // recusar seria o certo
    }
    if (gravou) {
      const novo = (await s.workspaces()).find((w) => w.origin?.kind === 'beta20');
      expect(novo).toBeDefined();

      await expect(s.view(novo?.id ?? '')).resolves.toBeDefined();
    }
  }, 60_000);
});
