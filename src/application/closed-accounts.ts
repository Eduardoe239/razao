// RT-F-01 (equipe vermelha, I-09): conta encerrada não pode voltar a ter saldo. A guarda fica na porta, antes
// de qualquer gravação: se a operação muda o saldo realizado de uma conta arquivada, nada é gravado. Mexer
// sem mudar o saldo (recategorizar, mesclar categorias) continua valendo, porque estorno e novo se anulam.
import { signedEffect } from '@/domain/ledger';
import { AppError } from './errors';
import type { WorkspaceCommit, WorkspaceSnapshot } from './ports';
import { accountsOf } from './session-read';

export function assertClosedAccountsUntouched(snap: WorkspaceSnapshot, op: WorkspaceCommit): void {
  const novos = [...op.entries, ...(op.replace ?? [])];
  if (!novos.length) return;
  const encerradas = new Map(
    accountsOf(snap)
      .filter((a) => a.archived)
      .map((a) => [a.ledgerAccountId, a.name]),
  );
  if (!encerradas.size) return;
  // A própria operação pode reativar a conta (ou encerrar, com a transferência final): vale o estado novo.
  for (const item of op.items) {
    const d = item.data as { ledgerAccountId?: unknown; archived?: unknown };
    if (typeof d.ledgerAccountId === 'string' && d.archived === false) encerradas.delete(d.ledgerAccountId);
  }
  const efeito = new Map<string, number>();
  for (const e of novos) {
    if (e.status !== 'realizado') continue;
    for (const l of e.lines) {
      if (!encerradas.has(l.accountId)) continue;
      const conta = snap.ledger.get(l.accountId);
      if (conta) efeito.set(l.accountId, (efeito.get(l.accountId) ?? 0) + signedEffect(l, conta.group));
    }
  }
  for (const [id, total] of efeito) {
    if (total !== 0) {
      throw new AppError(
        'INVALID',
        `A conta ${encerradas.get(id) ?? ''} está encerrada e o saldo dela não pode mudar. Reative a conta em Contas antes. Nada foi alterado.`,
      );
    }
  }
}
