// Linhas de lançamento, usadas na lista por dia e nos resultados da busca. No modo de seleção, cada linha
// vira uma caixa de marcar (recategorizar em lote, CAT-004).
import type { DayGroup } from '@/application/entry-list';
import { categoryName, DUE_LABEL, dueState, signedCents } from '@/application/entry-list';
import type { FlowRow } from '@/application/entry-ops';
import { formatBRL, formatDate } from '@/application/format';
import type { Category } from '@/application/model';
import { useEffect, useRef, useState } from 'react';
import { Amount, Badge, Button } from '../components/ds';
import { Icon } from '../components/Icon';

export function flowTitle(r: FlowRow, categories: readonly Category[]): string {
  return (
    r.description ||
    (r.parts.length > 1 ? 'Lançamento dividido' : categoryName(categories, r.parts[0]?.categoryId ?? ''))
  );
}

function iniciais(texto: string): string {
  const p = texto.trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? p[0]?.[1] ?? '')).toUpperCase() || '·';
}

export interface RowsProps {
  readonly categories: readonly Category[];
  readonly accountNames: ReadonlyMap<string, string>;
  readonly onOpen: (entryId: string) => void;
  /** Com seleção ligada, tocar na linha marca ou desmarca em vez de abrir. */
  readonly selection?:
    { readonly marked: ReadonlySet<string>; readonly toggle: (id: string) => void } | undefined;
  /** Na busca, a data aparece na linha, porque os resultados não vêm agrupados por dia. */
  readonly showDate?: boolean;
  /** Com a data de hoje, o pendente mostra "Vence hoje", "A vencer" ou "Atrasado" na linha (UT-7-05). */
  readonly today?: FlowRow['date'];
}

function SeloVencimento({ date, today }: { date: FlowRow['date']; today: FlowRow['date'] }) {
  const d = dueState(date, today);
  return <Badge tone={d === 'atrasado' ? 'negative' : 'warning'}>{DUE_LABEL[d]}</Badge>;
}

function Conteudo({ r, p }: { r: FlowRow; p: RowsProps }) {
  const titulo = flowTitle(r, p.categories);
  const cat =
    r.parts.length > 1
      ? `${String(r.parts.length)} categorias`
      : categoryName(p.categories, r.parts[0]?.categoryId ?? '');
  return (
    <div className={r.status === 'pendente' ? 'rz-tx rz-tx-pending' : 'rz-tx'}>
      <span className="rz-tx-icon" aria-hidden="true">
        {iniciais(titulo)}
      </span>
      <div>
        <div className="rz-tx-title">{titulo}</div>
        <div className="rz-tx-meta">
          {r.status === 'pendente' && p.today ? <SeloVencimento date={r.date} today={p.today} /> : null}
          {p.showDate ? `${formatDate(r.date)} · ` : ''}
          {p.accountNames.get(r.accountId) ?? ''} · {cat}
          {r.edited ? ' · editado' : ''}
          {r.attachments ? (
            <span
              className="rz-tx-clip"
              aria-label={
                r.attachments === 1 ? 'com comprovante' : `com ${String(r.attachments)} comprovantes`
              }
            >
              <Icon name="clip" size={13} />
            </span>
          ) : null}
        </div>
      </div>
      <div className="rz-tx-right">
        <Amount cents={signedCents(r)} />
      </div>
    </div>
  );
}

export function FlowRows(p: RowsProps & { rows: readonly FlowRow[]; label: string }) {
  return (
    <ul className="rz-list rz-flow-rows" aria-label={p.label}>
      {p.rows.map((r) => (
        <li key={r.entryId}>
          {p.selection ? (
            <label className="rz-row-check">
              <input
                type="checkbox"
                className="rz-checkbox"
                checked={p.selection.marked.has(r.entryId)}
                onChange={() => {
                  p.selection?.toggle(r.entryId);
                }}
              />
              <Conteudo r={r} p={p} />
            </label>
          ) : (
            <button
              type="button"
              data-entry-id={r.entryId}
              className="rz-row-btn"
              onClick={() => {
                p.onOpen(r.entryId);
              }}
            >
              <Conteudo r={r} p={p} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Linhas desenhadas de início; o resto vem em blocos, para um mês com milhares não travar a tela (NFR-006). */
const PRIMEIRAS = 120;
const POR_VEZ = 300;

/** UT-1-04: transferência na lista, no dia dela; tocar abre o detalhe com "Desfazer". */
function TransferRows(p: { transfers: DayGroup['transfers']; onOpen: (entryId: string) => void }) {
  if (!p.transfers.length) return null;
  return (
    <ul className="rz-list rz-transfer-rows" aria-label="Transferências">
      {p.transfers.map((t) => (
        <li key={t.entryId}>
          <button
            type="button"
            data-entry-id={t.entryId}
            className="rz-row-btn"
            onClick={() => {
              p.onOpen(t.entryId);
            }}
          >
            <span className="rz-tx">
              <span className="rz-tx-icon rz-tx-icon-transfer" aria-hidden="true">
                <Icon name="transfer" size={18} />
              </span>
              <span className="rz-tx-main">
                <span className="rz-tx-title">Transferência</span>
                <span className="rz-tx-meta">
                  {t.status === 'pendente' ? 'A vencer · ' : ''}
                  {`${t.from} → ${t.to}`}
                </span>
              </span>
              <span className="rz-tx-right rz-num rz-tx-neutral">{formatBRL(t.amountCents)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DayGroups(
  p: RowsProps & { groups: readonly DayGroup[]; onOpenTransfer?: (entryId: string) => void },
) {
  const [limite, setLimite] = useState(PRIMEIRAS);
  const total = p.groups.reduce((n, g) => n + g.rows.length, 0);
  const visiveis: DayGroup[] = [];
  let desenhadas = 0;
  for (const g of p.groups) {
    if (desenhadas >= limite) break;
    visiveis.push(g);
    desenhadas += g.rows.length;
  }
  const faltam = total - desenhadas;
  return (
    <>
      {visiveis.map((g) => (
        <section key={g.date} className="rz-day" aria-label={g.label}>
          <div className="rz-day-head">
            <span>{g.label}</span>
            <span className="rz-num">{formatBRL(g.totalCents, { signed: true })}</span>
          </div>
          {g.rows.length ? <FlowRows {...p} rows={g.rows} label={g.label} /> : null}
          {p.onOpenTransfer ? <TransferRows transfers={g.transfers} onOpen={p.onOpenTransfer} /> : null}
        </section>
      ))}
      {faltam > 0 ? (
        <div className="rz-more">
          <Button
            onClick={() => {
              setLimite((l) => l + POR_VEZ);
            }}
          >
            {`Mostrar mais (${faltam.toLocaleString('pt-BR')} ${faltam === 1 ? 'restante' : 'restantes'})`}
          </Button>
        </div>
      ) : null}
    </>
  );
}

/**
 * UT-5-02: quem chama guarda no ref o lançamento mexido; quando a lista é relida (`lida` muda), o foco vai
 * para a linha dele ou, se ela não está na tela, para o título da página.
 */
export function useFocoDepois(lida: unknown) {
  const foco = useRef<string | null>(null);
  useEffect(() => {
    const alvo = foco.current;
    if (!alvo || !lida) return;
    foco.current = null;
    const linha = document.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(alvo)}"]`);
    (linha ?? document.querySelector<HTMLElement>('main h1'))?.focus();
  }, [lida]);
  return foco;
}
