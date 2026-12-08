// Entidades da Alpha 1 guardadas no espaço: o espaço e as contas (Volume 05, seção 2).
// Tudo o que volta do armazenamento passa por estes esquemas antes de chegar à interface (SEC-06).
import { z } from 'zod';
import { journalEntrySchema } from './journal-schema';

export const WORKSPACE_KINDS = ['PF', 'PJ'] as const;
export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number];

export const workspaceSchema = z.object({
  id: z.string().min(1).max(200),
  kind: z.enum(WORKSPACE_KINDS),
  name: z.string().trim().min(1).max(80),
  currency: z.literal('BRL'),
  timeZone: z.string().min(1).max(64),
  /** Dia em que começa o mês financeiro (COF-004). */
  monthStartDay: z.number().int().min(1).max(28),
  /** Contas do livro-razão criadas com o espaço. */
  openingEquityId: z.string().min(1).max(200),
  adjustmentEquityId: z.string().min(1).max(200),
  feeExpenseId: z.string().min(1).max(200),
  archived: z.boolean(),
  createdAt: z.string().max(40),
  /** D-054: espaço que veio de um backup restaurado como novo ou da beta.20; fica ao lado dos outros. */
  origin: z.object({ kind: z.enum(['backup', 'beta20']), at: z.string().max(40) }).optional(),
});
export type Workspace = z.infer<typeof workspaceSchema>;

/** Nome do espaço na tela. O Pessoal e o Negócio de sempre têm nome fixo no seletor; os que vieram de fora, o deles. */
export function workspaceLabel(w: Pick<Workspace, 'kind' | 'name' | 'origin'>, short = false): string {
  if (w.origin) return w.name;
  if (w.kind === 'PF') return 'Pessoal';
  return short ? 'Negócio' : w.name;
}

export const ACCOUNT_KINDS = [
  'corrente',
  'digital',
  'poupanca',
  'carteira',
  'dinheiro',
  'investimento',
] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  corrente: 'Conta corrente',
  digital: 'Conta digital',
  poupanca: 'Poupança',
  carteira: 'Carteira',
  dinheiro: 'Dinheiro',
  investimento: 'Investimento',
};

export const accountSchema = z.object({
  id: z.string().min(1).max(200),
  name: z.string().trim().min(1).max(60),
  kind: z.enum(ACCOUNT_KINDS),
  ledgerAccountId: z.string().min(1).max(200),
  archived: z.boolean(),
  /** CON-007: data civil em que a conta foi encerrada. Some quando ela é reativada. */
  closedAt: z.string().max(10).optional(),
  createdAt: z.string().max(40),
});
export type Account = z.infer<typeof accountSchema>;

export const ledgerAccountDataSchema = z.object({
  id: z.string().min(1).max(200),
  workspaceId: z.string().min(1).max(200),
  group: z.enum(['asset', 'liability', 'equity', 'income', 'expense']),
  name: z.string().max(80),
});

/**
 * CAT-001: categoria é uma conta interna do grupo Receitas ou Despesas (Volume 04, seção 3.1).
 * Subcategoria aponta para a categoria pai, sempre do mesmo grupo e de um nível só.
 */
export const categorySchema = z.object({
  id: z.string().min(1).max(200),
  name: z.string().trim().min(1).max(60),
  group: z.enum(['income', 'expense']),
  parentId: z.string().min(1).max(200).nullable(),
  ledgerAccountId: z.string().min(1).max(200),
  archived: z.boolean(),
  createdAt: z.string().max(40),
});
export type Category = z.infer<typeof categorySchema>;

/** CAT-003: "descrição contém X → categoria Y". Regra apagada fica com `removed`, porque item não se apaga. */
export const categoryRuleSchema = z.object({
  id: z.string().min(1).max(200),
  pattern: z.string().trim().min(2).max(80),
  categoryId: z.string().min(1).max(200),
  scope: z.enum(['receita', 'despesa', 'ambas']),
  priority: z.number().int().min(0).max(1_000_000),
  active: z.boolean(),
  removed: z.boolean(),
  createdAt: z.string().max(40),
});
export type CategoryRuleItem = z.infer<typeof categoryRuleSchema>;

/** IA-006: alerta dispensado não volta. Só o id do alerta e quando foi dispensado, cifrados no cofre. */
export const alertDismissalSchema = z.object({
  id: z.string().min(1).max(4000),
  at: z.string().max(40),
});

/**
 * LAN-009: dados de um comprovante. O arquivo, cifrado, fica no conjunto de anexos; aqui ficam o nome,
 * o tipo, o tamanho e a impressão digital (SHA-256) que a verificação de integridade confere (BKP-007).
 * `entryId` é o primeiro lançamento da corrente de edições, que não muda quando o lançamento é editado.
 */
export const attachmentSchema = z.object({
  id: z.string().min(1).max(200),
  entryId: z.string().min(1).max(200),
  name: z.string().min(1).max(120),
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  size: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  removed: z.boolean(),
  createdAt: z.string().max(40),
});
export type AttachmentItem = z.infer<typeof attachmentSchema>;

export const ENTITY = {
  workspace: 'workspace',
  account: 'account',
  ledgerAccount: 'ledger-account',
  category: 'category',
  categoryRule: 'category-rule',
  alertDismissal: 'alert-dismissal',
  attachment: 'attachment',
  importQuarantine: 'import-quarantine',
  deletedPending: 'deleted-pending',
} as const;

/**
 * D-058: lançamento a vencer excluído. O domínio apaga o pendente (ele não mexe em saldo), então uma cópia
 * fica cifrada no espaço para aparecer em Excluídos. Item não se apaga: restaurado fica com `restored`.
 */
export const deletedPendingSchema = z.object({
  id: z.string().min(1).max(200),
  entry: journalEntrySchema,
  deletedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  restored: z.boolean(),
});
export type DeletedPending = z.infer<typeof deletedPendingSchema>;

/** BKP-008: o que veio da beta.20 e não pôde virar lançamento. Fica cifrado no espaço, com o motivo. */
export const importQuarantineSchema = z.object({
  id: z.string().min(1).max(200),
  source: z.literal('beta20'),
  label: z.string().max(200),
  reason: z.string().max(300),
  /** O registro original, em JSON, para conferência. */
  original: z.string().max(4000),
  createdAt: z.string().max(40),
});
export type ImportQuarantineItem = z.infer<typeof importQuarantineSchema>;
