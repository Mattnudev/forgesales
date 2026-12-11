import type { Estado, Oportunidad } from '@/shared/types/oportunidad';

/** Ganadas por sobre este monto se marcan para revisión (los montos vienen de OCR). */
export const UMBRAL_ATIPICO_USD = 1_000_000;
export const FACTOR_MEDIANA = 3;

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

export interface Atipico {
  fila: Oportunidad;
  motivo: string;
}

/** Ganadas de más de 1 M USD o más de 3 veces la mediana de las ganadas. */
export function atipicos(filas: Oportunidad[]): { mediana: number | null; lista: Atipico[] } {
  const ganadas = filas.filter(f => f.estado === 'Ganada' && f.monto != null);
  const med = mediana(ganadas.map(f => f.monto!));
  const lista: Atipico[] = [];
  for (const f of ganadas) {
    const motivos: string[] = [];
    if (f.monto! > UMBRAL_ATIPICO_USD) motivos.push('más de 1 M USD');
    if (med && f.monto! > FACTOR_MEDIANA * med) motivos.push('más de 3× la mediana');
    if (motivos.length) lista.push({ fila: f, motivo: motivos.join(' y ') });
  }
  lista.sort((a, b) => (b.fila.monto ?? 0) - (a.fila.monto ?? 0));
  return { mediana: med, lista };
}

export function esAtipico(f: Oportunidad, med: number | null): boolean {
  if (f.estado !== 'Ganada' || f.monto == null) return false;
  return f.monto > UMBRAL_ATIPICO_USD || (!!med && f.monto > FACTOR_MEDIANA * med);
}

export function conteoEstados(filas: Oportunidad[]): Record<Estado, number> {
  const c: Record<Estado, number> = { Ganada: 0, Perdida: 0, Abierta: 0 };
  for (const f of filas) c[f.estado]++;
  return c;
}
