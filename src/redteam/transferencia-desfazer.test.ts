// UT-7-01 (equipe de teste de usuário, rodada 1): transferência feita por engano tem "Desfazer".
import { describe, expect, it } from 'vitest';
import { preparar } from './base';

describe('[UT-7-01] desfazer transferência', () => {
  it('lista, desfaz na mesma data, some da lista e não desfaz duas vezes', async () => {
    const b = await preparar();
    await b.s.transfer(b.ws.id, {
      fromId: b.banco,
      toId: b.carteira,
      amountCents: 30000,
      feeCents: 150,
      date: '2027-03-05',
      operationId: b.op(),
    });
    const lista = await b.s.listTransfers(b.ws.id, b.carteira);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ amountCents: 30000, feeCents: 150, from: 'Banco Azul', to: 'Carteira' });
    const antes = (await b.view()).total;
    const op = b.op();
    await b.s.undoTransfer(b.ws.id, { entryId: lista[0]?.entryId ?? '', operationId: op });
    expect(await b.s.undoTransfer(b.ws.id, { entryId: lista[0]?.entryId ?? '', operationId: op })).toBe(
      'repetida',
    );
    expect((await b.saldo(b.banco))?.balance).toBe(100000);
    expect((await b.saldo(b.carteira))?.balance).toBe(0);
    expect((await b.view()).total).toBe(antes + 150);
    expect(await b.s.listTransfers(b.ws.id, b.carteira)).toEqual([]);
    await expect(
      b.s.undoTransfer(b.ws.id, { entryId: lista[0]?.entryId ?? '', operationId: b.op() }),
    ).rejects.toThrow('já foi desfeita');
    expect((await b.s.checkIntegrity()).ok).toBe(true);
  });
});
