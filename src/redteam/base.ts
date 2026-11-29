// Base dos testes da equipe vermelha (financeiro). Dados sintéticos.
import type { FlowEntryInput } from '@/application/entry-ops';
import { cofreAberto } from '@/infra/test-helpers';

export async function preparar(kind: 'PF' | 'PJ' = 'PF') {
  const { s, m } = await cofreAberto();
  const op = () => s.newOperationId();
  const ws = await s.createWorkspace({ kind, name: kind === 'PF' ? 'Pessoal' : 'Empresa' });
  await s.createAccount(ws.id, {
    name: 'Banco Azul',
    kind: 'corrente',
    openingCents: 100000,
    operationId: op(),
  });
  await s.createAccount(ws.id, { name: 'Carteira', kind: 'carteira', openingCents: 0, operationId: op() });
  const contas = Object.fromEntries(
    (await s.view(ws.id)).accounts.map((a) => [a.account.name, a.account.id]),
  );
  const cats = await s.entries.categories(ws.id);
  const cat = (name: string) => cats.find((x) => x.name === name)?.id ?? '';
  const b = {
    s,
    m,
    ws,
    op,
    banco: contas['Banco Azul'] ?? '',
    carteira: contas['Carteira'] ?? '',
    mercado: cat('Mercado'),
    farmacia: cat('Farmácia'),
    salario: cat('Salário'),
    cats,
  };
  const despesa = (extra: Partial<FlowEntryInput> = {}): FlowEntryInput => ({
    kind: 'despesa',
    accountId: b.banco,
    parts: [{ categoryId: b.mercado, amountCents: 5000 }],
    date: '2027-03-08',
    status: 'realizado',
    description: 'Feira',
    operationId: op(),
    ...extra,
  });
  const view = async () => b.s.view(b.ws.id);
  const saldo = async (id: string) => (await view()).accounts.find((a) => a.account.id === id);
  return { ...b, despesa, view, saldo };
}
