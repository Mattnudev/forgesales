/**
 * Fechas de negocio como texto YYYY-MM-DD.
 * Nunca usar new Date('YYYY-MM-DD').getFullYear(): se interpreta en UTC y en Chile cae al día anterior.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function esISO(s: string | null | undefined): s is string {
  return !!s && ISO.test(s);
}

export function añoDe(iso: string | null | undefined): number | null {
  return esISO(iso) ? parseInt(iso.slice(0, 4), 10) : null;
}

/** "2026-02-14" → "2026-T1" */
export function trimestreDe(iso: string | null | undefined): string | null {
  if (!esISO(iso)) return null;
  const mes = parseInt(iso.slice(5, 7), 10);
  return `${iso.slice(0, 4)}-T${Math.ceil(mes / 3)}`;
}

function aDiaUTC(iso: string): number {
  const [, y, m, d] = iso.match(ISO)!;
  return Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000;
}

/** Días entre dos fechas (b - a); null si falta alguna. */
export function diasEntre(a: string | null | undefined, b: string | null | undefined): number | null {
  if (!esISO(a) || !esISO(b)) return null;
  return aDiaUTC(b) - aDiaUTC(a);
}

/** Fecha local de hoy como YYYY-MM-DD */
export function hoyISO(ahora: Date = new Date()): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${p2(ahora.getMonth() + 1)}-${p2(ahora.getDate())}`;
}

/** "2025-09-30" → "30-09-2025" */
export function dmy(iso: string | null | undefined): string {
  if (!esISO(iso)) return '–';
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
}
