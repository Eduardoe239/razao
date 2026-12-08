// Esquema de um lançamento do diário (SEC-06): usado pela infraestrutura ao ler do disco e pela
// aplicação ao ler o que foi guardado em Excluídos (D-058). Tudo o que vem de fora passa por aqui.
import { z } from 'zod';
import { isCivilDate } from '@/domain/civil-date';
import type { JournalEntry } from '@/domain/ledger';
import { MAX_AMOUNT } from '@/domain/money';

const id = z.string().min(1).max(200);
const civilDate = z
  .string()
  .refine(isCivilDate, 'data inválida')
  .transform((s) => s);

export const entryLineSchema = z.object({
  accountId: id,
  side: z.enum(['D', 'C']),
  amount: z.number().int().positive().max(MAX_AMOUNT),
});

function semVazios(links: {
  reverses?: string | undefined;
  replaces?: string | undefined;
  deletes?: string | undefined;
}): JournalEntry['links'] {
  return {
    ...(links.reverses === undefined ? {} : { reverses: links.reverses }),
    ...(links.replaces === undefined ? {} : { replaces: links.replaces }),
    ...(links.deletes === undefined ? {} : { deletes: links.deletes }),
  };
}

export const journalEntrySchema = z
  .object({
    entryId: id,
    operationId: id,
    workspaceId: id,
    date: civilDate,
    status: z.enum(['realizado', 'pendente']),
    kind: z.enum([
      'receita',
      'despesa',
      'transferencia',
      'compra_cartao',
      'pagamento_fatura',
      'estorno',
      'ajuste',
      'abertura',
      'titulo',
      'liquidacao',
      'retirada',
      'aporte',
    ]),
    currency: z.literal('BRL'),
    lines: z.array(entryLineSchema).min(2).max(500),
    links: z.object({ reverses: id.optional(), replaces: id.optional(), deletes: id.optional() }),
    meta: z.record(z.string().max(100), z.string().max(2000)),
  })
  // Sem chave opcional vazia: o formato do domínio não aceita "reverses: undefined".
  .transform((e): JournalEntry => ({ ...e, links: semVazios(e.links) }));
