// Dividir um lançamento em categorias (LAN-002). UT-5-03: ao ligar a divisão, o foco vai para a primeira
// categoria; ao adicionar uma, vai para a nova. A ordem do Tab segue a da tela: categoria, valor, próxima.
import { useEffect, useRef } from 'react';
import { formatBRL } from '@/application/format';
import { Button, MoneyField } from '../components/ds';
import { SelectField } from '../components/Sheet';

export type Parte = { categoryId: string; valor: string };

export function EntrySplit(p: {
  partes: Parte[];
  onPartes: (partes: Parte[]) => void;
  opcoes: { value: string; label: string }[];
  erros: Record<string, string>;
  totalOk: boolean;
  falta: number;
  /** A pessoa acabou de ligar a divisão: o foco vai para a primeira categoria. */
  focarPrimeira: boolean;
}) {
  const caixa = useRef<HTMLFieldSetElement>(null);
  const focar = useRef<number | null>(p.focarPrimeira ? 0 : null);
  // Foca a categoria pedida depois que ela aparece na tela.
  useEffect(() => {
    if (focar.current === null) return;
    caixa.current?.querySelectorAll('select')[focar.current]?.focus();
    focar.current = null;
  }, [p.partes.length]);

  const { partes, onPartes, erros, falta } = p;
  return (
    <fieldset ref={caixa} className="rz-fieldset rz-split">
      <legend className="rz-label">Dividir em categorias</legend>
      {partes.map((x, i) => (
        <div key={i} className="rz-split-row">
          <SelectField
            label={`Categoria ${String(i + 1)}`}
            value={x.categoryId}
            onChange={(v) => {
              onPartes(partes.map((y, j) => (j === i ? { ...y, categoryId: v } : y)));
            }}
            options={p.opcoes}
            error={erros[`cat${String(i)}`]}
          />
          <MoneyField
            label={`Valor ${String(i + 1)}`}
            value={x.valor}
            onChange={(v) => {
              onPartes(partes.map((y, j) => (j === i ? { ...y, valor: v } : y)));
            }}
            error={erros[`val${String(i)}`]}
          />
        </div>
      ))}
      <div className="rz-split-foot">
        <span className="rz-split-actions">
          <Button
            variant="ghost"
            size="sm"
            disabled={partes.length >= 10}
            onClick={() => {
              focar.current = partes.length;
              onPartes([...partes, { categoryId: '', valor: '' }]);
            }}
          >
            Adicionar categoria
          </Button>
          {partes.length > 2 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                focar.current = partes.length - 2;
                onPartes(partes.slice(0, -1));
              }}
            >
              Tirar a última
            </Button>
          ) : null}
        </span>
        <span
          className={`rz-num ${falta === 0 && p.totalOk ? 'rz-split-ok' : 'rz-split-left'}`}
          aria-live="polite"
        >
          {!p.totalOk
            ? 'Digite o valor total'
            : falta === 0
              ? 'Tudo distribuído'
              : falta > 0
                ? `Falta ${formatBRL(falta)}`
                : `Passou ${formatBRL(-falta)}`}
        </span>
      </div>
      {erros['partes'] ? (
        <span className="rz-help" role="alert">
          {erros['partes']}
        </span>
      ) : null}
    </fieldset>
  );
}
