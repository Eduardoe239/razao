// Lista de lançamentos: filtros, totais, agrupamento por dia e nomes de categoria (LAN-011).
// Tudo puro e sem tela, para a interface só desenhar e os testes conferirem as contas.
import type { CivilDate } from '@/domain/civil-date';
import { parseCivilDate, toDayNumber } from '@/domain/civil-date';
import type { TransferRow } from './transfer-undo';
import type { FlowRow } from './entry-ops';
import type { Category } from './model';

export type FlowTab = 'todos' | 'entradas' | 'saidas' | 'a-vencer';

export interface FlowFilter {
  /** aaaa-mm. A aba "A vencer" mostra todos os pendentes, de qualquer mês. */
  readonly month: string;
  readonly tab: FlowTab;
  readonly accountIds: readonly string[];
  /** Escolher uma principal inclui as subcategorias dela. */
  readonly categoryIds: readonly string[];
  readonly status: 'todos' | 'realizado' | 'pendente';
  readonly tag: string;
}

export const emptyFilter = (month: string, tab: FlowTab = 'todos'): FlowFilter => ({
  month,
  tab,
  accountIds: [],
  categoryIds: [],
  status: 'todos',
  tag: '',
});

/** Quantos filtros além do mês e da aba estão ligados (o número no botão "Filtros"). */
export function activeFilterCount(f: FlowFilter): number {
  return (
    (f.accountIds.length ? 1 : 0) +
    (f.categoryIds.length ? 1 : 0) +
    (f.status !== 'todos' ? 1 : 0) +
    (f.tag.trim() ? 1 : 0)
  );
}

/** Receita soma, despesa subtrai. */
export const signedCents = (r: FlowRow): number => (r.kind === 'receita' ? r.amountCents : -r.amountCents);

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();

export function filterFlows(
  rows: readonly FlowRow[],
  f: FlowFilter,
  categories: readonly Category[],
): FlowRow[] {
  const cats = new Set(f.categoryIds);
  for (const c of categories) if (c.parentId && cats.has(c.parentId)) cats.add(c.id);
  const contas = new Set(f.accountIds);
  const tag = semAcento(f.tag);
  return rows.filter((r) => {
    if (f.tab === 'a-vencer') {
      if (r.status !== 'pendente') return false;
    } else {
      if (!r.date.startsWith(`${f.month}-`)) return false;
      if (f.tab === 'entradas' && r.kind !== 'receita') return false;
      if (f.tab === 'saidas' && r.kind !== 'despesa') return false;
    }
    if (f.status !== 'todos' && r.status !== f.status) return false;
    if (contas.size && !contas.has(r.accountId)) return false;
    if (cats.size && !r.parts.some((p) => cats.has(p.categoryId))) return false;
    if (tag && !r.tags.some((t) => semAcento(t) === tag)) return false;
    return true;
  });
}

export interface FlowTotals {
  /** Só realizados: o que já entrou e saiu. */
  readonly income: number;
  readonly expense: number;
  readonly result: number;
  /** Pendentes, com sinal: o que ainda vai entrar ou sair. */
  readonly pending: number;
  /** Quantos estão a vencer e quanto falta pagar (só as saídas), para "quanto falta pagar no mês" (UT-4-01). */
  readonly pendingCount: number;
  readonly pendingExpense: number;
  readonly count: number;
}

export function flowTotals(rows: readonly FlowRow[]): FlowTotals {
  let income = 0;
  let expense = 0;
  let pending = 0;
  let pendingCount = 0;
  let pendingExpense = 0;
  for (const r of rows) {
    if (r.status === 'pendente') {
      pending += signedCents(r);
      pendingCount++;
      if (r.kind === 'despesa') pendingExpense += r.amountCents;
    } else if (r.kind === 'receita') income += r.amountCents;
    else expense += r.amountCents;
  }
  return {
    income,
    expense: expense === 0 ? 0 : -expense,
    result: income - expense,
    pending,
    pendingCount,
    pendingExpense,
    count: rows.length,
  };
}

/**
 * Início, bloco "Para pagar" (D-059): despesas a vencer e atrasadas, da mais antiga para a mais nova,
 * até `limite` linhas; o total e a contagem são de todas.
 */
export function toPay(
  rows: readonly FlowRow[],
  limite = 5,
): { rows: FlowRow[]; count: number; totalCents: number } {
  const todas = rows
    .filter((r) => r.status === 'pendente' && r.kind === 'despesa')
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    rows: todas.slice(0, limite),
    count: todas.length,
    totalCents: todas.reduce((t, r) => t + r.amountCents, 0),
  };
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** "Qui, 26 de novembro"; o dia 1 vira "1º". */
export function dayLabel(date: CivilDate): string {
  const n = toDayNumber(date);
  const semana = DIAS[(((n + 4) % 7) + 7) % 7] ?? '';
  const [, mes = '1', dia = '1'] = date.split('-');
  const d = Number(dia);
  return `${semana}, ${d === 1 ? '1º' : String(d)} de ${MESES[Number(mes) - 1] ?? ''}`;
}

