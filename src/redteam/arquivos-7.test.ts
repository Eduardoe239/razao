// RT-A-07 (baixa, equipe vermelha do I-09): nomes e descrições da beta.20 entravam com caracteres de controle
// e de direção (NUL, U+202E), que invertem o texto na tela. Agora a importação limpa, como o comprovante.
import { describe, expect, it } from 'vitest';
import { cofreAberto } from '@/infra/test-helpers';
import { arquivoBeta20, lanc } from './beta20-util';

describe('[RT-A-07] caracteres de controle nos nomes importados', () => {
  it('conta e categoria sem \\p{Cc}/\\p{Cf}', async () => {
    const { s } = await cofreAberto();
    const plano = s.previewBeta20(
      arquivoBeta20({
        accounts: [{ id: 'a', name: 'Banco\u0000 \u202eodiuqiL' }],
        categories: [{ id: 'c', name: '\u202eRTL\u0007' }],
        transactions: [lanc({ type: 'despesa', categoryId: 'c', description: 'x\u0000\u202e' })],
      }),
    );
    const nomes = [
      ...(plano.spaces[0]?.accounts.map((c) => c.name) ?? []),
      ...(plano.spaces[0]?.categoriesCreated ?? []),
    ];
    for (const n of nomes) expect(n).not.toMatch(/[\p{Cc}\p{Cf}]/u);
  });
});
