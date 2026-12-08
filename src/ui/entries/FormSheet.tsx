// Painel do formulário de lançamento. UT-4-03 e UT-2-12: com algo preenchido, o X e o Esc perguntam
// antes de descartar; sem nada preenchido, fecham direto.
import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { ConfirmDialog } from '../components/Confirm';
import { Sheet } from '../components/Sheet';

export function FormSheet(p: {
  title: string;
  onClose: () => void;
  /** Editando um lançamento que já existe (muda o texto da pergunta). */
  editing?: boolean;
  children: (onDirty: (sujo: boolean) => void) => ReactNode;
}) {
  const [sujo, setSujo] = useState(false);
  const [perguntar, setPerguntar] = useState(false);
  const guard = useCallback(() => {
    if (!sujo) return true;
    setPerguntar(true);
    return false;
  }, [sujo]);
  return (
    <Sheet title={p.title} onClose={p.onClose} guard={guard}>
      {perguntar ? (
        <ConfirmDialog
          title={p.editing ? 'Descartar as alterações?' : 'Descartar este lançamento?'}
          text={
            p.editing
              ? 'O lançamento continua como estava antes de você abrir.'
              : 'O que você preencheu não será salvo.'
          }
          keepLabel="Continuar editando"
          leaveLabel="Descartar"
          danger
          onKeep={() => {
            setPerguntar(false);
          }}
          onLeave={p.onClose}
        />
      ) : null}
      {p.children(setSujo)}
    </Sheet>
  );
}