/** "Novembro de 2026". */
export function monthLabel(month: string): string {
  const [ano = '', mes = '1'] = month.split('-');
  const nome = MESES[Number(mes) - 1] ?? '';
  return `${nome.charAt(0).toLocaleUpperCase('pt-BR')}${nome.slice(1)} de ${ano}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [ano = '2000', mes = '1'] = month.split('-');
  const total = Number(ano) * 12 + Number(mes) - 1 + delta;
  return `${String(Math.floor(total / 12))}-${String((total % 12) + 1).padStart(2, '0')}`;
}

export const monthOfDate = (date: CivilDate): string => date.slice(0, 7);

export interface DayGroup {
  readonly date: CivilDate;
  readonly label: string;
  /** Só receitas e despesas: transferência não muda o total, o dinheiro continua seu. */
  readonly totalCents: number;
  readonly rows: readonly FlowRow[];
  readonly transfers: readonly TransferRow[];
}

/**
 * UT-1-04: as transferências também aparecem em Lançamentos, no dia delas. Só em "Todos" e "A vencer",
 * sem filtro de categoria ou etiqueta (transferência não tem nenhuma das duas), e respeitando conta e situação.
 */
export function transfersFor(transfers: readonly TransferRow[], f: FlowFilter): TransferRow[] {
  if (f.tab === 'entradas' || f.tab === 'saidas' || f.categoryIds.length || f.tag) return [];
  return transfers.filter((t) => {
    if (f.tab === 'a-vencer' ? t.status !== 'pendente' : t.date.slice(0, 7) !== f.month) return false;
    if (f.status !== 'todos' && t.status !== f.status) return false;
    return !f.accountIds.length || f.accountIds.includes(t.fromId) || f.accountIds.includes(t.toId);
  });
}

/**
 * UT-7-05: uma regra só para o que está pendente, igual no Início, na lista e no detalhe.
 * Vence hoje não é atrasado; atrasado é só o que venceu antes de hoje.
 */
export type DueState = 'atrasado' | 'hoje' | 'a-vencer';
export function dueState(date: CivilDate, today: CivilDate): DueState {
  return date < today ? 'atrasado' : date === today ? 'hoje' : 'a-vencer';
}
export const DUE_LABEL: Readonly<Record<DueState, string>> = {
  atrasado: 'Atrasado',
  hoje: 'Vence hoje',
  'a-vencer': 'A vencer',
};

/** Do dia mais novo para o mais antigo. A situação de cada pendente vai na própria linha (dueState). */
export function groupByDay(rows: readonly FlowRow[], transfers: readonly TransferRow[] = []): DayGroup[] {
  const dias = new Map<string, { rows: FlowRow[]; transfers: TransferRow[] }>();
  const dia = (d: string) => {
    const x = dias.get(d) ?? { rows: [], transfers: [] };
    dias.set(d, x);
    return x;
  };
  for (const r of rows) dia(r.date).rows.push(r);
  for (const t of transfers) dia(t.date).transfers.push(t);
  return [...dias]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([d, x]) => {
      const date = parseCivilDate(d);
      return {
        date,
        label: dayLabel(date),
        totalCents: x.rows.reduce((t, r) => t + signedCents(r), 0),
        rows: x.rows,
        transfers: x.transfers,
      };
    });
}

/** "Transporte › Combustível". Categoria que sumiu aparece como "Sem categoria", nunca some da lista. */
export function categoryName(categories: readonly Category[], id: string): string {
  const c = categories.find((x) => x.id === id);
  if (!c) return 'Sem categoria';
  const pai = c.parentId ? categories.find((x) => x.id === c.parentId) : undefined;
  return pai ? `${pai.name} › ${c.name}` : c.name;
}

export interface CategoryOption {
  readonly value: string;
  readonly label: string;
}

/**
 * Categorias para escolher num lançamento: só as ativas e do tipo certo (CAT-001: receita só oferece receita).
 * A principal com subcategorias aparece antes delas; cada uma pode ser escolhida.
 */
export function categoryOptions(
  categories: readonly Category[],
  kind: 'receita' | 'despesa',
): CategoryOption[] {
  const grupo = kind === 'receita' ? 'income' : 'expense';
  const ativas = categories.filter((c) => c.group === grupo && !c.archived);
  const out: CategoryOption[] = [];
  for (const pai of ativas.filter((c) => c.parentId === null)) {
    out.push({ value: pai.id, label: pai.name });
    for (const f of ativas.filter((c) => c.parentId === pai.id)) {
      out.push({ value: f.id, label: `${pai.name} › ${f.name}` });
    }
  }
  return out;
}

/** A categoria usada no lançamento mais recente do tipo, para já vir escolhida no próximo. */
export function lastCategory(rows: readonly FlowRow[], kind: 'receita' | 'despesa'): string | undefined {
  const r = [...rows].filter((x) => x.kind === kind).sort((a, b) => b.date.localeCompare(a.date))[0];
  return r?.parts.length === 1 ? r.parts[0]?.categoryId : undefined;
}

/**
 * UT-2-01 com J-02: as categorias usadas há pouco viram atalhos de um toque, sem vir escolhidas sozinhas.
 * Do lançamento mais novo para o mais antigo, sem repetir e só as que ainda podem ser usadas.
 */
export function recentCategories(
  rows: readonly FlowRow[],
  kind: 'receita' | 'despesa',
  usaveis: ReadonlySet<string>,
  n = 3,
): string[] {
  const saida: string[] = [];
  const ordem = [...rows]
    .filter((x) => x.kind === kind)
    .sort((a, b) => b.date.localeCompare(a.date) || b.entryId.localeCompare(a.entryId));
  for (const r of ordem) {
    for (const parte of r.parts) {
      if (usaveis.has(parte.categoryId) && !saida.includes(parte.categoryId)) saida.push(parte.categoryId);
      if (saida.length >= n) return saida;
    }
  }
  return saida;
}
