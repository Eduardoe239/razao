// UT-2-05: visão em tabela no computador. Mesmos lançamentos e transferências da lista, um por linha, com
// data, descrição, categoria, conta, situação e valor. A descrição é o botão que abre o detalhe.
import type { DayGroup } from '@/application/entry-list';
import { categoryName, DUE_LABEL, dueState, signedCents } from '@/application/entry-list';
import type { FlowRow } from '@/application/entry-ops';
import { dateText, formatBRL } from '@/application/format';
import type { Category } from '@/application/model';
import { Amount, Badge } from '../components/ds';
import { flowTitle } from './EntryRows';

export function EntryTable(p: {
  groups: readonly DayGroup[];
  today: FlowRow['date'];
  categories: readonly Category[];
  accountNames: ReadonlyMap<string, string>;
  onOpen: (entryId: string) => void;
  onOpenTransfer: (entryId: string) => void;
  caption: string;
}) {
  const situacao = (r: FlowRow) => {
    if (r.status !== 'pendente') return <Badge tone="positive">Realizado</Badge>;
    const d = dueState(r.date, p.today);
    return <Badge tone={d === 'atrasado' ? 'negative' : 'warning'}>{DUE_LABEL[d]}</Badge>;
  };
  return (
    <div className="rz-card rz-table-wrap">
      <table className="rz-table">
        <caption className="rz-visually-hidden">{p.caption}</caption>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Descrição</th>
            <th scope="col">Categoria</th>
            <th scope="col">Conta</th>
            <th scope="col">Situação</th>
            <th scope="col" className="rz-table-num">
              Valor
            </th>
          </tr>
        </thead>
        <tbody>
          {p.groups.flatMap((g) => [
            ...g.rows.map((r) => (
              <tr key={r.entryId}>
                <td className="rz-num">{dateText(r.date).slice(0, 5)}</td>
                <td>
                  <button
                    type="button"
                    className="rz-table-open"
                    data-entry-id={r.entryId}
                    onClick={() => {
                      p.onOpen(r.entryId);
                    }}
                  >
                    {flowTitle(r, p.categories)}
                  </button>
                </td>
                <td>
                  {r.parts.length > 1
                    ? `${String(r.parts.length)} categorias`
                    : categoryName(p.categories, r.parts[0]?.categoryId ?? '')}
                </td>
                <td>{p.accountNames.get(r.accountId) ?? ''}</td>
                <td>{situacao(r)}</td>
                <td className="rz-table-num">
                  <Amount cents={signedCents(r)} />
                </td>
              </tr>
            )),
            ...g.transfers.map((t) => (
              <tr key={t.entryId}>
                <td className="rz-num">{dateText(t.date).slice(0, 5)}</td>
                <td>
                  <button
                    type="button"
                    className="rz-table-open"
                    data-entry-id={t.entryId}
                    onClick={() => {
                      p.onOpenTransfer(t.entryId);
                    }}
                  >
                    Transferência
                  </button>
                </td>
                <td>—</td>
                <td>{`${t.from} → ${t.to}`}</td>
                <td>
                  {t.status === 'pendente' ? (
                    <Badge tone="warning">A vencer</Badge>
                  ) : (
                    <Badge>Transferência</Badge>
                  )}
                </td>
                <td className="rz-table-num rz-num rz-tx-neutral">{formatBRL(t.amountCents)}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}
