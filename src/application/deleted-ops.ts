// D-058: Excluídos. Realizado excluído é um estorno no diário e volta pelo mesmo "Desfazer" de sempre,
// sem prazo; pendente excluído tem uma cópia cifrada guardada na hora da exclusão.
import { isFlow } from '@/domain/income-expense';
import type { OpsContext } from './account-ops';
import type { FlowRow, UndoToken } from './entry-ops';
import { flowRowBuilder } from './entry-ops';
import { ENTITY, deletedPendingSchema } from './model';

export interface DeletedRow {
  /** O que vai para `undoRemove` ao restaurar. */
  readonly undo: UndoToken;
  /** Como o lançamento era antes de ser excluído. */
  readonly row: FlowRow;
}

export async function listDeleted(c: OpsContext, workspaceId: string): Promise<DeletedRow[]> {
  const snap = await c.port.load(workspaceId);
  const linha = flowRowBuilder(snap);
  const porId = new Map(snap.entries.map((e) => [e.entryId, e]));
  const desfeitos = new Set(snap.entries.flatMap((e) => (e.links.reverses ? [e.links.reverses] : [])));
  const saida: DeletedRow[] = [];
  for (const estorno of snap.entries) {
    const alvo = estorno.links.deletes;
    if (!alvo || desfeitos.has(estorno.entryId)) continue;
    const original = porId.get(alvo);
    if (!original || !isFlow(original)) continue;
    saida.push({ undo: { kind: 'estorno', entryId: estorno.entryId }, row: linha(original) });
  }
  for (const item of snap.items) {
    if (item.type !== ENTITY.deletedPending) continue;
    const r = deletedPendingSchema.safeParse(item.data);
    // Restaurado, de outro espaço ou já de volta ao diário: não aparece.
    if (!r.success || r.data.restored || r.data.entry.workspaceId !== workspaceId) continue;
    if (porId.has(r.data.entry.entryId) || !isFlow(r.data.entry)) continue;
    saida.push({ undo: { kind: 'pendente', entry: r.data.entry }, row: linha(r.data.entry) });
  }
  return saida.sort(
    (a, b) => b.row.date.localeCompare(a.row.date) || b.row.entryId.localeCompare(a.row.entryId),
  );
}
