// RT-F-01 (alta, equipe vermelha do I-09): conta encerrada voltava a ter saldo por excluir, desfazer,
// confirmar ou editar um lançamento antigo dela. Agora a porta recusa e nada é gravado.
import { describe, expect, it } from 'vitest';
import { preparar } from './base';

const ENCERRADA = 'está encerrada e o saldo dela não pode mudar';

describe('[RT-F-01] conta encerrada não ganha saldo depois de encerrada', () => {
  it('excluir uma despesa realizada de conta encerrada é recusado', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa());
    await b.s.closeAccount(b.ws.id, { accountId: b.banco, toAccountId: b.carteira, operationId: b.op() });
    const antes = await b.view();
    const [linha] = await b.s.entries.list(b.ws.id);
    await expect(
      b.s.entries.remove(b.ws.id, { entryId: linha?.entryId ?? '', operationId: b.op() }),
    ).rejects.toThrow(ENCERRADA);
    expect((await b.saldo(b.banco))?.balance).toBe(0);
    expect((await b.view()).total).toBe(antes.total);
  });

  it('arquivar com pendente é recusado', async () => {
    const b = await preparar();
    await b.s.entries.create(
      b.ws.id,
      b.despesa({ accountId: b.carteira, status: 'pendente', date: '2027-03-20' }),
    );
    await expect(
      b.s.setAccountArchived(b.ws.id, { accountId: b.carteira, archived: true, operationId: b.op() }),
    ).rejects.toThrow('lançamento a vencer');
  });

  it('desfazer a exclusão de um pendente e confirmar depois de encerrar é recusado', async () => {
    const b = await preparar();
    await b.s.entries.create(
      b.ws.id,
      b.despesa({ accountId: b.carteira, status: 'pendente', date: '2027-03-20' }),
    );
    const [p] = await b.s.entries.list(b.ws.id);
    const { undo } = await b.s.entries.remove(b.ws.id, { entryId: p?.entryId ?? '', operationId: b.op() });
    await b.s.closeAccount(b.ws.id, { accountId: b.carteira, operationId: b.op() });
    if (!undo) throw new Error('sem desfazer');
    // Voltar o pendente não muda saldo; confirmar mudaria.
    await b.s.entries.undoRemove(b.ws.id, { undo, operationId: b.op() });
    await expect(
      b.s.entries.confirm(b.ws.id, { entryId: p?.entryId ?? '', date: '2027-03-10', operationId: b.op() }),
    ).rejects.toThrow(ENCERRADA);
    expect((await b.saldo(b.carteira))?.balance).toBe(0);
  });

  it('desfazer a exclusão de um realizado depois de encerrar é recusado', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa({ accountId: b.carteira }));
    const [p] = await b.s.entries.list(b.ws.id);
    const { undo } = await b.s.entries.remove(b.ws.id, { entryId: p?.entryId ?? '', operationId: b.op() });
    await b.s.closeAccount(b.ws.id, { accountId: b.carteira, operationId: b.op() });
    if (!undo) throw new Error('sem desfazer');
    await expect(b.s.entries.undoRemove(b.ws.id, { undo, operationId: b.op() })).rejects.toThrow(ENCERRADA);
    expect((await b.saldo(b.carteira))?.balance).toBe(0);
  });

  it('editar trocando de conta é recusado; recategorizar (sem mudar saldo) continua valendo', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa({ accountId: b.carteira }));
    await b.s.closeAccount(b.ws.id, { accountId: b.carteira, toAccountId: b.banco, operationId: b.op() });
    const [p] = await b.s.entries.list(b.ws.id);
    await expect(
      b.s.entries.edit(b.ws.id, p?.entryId ?? '', b.despesa({ accountId: b.banco })),
    ).rejects.toThrow(ENCERRADA);
    expect((await b.saldo(b.carteira))?.balance).toBe(0);
    const outra = (await b.s.entries.categories(b.ws.id)).find((c) => c.name === 'Lazer')?.id ?? '';
    await b.s.entries.recategorize(b.ws.id, {
      entryIds: [p?.entryId ?? ''],
      toId: outra,
      operationId: b.op(),
    });
    expect((await b.saldo(b.carteira))?.balance).toBe(0);
  });

  it('reativar a conta libera de novo', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa({ accountId: b.carteira }));
    await b.s.closeAccount(b.ws.id, { accountId: b.carteira, toAccountId: b.banco, operationId: b.op() });
    await b.s.setAccountArchived(b.ws.id, { accountId: b.carteira, archived: false, operationId: b.op() });
    const [p] = await b.s.entries.list(b.ws.id);
    await b.s.entries.remove(b.ws.id, { entryId: p?.entryId ?? '', operationId: b.op() });
    expect((await b.saldo(b.carteira))?.balance).toBe(5000);
  });
});
