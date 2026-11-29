// RT-A-03 (média, equipe vermelha do I-09): o id da conta era aparado e cortado antes de servir de chave, e duas
// contas viravam uma, com a prévia dizendo "confere". Agora o id vale como veio; acima de 200 caracteres,
// a conta vai para a quarentena.
import { describe, expect, it } from 'vitest';
import { cofreAberto } from '@/infra/test-helpers';
import { arquivoBeta20, lanc } from './beta20-util';

describe('[RT-A-03] "confere" mente com ids parecidos', () => {
  it('ids que só diferem por espaço', async () => {
    const { s } = await cofreAberto();
    const plano = s.previewBeta20(
      arquivoBeta20({
        accounts: [
          { id: 'a', name: 'Banco A' },
          { id: ' a', name: 'Banco B' },
        ],
        transactions: [lanc({ accountId: 'a' }), lanc({ accountId: ' a', amountCents: 5000 })],
      }),
    );
    const linha = plano.spaces[0]?.accounts.find((c) => c.name === 'Banco A');
    expect(linha?.razaoCents).toBe(100);
  });

  it('ids longos demais vão para a quarentena, sem juntar contas', async () => {
    const { s } = await cofreAberto();
    const base = 'x'.repeat(200);
    const plano = s.previewBeta20(
      arquivoBeta20({
        accounts: [
          { id: `${base}1`, name: 'Banco A' },
          { id: `${base}2`, name: 'Banco B' },
        ],
        transactions: [lanc({ accountId: `${base}1` }), lanc({ accountId: `${base}2`, amountCents: 5000 })],
      }),
    );
    expect(plano.spaces[0]?.accounts ?? []).toEqual([]);
    expect(plano.quarantine.filter((q) => q.label.startsWith('Conta')).length).toBe(2);
  });
});
