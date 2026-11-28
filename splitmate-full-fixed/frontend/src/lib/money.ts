// All money is handled as integer paise (1/100 rupee) so sums never drift. Mirrors the Java BigDecimal rules.
const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const fmt = (cents: number) => formatter.format(cents / 100);
const MAX_CENTS = 9_999_999_999;

/** Strictly parses "12", "12.5" or "12.50" into integer cents; returns null for anything else (incl. >2 decimals). */
export function toCents(input: string): number | null {
  const value = input.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, frac = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** Splits cents into n shares that add up exactly; the leftover cents go to the first shares. */
export function splitEqual(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}
