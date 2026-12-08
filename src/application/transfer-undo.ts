// UT-7-01 (equipe de teste de usuário, rodada 1): transferência feita por engano precisa ter volta. "Desfazer"
// grava o estorno na mesma data, então o saldo de cada dia fica como se ela não tivesse acontecido; a trilha
// guarda as duas. Conta encerrada continua protegida pela guarda da porta.
import { activeEntries } from '@/domain/income-expense';
import { reverseEntry } from '@/domain/operations';
import { domainSafe, writable } from './account-ops';
import type { OpsContext } from './account-ops';
import { AppError } from './errors';
import { accountsOf } from './session-read';

export interface TransferRow {
  readonly entryId: string;
  readonly date: string;
  /** Valor que saiu da conta de origem, sem a tarifa. */
  readonly amountCents: number;
  readonly feeCents: number;
  readonly from: string;
  readonly to: string;
  /** Identificadores das contas, para o filtro por conta em Lançamentos (UT-1-04). */
  readonly fromId: string;
  readonly toId: string;
  readonly status: 'realizado' | 'pendente';
}

/**
 * Transferências ainda valendo, da mais nova para a mais antiga. Com `accountId`, só as que tocam essa conta;
 * sem ela, todas do espaço (Lançamentos, UT-1-04).
 */
export async function listTransfers(
  c: OpsContext,
  workspaceId: string,
  accountId?: string,
): Promise<TransferRow[]> {
  const snap = await c.port.load(workspaceId);
  const contas = accountsOf(snap);
  const nome = new Map(contas.map((a) => [a.ledgerAccountId, a.name]));
  const idDe = new Map(contas.map((a) => [a.ledgerAccountId, a.id]));
  const minha = accountId === undefined ? null : contas.find((a) => a.id === accountId)?.ledgerAccountId;
  if (minha === undefined) throw new AppError('INVALID', 'Conta não encontrada neste espaço.');
  return activeEntries(snap.entries)
    .filter(
      (e) => e.kind === 'transferencia' && (minha === null || e.lines.some((l) => l.accountId === minha)),
    )
    .map((e) => {
      const para = e.lines.find((l) => l.side === 'D' && nome.has(l.accountId));
      const de = e.lines.find((l) => l.side === 'C' && nome.has(l.accountId));
      const fee = e.lines
        .filter((l) => l.side === 'D' && !nome.has(l.accountId))
        .reduce((s, l) => s + l.amount, 0);
      return {
        entryId: e.entryId,
        date: e.date,
        amountCents: para?.amount ?? 0,
        feeCents: fee,
        from: de ? (nome.get(de.accountId) ?? '') : '',
        to: para ? (nome.get(para.accountId) ?? '') : '',
        fromId: de ? (idDe.get(de.accountId) ?? '') : '',
        toId: para ? (idDe.get(para.accountId) ?? '') : '',
        status: e.status,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function undoTransfer(
  c: OpsContext,
  workspaceId: string,
  input: { entryId: string; operationId: string },
): Promise<'gravada' | 'repetida'> {
  writable(c.port);
  if (await c.port.hasOperation(workspaceId, input.operationId)) return 'repetida';
  const snap = await c.port.load(workspaceId);
  const original = snap.entries.find((e) => e.entryId === input.entryId);
  if (!original || original.kind !== 'transferencia') {
    throw new AppError('INVALID', 'Esta transferência não foi encontrada neste espaço.');
  }
  if (!activeEntries(snap.entries).some((e) => e.entryId === original.entryId)) {
    throw new AppError('INVALID', 'Esta transferência já foi desfeita.');
  }
  const entries = domainSafe(() =>
    reverseEntry({ operationId: input.operationId, workspaceId, date: original.date }, original, 'desfeita'),
  );
  return c.port.commit(workspaceId, {
    operationId: input.operationId,
    entries,
    items: [],
    audit: {
      action: 'transferencia.desfazer',
      target: `entry/${original.entryId}`,
      after: { date: original.date },
    },
  });
}
