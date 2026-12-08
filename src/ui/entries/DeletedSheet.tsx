// D-058: Excluídos. O que foi excluído não entra nos saldos; "Restaurar" devolve como era, na data original.
import { useState } from 'react';
import type { DeletedRow } from '@/application/deleted-ops';
import { messageFor } from '@/application/errors';
import { formatDate } from '@/application/format';
import type { Category } from '@/application/model';
import type { VaultSession } from '@/application/session';
import { Alert, Amount, Button, EmptyState } from '../components/ds';
import { Sheet } from '../components/Sheet';
import { flowTitle } from './EntryRows';
import { signedCents } from '@/application/entry-list';

export function DeletedSheet(p: {
  session: VaultSession;
  workspaceId: string;
  deleted: readonly DeletedRow[];
  categories: readonly Category[];
  onClose: () => void;
  /** Releu a lista: avisa a tela para mostrar o lançamento de volta. */
  onRestored: (titulo: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | undefined>();
  const [aviso, setAviso] = useState('');
  const restaurar = async (d: DeletedRow) => {
    if (busy) return;
    setBusy(true);
    setErro(undefined);
    try {
      await p.session.entries.undoRemove(p.workspaceId, {
        undo: d.undo,
        operationId: p.session.newOperationId(),
      });
      const titulo = flowTitle(d.row, p.categories);
      setAviso(`${titulo} voltou para Lançamentos.`);
      p.onRestored(titulo);
    } catch (e) {
      setErro(messageFor(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title="Excluídos" onClose={p.onClose}>
      <p className="rz-help">
        Lançamentos excluídos não entram nos saldos nem nos totais. Restaurar devolve o lançamento como era,
        na data original.
      </p>
      {p.deleted.length ? (
        <ul className="rz-list" aria-label="Lançamentos excluídos">
          {p.deleted.map((d) => {
            const titulo = flowTitle(d.row, p.categories);
            return (
              <li key={d.row.entryId} className="rz-deleted-row">
                <div className="rz-deleted-info">
                  <span className="rz-tx-title">{titulo}</span>
                  <span className="rz-tx-meta">
                    De {formatDate(d.row.date)}
                    {d.row.status === 'pendente' ? ' · a vencer' : ''}
                  </span>
                </div>
                <Amount cents={signedCents(d.row)} />
                <Button
                  size="sm"
                  disabled={busy}
                  aria-label={`Restaurar ${titulo}`}
                  onClick={() => void restaurar(d)}
                >
                  Restaurar
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Nada excluído" text="O que você excluir aparece aqui." />
      )}
      <p className="rz-visually-hidden" role="status">
        {aviso}
      </p>
      {aviso ? <Alert tone="positive">{aviso}</Alert> : null}
      {erro ? (
        <Alert tone="negative" title="Não deu certo">
          {erro}
        </Alert>
      ) : null}
    </Sheet>
  );
}
