// Apoio da equipe vermelha: monta um arquivo da beta.20 com a soma de verificação certa.
import { beta20Checksum } from '@/application/beta20-file';

export function arquivoBeta20(
  state: Record<string, unknown>,
  createdAt = '2026-11-20T15:30:00.000Z',
): string {
  const payload = { schemaVersion: 4, state: { version: 4, schemaVersion: 4, ...state } };
  return JSON.stringify({
    format: 'orazao-backup',
    formatVersion: 1,
    createdAt,
    payload,
    checksum: beta20Checksum(payload),
  });
}

let n = 0;
export const lanc = (o: Record<string, unknown>) => ({
  id: `t${String(++n)}`,
  type: 'receita',
  status: 'pago',
  date: '2026-01-10',
  amountCents: 100,
  accountId: 'a',
  ...o,
});
