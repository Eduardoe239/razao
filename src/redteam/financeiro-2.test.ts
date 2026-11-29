// RT-F-02 (média, equipe vermelha do I-09): total do espaço acima do limite de um lançamento derrubava a tela
// principal. Agora a tela abre; encerrar uma conta com saldo acima do limite diz por quê.
import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT } from '@/domain/money';
import { preparar } from './base';

describe('[RT-F-02] total acima do limite de um lançamento', () => {
  it('duas receitas no limite: a visão do espaço continua abrindo', async () => {
    const b = await preparar();
    const receita = (accountId: string) =>
      b.despesa({ kind: 'receita', accountId, parts: [{ categoryId: b.salario, amountCents: MAX_AMOUNT }] });
    await b.s.entries.create(b.ws.id, receita(b.banco));
    await b.s.entries.create(b.ws.id, receita(b.carteira));
    expect((await b.view()).total).toBe(100000 + 2 * MAX_AMOUNT);
  });

  it('encerrar com saldo acima do limite explica o bloqueio', async () => {
    const b = await preparar();
    await b.s.entries.create(
      b.ws.id,
      b.despesa({ kind: 'receita', parts: [{ categoryId: b.salario, amountCents: MAX_AMOUNT }] }),
    );
    await expect(
      b.s.closeAccount(b.ws.id, { accountId: b.banco, toAccountId: b.carteira, operationId: b.op() }),
    ).rejects.toThrow('passa do limite de uma transferência');
    await expect(b.view()).resolves.toBeDefined();
  });
});
