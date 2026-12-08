// D-058: Excluídos. Realizado e a vencer excluídos aparecem, voltam como eram e somem da lista ao voltar,
// inclusive depois de fechar e abrir o cofre. Cofre real (IndexedDB simulado) e dados sintéticos.
import { describe, expect, it } from 'vitest';
import type { FlowEntryInput } from '@/application/entry-ops';
import type { VaultSession } from '@/application/session';
import { cofreAberto } from './test-helpers';

const SENHA = 'uma frase bem longa';

async function preparar() {
  const { s, m } = await cofreAberto();
  const ws = await s.createWorkspace({ kind: 'PF', name: 'Pessoal' });
  await s.createAccount(ws.id, {
    name: 'Banco Azul',
    kind: 'corrente',
    openingCents: 100000,
    operationId: s.newOperationId(),
  });
  const conta = (await s.view(ws.id)).accounts[0]?.account.id ?? '';
  const mercado = (await s.entries.categories(ws.id)).find((x) => x.name === 'Mercado')?.id ?? '';
  const nova = (status: 'realizado' | 'pendente', centavos: number, description: string): FlowEntryInput => ({
    kind: 'despesa',
    accountId: conta,
    parts: [{ categoryId: mercado, amountCents: centavos }],
    date: '2027-03-08',
    status,
    description,
    operationId: s.newOperationId(),
  });
  return { s, m, ws, nova };
}

const saldo = async (s: VaultSession, ws: string) => (await s.view(ws)).accounts[0]?.balance;
const idDe = async (s: VaultSession, ws: string, d: string) =>
  (await s.entries.list(ws)).find((r) => r.description === d)?.entryId ?? '';

describe('Excluídos (D-058)', () => {
  it('[UT-2-03, UT-5-01] realizado e a vencer excluídos aparecem como eram e voltam, mesmo depois de reabrir', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.nova('realizado', 4590, 'Farmácia Centro'));
    await b.s.entries.create(b.ws.id, b.nova('pendente', 120000, 'Aluguel'));
    for (const d of ['Farmácia Centro', 'Aluguel']) {
      await b.s.entries.remove(b.ws.id, {
        entryId: await idDe(b.s, b.ws.id, d),
        operationId: b.s.newOperationId(),
      });
    }
    expect(await b.s.entries.list(b.ws.id)).toHaveLength(0);
    expect(await saldo(b.s, b.ws.id)).toBe(100000);

    // Fechar e abrir de novo: o "Desfazer" da sessão acabou, mas Excluídos continua.
    b.s.lock();
    const s = await b.m.app.unlock({ password: SENHA });
    const excluidos = await s.entries.deleted(b.ws.id);
    expect(excluidos.map((x) => [x.row.description, x.row.amountCents, x.row.status]).sort()).toEqual([
      ['Aluguel', 120000, 'pendente'],
      ['Farmácia Centro', 4590, 'realizado'],
    ]);

    for (const x of excluidos) {
      expect(await s.entries.undoRemove(b.ws.id, { undo: x.undo, operationId: s.newOperationId() })).toBe(
        'gravada',
      );
    }
    expect((await s.entries.list(b.ws.id)).map((r) => r.description).sort()).toEqual([
      'Aluguel',
      'Farmácia Centro',
    ]);
    expect(await saldo(s, b.ws.id)).toBe(100000 - 4590);
    expect(await s.entries.deleted(b.ws.id)).toEqual([]);
  });

  it('restaurar duas vezes não duplica: a segunda é recusada', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.nova('pendente', 5000, 'Internet'));
    await b.s.entries.remove(b.ws.id, {
      entryId: await idDe(b.s, b.ws.id, 'Internet'),
      operationId: b.s.newOperationId(),
    });
    const [x] = await b.s.entries.deleted(b.ws.id);
    if (!x) throw new Error('Devia estar em Excluídos.');
    await b.s.entries.undoRemove(b.ws.id, { undo: x.undo, operationId: b.s.newOperationId() });
    await expect(
      b.s.entries.undoRemove(b.ws.id, { undo: x.undo, operationId: b.s.newOperationId() }),
    ).rejects.toThrow(/já foi recuperado/);
    expect(await b.s.entries.list(b.ws.id)).toHaveLength(1);
  });

  it('excluir de novo depois de restaurar volta a aparecer uma vez só', async () => {
    const b = await preparar();
    await b.s.entries.create(b.ws.id, b.nova('realizado', 2500, 'Padaria'));
    const excluir = async () =>
      b.s.entries.remove(b.ws.id, {
        entryId: await idDe(b.s, b.ws.id, 'Padaria'),
        operationId: b.s.newOperationId(),
      });
    await excluir();
    const [x] = await b.s.entries.deleted(b.ws.id);
    if (!x) throw new Error('Devia estar em Excluídos.');
    await b.s.entries.undoRemove(b.ws.id, { undo: x.undo, operationId: b.s.newOperationId() });
    await excluir();
    expect((await b.s.entries.deleted(b.ws.id)).map((d) => d.row.description)).toEqual(['Padaria']);
  });
});
