// UT-1-04: transferência aberta pela lista de Lançamentos. "Desfazer" grava o estorno na mesma data, depois
// de uma confirmação, como em "Ver transferências" da conta (UT-7-01).
import { useState } from 'react';
import { messageFor } from '@/application/errors';
import { dateText, formatBRL } from '@/application/format';
import type { VaultSession } from '@/application/session';
import type { TransferRow } from '@/application/transfer-undo';
import { ConfirmDialog } from '../components/Confirm';
import { Alert, Button } from '../components/ds';
import { Sheet } from '../components/Sheet';

export function TransferSheet(p: {
  session: VaultSession;
  workspaceId: string;
  transfer: TransferRow;
  onClose: () => void;
  onUndone: (msg: string) => void;
}) {
  const t = p.transfer;
  const [perguntar, setPerguntar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | undefined>();
  const desfazer = async () => {
    setPerguntar(false);
    setBusy(true);
    setErro(undefined);
    try {
      await p.session.undoTransfer(p.workspaceId, {
        entryId: t.entryId,
        operationId: p.session.newOperationId(),
      });
      p.onUndone('Transferência desfeita. Os saldos voltaram como antes.');
    } catch (e) {
      setErro(messageFor(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title="Transferência" onClose={p.onClose}>
      {perguntar ? (
        <ConfirmDialog
          title="Desfazer esta transferência?"
          text={`${formatBRL(t.amountCents)} voltam de ${t.to} para ${t.from}, na mesma data. O registro das duas fica no histórico.`}
          keepLabel="Manter"
          leaveLabel="Desfazer"
          danger
          onKeep={() => {
            setPerguntar(false);
          }}
          onLeave={() => void desfazer()}
        />
      ) : null}
      <dl className="rz-transfer-detail">
        <div>
          <dt>Valor</dt>
          <dd className="rz-num">{formatBRL(t.amountCents)}</dd>
        </div>
        <div>
          <dt>De</dt>
          <dd>{t.from}</dd>
        </div>
        <div>
          <dt>Para</dt>
          <dd>{t.to}</dd>
        </div>
        <div>
          <dt>Data</dt>
          <dd>{`${dateText(t.date)}${t.status === 'pendente' ? ' · a vencer' : ''}`}</dd>
        </div>
        {t.feeCents ? (
          <div>
            <dt>Tarifa</dt>
            <dd className="rz-num">{formatBRL(t.feeCents)}</dd>
          </div>
        ) : null}
      </dl>
      <p className="rz-help">Transferência não entra em entradas nem em saídas: o dinheiro continua seu.</p>
      {erro ? (
        <Alert tone="negative" title="Não deu certo">
          {erro}
        </Alert>
      ) : null}
      <Button
        variant="danger"
        busy={busy}
        onClick={() => {
          setPerguntar(true);
        }}
      >
        Desfazer transferência
      </Button>
    </Sheet>
  );
}
