// Categoria do lançamento. Começa vazia (UT-2-01): a regra ou a Razão IA sugerem ao digitar a descrição e
// as usadas há pouco viram atalhos de um toque (J-02), sem nada vir escolhido sem a pessoa ver.
import { useRef } from 'react';
import { categoryName } from '@/application/entry-list';
import type { Category } from '@/application/model';
import { Button } from '../components/ds';
import { SelectField } from '../components/Sheet';

export function EntryCategory(p: {
  categories: readonly Category[];
  options: { value: string; label: string }[];
  value: string;
  suggested: { categoryId: string; why: string } | undefined;
  recent: readonly string[];
  error: string | undefined;
  onPick: (categoryId: string) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  return (
    <div ref={caixa} className="rz-entry-cat">
      {p.suggested ? (
        <div className="rz-suggestion" role="status">
          <span>
            Categoria sugerida: <strong>{categoryName(p.categories, p.suggested.categoryId)}</strong>
            <span className="rz-suggestion-why">{p.suggested.why}</span>
          </span>
          <Button
            size="sm"
            onClick={() => {
              if (p.suggested) p.onPick(p.suggested.categoryId);
              caixa.current?.querySelector('select')?.focus();
            }}
          >
            Trocar
          </Button>
        </div>
      ) : null}
      <SelectField
        label="Categoria"
        value={p.value}
        onChange={p.onPick}
        options={p.options}
        error={p.error}
      />
      {p.recent.length && !p.suggested ? (
        <div className="rz-cat-recent" role="group" aria-label="Categorias usadas há pouco">
          {p.recent.map((id) => (
            <button
              key={id}
              type="button"
              className="rz-chip"
              aria-pressed={p.value === id}
              onClick={() => {
                p.onPick(id);
              }}
            >
              {categoryName(p.categories, id)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
