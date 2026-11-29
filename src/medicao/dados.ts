// Dados sintéticos para a medição de desempenho (Volume 09): 24 meses e 10 mil (ou 50 mil) lançamentos num
// espaço, montados direto no formato do backup, sem passar pela tela. Mistura receitas, despesas com
// categoria e descrição, transferências e alguns a vencer. Nomes e valores são inventados.
import { ENTITY } from '@/application/model';
import type { BackupWorkspace, StoredItem } from '@/application/ports';
import { addMonths, parseCivilDate } from '@/domain/civil-date';
import type { CivilDate } from '@/domain/civil-date';
import type { JournalEntry, LedgerAccount } from '@/domain/ledger';
import { money } from '@/domain/money';
import { recordFlow } from '@/domain/income-expense';
import { openingBalance, transfer } from '@/domain/operations';

export const MEDICAO_WS = 'medicao-espaco-pf';

const DESPESAS: readonly (readonly [string, readonly string[]])[] = [
  ['Mercado', ['Mercado Bom Preço', 'Supermercado Central', 'Feira do bairro', 'Padaria Pão Quente']],
  ['Restaurantes', ['Almoço no centro', 'Pizzaria Forno', 'Lanche da tarde', 'Delivery de sushi']],
  ['Transporte', ['Posto Avenida', 'Aplicativo de corrida', 'Ônibus', 'Estacionamento']],
  ['Moradia', ['Aluguel', 'Conta de luz', 'Conta de água', 'Internet fibra']],
  ['Saúde', ['Farmácia Vida', 'Consulta clínica', 'Plano de saúde']],
  ['Lazer', ['Cinema', 'Streaming de vídeo', 'Livraria', 'Show no sábado']],
];
const RECEITAS: readonly (readonly [string, readonly string[]])[] = [
  ['Salário', ['Salário mensal', 'Adiantamento salarial']],
  ['Renda extra', ['Projeto freelance', 'Venda de usado', 'Pix recebido']],
];

/** Gerador determinístico: a mesma medição em qualquer aparelho. */
function gerador(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function montarEspaco(hoje: CivilDate, lancamentos: number): BackupWorkspace {
  const ws = MEDICAO_WS;
  const sorte = gerador(20261125);
  const agora = `${hoje}T12:00:00.000Z`;
  const conta = (
    id: string,
    group: LedgerAccount['group'],
    name: string,
  ): { l: LedgerAccount; item: StoredItem } => ({
    l: { id, workspaceId: ws, group },
    item: { type: ENTITY.ledgerAccount, id, data: { id, workspaceId: ws, group, name } },
  });
  const abertura = conta('l-abertura', 'equity', 'Saldos de abertura');
  const ajuste = conta('l-ajuste', 'equity', 'Ajustes de saldo');
  const tarifa = conta('l-tarifa', 'expense', 'Tarifas bancárias');
  const contas = Array.from({ length: 10 }, (_, i) =>
    conta(`l-conta-${String(i)}`, 'asset', `Conta ${String(i + 1)}`),
  );
  const categorias = (lista: typeof DESPESAS, group: 'income' | 'expense') =>
    lista.map(([nome, descricoes], i) => {
      const c = conta(`l-cat-${group}-${String(i)}`, group, nome);
      const id = `cat-${group}-${String(i)}`;
      return {
        l: c.l,
        descricoes,
        items: [
          c.item,
          {
            type: ENTITY.category,
            id,
            data: {
              id,
              name: nome,
              group,
              parentId: null,
              ledgerAccountId: c.l.id,
              archived: false,
              createdAt: agora,
            },
          },
        ],
      };
    });
  const despesas = categorias(DESPESAS, 'expense');
  const receitas = categorias(RECEITAS, 'income');
  const entities: StoredItem[] = [
    ...despesas.flatMap((c) => c.items),
    ...receitas.flatMap((c) => c.items),
    {
      type: ENTITY.workspace,
      id: ws,
      data: {
        id: ws,
        kind: 'PF',
        name: 'Pessoal',
        currency: 'BRL',
        timeZone: 'America/Fortaleza',
        monthStartDay: 1,
        openingEquityId: abertura.l.id,
        adjustmentEquityId: ajuste.l.id,
        feeExpenseId: tarifa.l.id,
        archived: false,
        createdAt: agora,
      },
    },
    abertura.item,
    ajuste.item,
    tarifa.item,
    ...contas.flatMap((c, i) => [
      c.item,
      {
        type: ENTITY.account,
        id: `conta-${String(i)}`,
        data: {
          id: `conta-${String(i)}`,
          name: `Conta ${String(i + 1)}`,
          kind: 'corrente',
          ledgerAccountId: c.l.id,
          archived: false,
          createdAt: agora,
        },
      },
    ]),
  ];

  const inicio = addMonths(parseCivilDate(`${hoje.slice(0, 7)}-01`), -23);
  const entradas: JournalEntry[] = [];
  contas.forEach((c, i) => {
    entradas.push(
      ...openingBalance(
        { operationId: `abertura-${String(i)}`, workspaceId: ws, date: inicio },
        { account: c.l, openingEquity: abertura.l, amount: money(10_000_000) },
      ),
    );
  });
  for (let i = entradas.length; i < lancamentos; i++) {
    const mes = Math.floor((i / lancamentos) * 24);
    const dia = 1 + Math.floor(sorte() * 28);
    const data = parseCivilDate(`${addMonths(inicio, mes).slice(0, 7)}-${String(dia).padStart(2, '0')}`);
    const de = Math.floor(sorte() * 10);
    const ctx = { operationId: `op-${String(i)}`, workspaceId: ws, date: data <= hoje ? data : hoje };
    const tipo = sorte();
    if (tipo < 0.8) {
      // Receita (15%) ou despesa (65%), com categoria e descrição; uma parte fica a vencer.
      const receita = tipo < 0.15;
      const lista = receita ? receitas : despesas;
      const cat = lista[Math.floor(sorte() * lista.length)] ?? lista[0];
      if (!cat) continue;
      const desc = cat.descricoes[Math.floor(sorte() * cat.descricoes.length)] ?? 'Lançamento';
      entradas.push(
        ...recordFlow(ctx, {
          kind: receita ? 'receita' : 'despesa',
          account: contas[de]?.l ?? abertura.l,
          parts: [
            { category: cat.l, amount: money(100 + Math.floor(sorte() * (receita ? 500_000 : 40_000))) },
          ],
          status: sorte() < 0.03 ? 'pendente' : 'realizado',
          meta: { description: `${desc} ${String(1 + (i % 97))}` },
        }).add,
      );
      continue;
    }
    const para = (de + 1 + Math.floor(sorte() * 9)) % 10;
    const fee = sorte() < 0.2 ? 1 + Math.floor(sorte() * 500) : 0;
    entradas.push(
      ...transfer(ctx, {
        from: contas[de]?.l ?? abertura.l,
        to: contas[para]?.l ?? abertura.l,
        amount: money(100 + Math.floor(sorte() * 50_000)),
        ...(fee ? { fee: money(fee), feeAccount: tarifa.l } : {}),
      }),
    );
  }
  const porMes = new Map<string, JournalEntry[]>();
  for (const e of entradas) {
    const mes = e.date.slice(0, 7);
    const lista = porMes.get(mes) ?? [];
    lista.push(e);
    porMes.set(mes, lista);
  }
  return {
    workspaceId: ws,
    entities,
    journal: [...porMes].map(([month, entries]) => ({ month, entries })),
    audit: [],
    operations: entradas.map((e) => ({ operationId: e.operationId, at: agora, entryIds: [e.entryId] })),
  };
}
