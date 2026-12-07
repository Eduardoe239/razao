// Início: o que falta pagar, com a mesma situação da lista ("Vence hoje", "A vencer", "Atrasado"; UT-7-05).
// Substitui a aba Vencimentos, que ainda não tinha conteúdo (D-059).
import { useEffect, useState } from 'react';
import type { FlowRow } from '@/application/entry-ops';
import { DUE_LABEL, dueState, toPay } from '@/application/entry-list';
import { formatBRL, formatDate } from '@/application/format';
import type { VaultSession, WorkspaceView } from '@/application/session';
import { Badge, Button } from '../components/ds';

export function ParaPagar(p: { session: VaultSession; view: WorkspaceView; onSeeAll: () => void }) {
  const { session, view } = p;
  const [lista, setLista] = useState<ReturnType<typeof toPay> | null>(null);
  useEffect(() => {
    let vivo = true;
    session.entries.list(view.workspace.id).then(
      (rows) => {
        if (vivo) setLista(toPay(rows));
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [session, view]);
  if (!lista?.count) return null;
  const contas = new Map(view.accounts.map((a) => [a.account.id, a.account.name]));
  const linha = (r: FlowRow) => {
    const d = dueState(r.date, view.asOf);
    const quando = d === 'a-vencer' ? `Vence em ${formatDate(r.date)}` : null;
    return (
      <li key={r.entryId} className="rz-tx">
        <div>
          <div className="rz-tx-title">{r.description || 'Lançamento sem descrição'}</div>
          <div className="rz-tx-meta">
            {quando ?? <Badge tone={d === 'atrasado' ? 'negative' : 'warning'}>{DUE_LABEL[d]}</Badge>}
            {quando ? ' · ' : ' '}
            {contas.get(r.accountId) ?? ''}
          </div>
        </div>
        <div className="rz-tx-right rz-num">{formatBRL(r.amountCents)}</div>
      </li>
    );
  };
  return (
    <section className="rz-section rz-home-pagar" aria-labelledby="para-pagar">
      <div className="rz-section-head">
        <h2 id="para-pagar" className="rz-section-title">
          Para pagar
        </h2>
        <Button variant="ghost" size="sm" onClick={p.onSeeAll}>
          Ver em Lançamentos
        </Button>
      </div>
      <ul className="rz-list" aria-label="Para pagar" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {lista.rows.map(linha)}
      </ul>
      {lista.count > lista.rows.length ? (
        <p className="rz-help">
          E mais {String(lista.count - lista.rows.length)}. Total a pagar: {formatBRL(lista.totalCents)}.
        </p>
      ) : null}
    </section>
  );
}
