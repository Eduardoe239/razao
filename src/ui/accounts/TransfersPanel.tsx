// UT-7-01: as transferências de uma conta, com "Desfazer". Desfazer grava o estorno na mesma data; a trilha
// guarda as duas. Pede confirmação, porque mexe no saldo das duas contas.
import { useEffect, useState } from 'react';
import { messageFor } from '@/application/errors';
import { formatBRL, formatStoredDate } from '@/application/format';
import type { VaultSession, WorkspaceView } from '@/application/session';
import type { TransferRow } from '@/application/transfer-undo';
import { Alert, Button } from '../components/ds';

export function TransfersPanel(p: {
  session: VaultSession;
  view: WorkspaceView;
  accountId: string;
  onDone: (m: string) => void;
  onCancel: () => void;
}) {
  const { session, view, accountId } = p;
  const [lista, setLista] = useState<TransferRow[] | null>(null);
  const [erro, setErro] = useState<string | undefined>();
  const [confirmar, setConfirmar] = useState<TransferRow | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let vivo = true;
    session.listTransfers(view.workspace.id, accountId).then(
      (l) => {
        if (vivo) setLista(l);
      },
      (e: unknown) => {
        if (vivo) setErro(messageFor(e));
      },
    );
    return () => {
      vivo = false;
    };
  }, [session, view, accountId]);
  const desfazer = async (t: TransferRow) => {
    setBusy(true);
    setErro(undefined);
    try {
      await session.undoTransfer(view.workspace.id, {
        entryId: t.entryId,
        operationId: session.newOperationId(),
      });
      p.onDone(`Transferência de ${formatBRL(t.amountCents)} de ${t.from} para ${t.to} desfeita.`);
    } catch (e) {
      setErro(messageFor(e));
      setBusy(false);
    }
  };
  return (
    <div className="rz-form">
      {lista === null && !erro ? (
        <div aria-busy="true" aria-label="Carregando" style={{ minHeight: 80 }} />
      ) : null}
      {lista?.length === 0 ? <p className="rz-help">Esta conta ainda não tem transferências.</p> : null}
      {lista?.length ? (
        <ul className="rz-preview" aria-label="Transferências da conta">
          {lista.map((t) => (
            <li key={t.entryId}>
              <span className="rz-tx-title">
                {t.from} → {t.to}
              </span>
              <span className="rz-tx-meta">
                {formatStoredDate(t.date)} · {formatBRL(t.amountCents)}
                {t.feeCents ? ` + tarifa ${formatBRL(t.feeCents)}` : ''}
              </span>
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirmar(t);
                }}
              >
                Desfazer
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {confirmar ? (
        <Alert tone="warning" title="Desfazer esta transferência?">
          {`${formatBRL(confirmar.amountCents)} voltam de ${confirmar.to} para ${confirmar.from}, na data ${formatStoredDate(confirmar.date)}.`}
        </Alert>
      ) : null}
      {erro ? (
        <Alert tone="negative" title="Não deu certo">
          {erro}
        </Alert>
      ) : null}
      <div className="rz-form-actions">
        {confirmar ? (
          <Button variant="primary" size="lg" block busy={busy} onClick={() => void desfazer(confirmar)}>
            Sim, desfazer a transferência
          </Button>
        ) : null}
        <Button variant="ghost" block onClick={p.onCancel}>
          Voltar
        </Button>
      </div>
    </div>
  );
}
