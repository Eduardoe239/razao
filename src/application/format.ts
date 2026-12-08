// Formatos de exibição do design system: "R$ 1.240,00", sinal com o caractere "−" (U+2212), datas dd/mm/aaaa.
import type { CivilDate } from '@/domain/civil-date';
import { addDays, formatCivilDate, isCivilDate } from '@/domain/civil-date';
import { formatMoney, parseMoneyInput } from '@/domain/money-text';
import { formatRecoveryCode } from '@/domain/vault-policy';

export const MINUS = '−';

/** Centavos inteiros em texto. Com signed, valores positivos levam "+". */
export function formatBRL(cents: number, opts: { signed?: boolean } = {}): string {
  // Saldos e totais podem passar do limite de um lançamento (RT-A-02, RT-F-02): só não podem ser inválidos.
  const texto = Number.isSafeInteger(cents) ? formatMoney({ amount: Math.abs(cents), currency: 'BRL' }) : '—';
  if (cents < 0) return `${MINUS}\u00a0${texto}`;
  if (opts.signed && cents > 0) return `+\u00a0${texto}`;
  return texto;
}

export type MoneyInput = { ok: true; cents: number } | { ok: false; reason: string };

/** Lê o que a pessoa digitou num campo de valor. Nunca arredonda em silêncio. */
export function readMoney(text: string, allowNegative = false): MoneyInput {
  const limpo = text.replace(/−/g, '-');
  const r = parseMoneyInput(limpo, { allowNegative, allowCurrencySymbol: true });
  return r.ok ? { ok: true, cents: r.value.amount } : { ok: false, reason: r.reason };
}

export function formatDate(date: CivilDate): string {
  return formatCivilDate(date);
}

/** Data guardada como texto (aaaa-mm-dd), como a de encerramento da conta. */
export function formatStoredDate(text: string): string {
  return isCivilDate(text) ? formatCivilDate(text) : text;
}

/** O código aparece em 4 grupos de 6 (Volume 05, seção 3). */
export function recoveryGroups(code: string): string[] {
  return formatRecoveryCode(code).split('-');
}

/** UT-7-04: enquanto se digita, só números viram "dd/mm/aaaa"; colar "aaaa-mm-dd" também vale. */
export function maskDate(text: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (iso) return `${iso[3] ?? ''}/${iso[2] ?? ''}/${iso[1] ?? ''}`;
  const d = text.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "dd/mm/aaaa" para a data guardada; recusa dia que não existe (31/02) e ano fora de 1900 a 2199. */
export function readDate(text: string): { ok: true; date: CivilDate } | { ok: false; reason: string } {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(maskDate(text));
  if (!m) return { ok: false, reason: 'Digite a data como dia/mês/ano, por exemplo 07/12/2026.' };
  const iso = `${m[3] ?? ''}-${m[2] ?? ''}-${m[1] ?? ''}`;
  const ano = Number(m[3]);
  if (!isCivilDate(iso) || ano < 1900 || ano > 2199) return { ok: false, reason: 'Essa data não existe.' };
  return { ok: true, date: iso };
}

/** A data guardada (aaaa-mm-dd) como a pessoa lê e digita (dd/mm/aaaa). */
export function dateText(iso: string): string {
  return isCivilDate(iso) ? formatCivilDate(iso) : '';
}

/** A data guardada (aaaa-mm-dd) andando `days` dias, para os atalhos "Hoje" e "Ontem". */
export function shiftDate(iso: string, days: number): string {
  return isCivilDate(iso) ? addDays(iso, days) : iso;
}
