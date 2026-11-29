// RT-F-04 (média, equipe vermelha do I-09): o "Desfazer" de pendente gravava o lançamento que viesse no token.
// Agora só volta o que tem a forma de um pendente gravado por este espaço; o resto é recusado sem gravar.
import { describe, expect, it } from 'vitest';
import type { JournalEntry } from '@/domain/ledger';
import { preparar } from './base';

describe('[RT-F-04] token de desfazer pendente é conferido', () => {
  it('pendente forjado com links.reverses é recusado, e a despesa continua na lista', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa());
    const [real] = await b.s.entries.list(b.ws.id);
    // Um pendente legítimo só para copiar a forma (contas internas do espaço).
    await b.s.entries.create(b.ws.id, b.despesa({ status: 'pendente', date: '2027-03-20' }));
    const p = (await b.s.entries.list(b.ws.id)).find((x) => x.status === 'pendente');
    const { undo } = await b.s.entries.remove(b.ws.id, { entryId: p?.entryId ?? '', operationId: b.op() });
    if (undo?.kind !== 'pendente') throw new Error('esperava pendente');
    const forjado: JournalEntry = {
      ...undo.entry,
      entryId: 'forjado/0',
      operationId: 'forjado',
      links: { reverses: real?.entryId ?? '' },
    };
    await expect(
      b.s.entries.undoRemove(b.ws.id, { undo: { kind: 'pendente', entry: forjado }, operationId: b.op() }),
    ).rejects.toThrow('não confere');
    expect((await b.s.entries.list(b.ws.id)).some((x) => x.entryId === real?.entryId)).toBe(true);
    expect((await b.s.checkIntegrity()).ok).toBe(true);
    // O desfazer de verdade continua funcionando.
    await b.s.entries.undoRemove(b.ws.id, { undo, operationId: b.op() });
  });

  it('pendente forjado como receita contra o saldo de abertura é recusado', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.despesa({ status: 'pendente', date: '2027-03-20' }));
    const p = (await b.s.entries.list(b.ws.id))[0];
    const { undo } = await b.s.entries.remove(b.ws.id, { entryId: p?.entryId ?? '', operationId: b.op() });
    if (undo?.kind !== 'pendente') throw new Error('esperava pendente');
    const ws = (await b.view()).workspace;
    const banco = (await b.saldo(b.banco))?.account.ledgerAccountId ?? '';
    const forjado: JournalEntry = {
      ...undo.entry,
      kind: 'receita',
      lines: [
        { accountId: banco, side: 'D', amount: 777700 },
        { accountId: ws.openingEquityId, side: 'C', amount: 777700 },
      ],
    };
    await expect(
      b.s.entries.undoRemove(b.ws.id, { undo: { kind: 'pendente', entry: forjado }, operationId: b.op() }),
    ).rejects.toThrow('não confere');
    expect((await b.saldo(b.banco))?.balance).toBe(100000);
  });
});
