// Pergunta antes de perder algo (D-058, D-059): abre por cima do painel, com o foco na opção que não perde
// nada. Esc ou "voltar" mantêm tudo como estava. É um <dialog> nativo: o navegador prende o foco nele.
import { useEffect, useId, useRef } from 'react';
import { Button } from './ds';

export function ConfirmDialog(p: {
  title: string;
  text: string;
  /** Opção que mantém tudo como está; recebe o foco. */
  keepLabel: string;
  /** Opção que perde algo. */
  leaveLabel: string;
  danger?: boolean;
  onKeep: () => void;
  onLeave: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // O primeiro botão é sempre o que mantém tudo como está.
    d?.querySelector<HTMLButtonElement>('.rz-confirm-actions button')?.focus();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      className="rz-confirm"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-d`}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        p.onKeep();
      }}
    >
      <h2 id={`${id}-t`} className="rz-confirm-title">
        {p.title}
      </h2>
      <p id={`${id}-d`} className="rz-confirm-text">
        {p.text}
      </p>
      <div className="rz-confirm-actions">
        <Button variant="primary" onClick={p.onKeep}>
          {p.keepLabel}
        </Button>
        <Button variant={p.danger ? 'danger' : 'secondary'} onClick={p.onLeave}>
          {p.leaveLabel}
        </Button>
      </div>
    </dialog>
  );
}
