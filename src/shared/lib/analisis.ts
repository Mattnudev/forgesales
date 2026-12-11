import type { Oportunidad } from '@/shared/types/oportunidad';
import { agg, seriesBy, type AggResult } from '@/shared/lib/utils';
import { trimestreDe } from '@/shared/lib/fechas';

/** Mínimo de oportunidades cerradas para que una tasa individual sea confiable */
export const MIN_CERRADAS = 10;
/** Una abierta está estancada si su ciclo supera 1,5 × el ciclo promedio de las ganadas */
export const FACTOR_ESTANCADA = 1.5;

const abiertas = (filas: Oportunidad[]) => filas.filter(f => f.estado === 'Abierta');

export interface Tramo {
  k: string;
  n: number;
  monto: number;
}

/** N° y USD de oportunidades abiertas por etapa, en el orden natural de las etapas ("1 …", "2 …"). */
export function embudoPorEtapa(filas: Oportunidad[]): Tramo[] {
  const m = new Map<string, Tramo>();
  for (const f of abiertas(filas)) {
    const k = f.etapa || 'Sin etapa';
    const t = m.get(k) ?? { k, n: 0, monto: 0 };
    m.set(k, { ...t, n: t.n + 1, monto: t.monto + (f.monto ?? 0) });
  }
  return [...m.values()].sort((a, b) => a.k.localeCompare(b.k, 'es', { numeric: true }));
}

export interface TramoTrimestre extends Tramo {
  atrasado: number;
}

/** USD abiertos según el trimestre de la fecha de cierre estimada; "atrasado" = estimada ya vencida. */
export function pipelinePorTrimestre(filas: Oportunidad[], hoy: string): TramoTrimestre[] {
  const m = new Map<string, TramoTrimestre>();
  for (const f of abiertas(filas)) {
    const k = trimestreDe(f.fechaCierreEstimada) ?? 'Sin fecha';
    const t = m.get(k) ?? { k, n: 0, monto: 0, atrasado: 0 };
    const vencida = !!f.fechaCierreEstimada && f.fechaCierreEstimada < hoy;
    m.set(k, {
      ...t,
      n: t.n + 1,
      monto: t.monto + (f.monto ?? 0),
      atrasado: t.atrasado + (vencida ? f.monto ?? 0 : 0),
    });
  }
  return [...m.values()].sort((a, b) =>
    a.k === 'Sin fecha' ? 1 : b.k === 'Sin fecha' ? -1 : a.k.localeCompare(b.k),
  );
}

export function estancadas(filas: Oportunidad[]): { umbral: number | null; lista: Oportunidad[] } {
  const ciclo = agg(filas).ciclo;
  if (!ciclo) return { umbral: null, lista: [] };
  const umbral = ciclo * FACTOR_ESTANCADA;
  const lista = abiertas(filas)
    .filter(f => f.dias != null && f.dias > umbral)
    .sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0));
  return { umbral, lista };
}

export interface FilaRanking {
  k: string;
  a: AggResult;
  /** Diferencias contra el equipo: puntos de hit rate, días de ciclo, USD/día */
  dHit: number | null;
  dCiclo: number | null;
  dEfic: number | null;
  pocosDatos: boolean;
}

const resta = (x: number | null, y: number | null) => (x == null || y == null ? null : x - y);

export function rankingVendedores(filas: Oportunidad[]): { equipo: AggResult; filas: FilaRanking[] } {
  const equipo = agg(filas);
  const lista = seriesBy(filas, 'vendedor')
    .filter(s => s.k)
    .map(({ k, a }) => ({
      k,
      a,
      dHit: resta(a.hitN, equipo.hitN),
      dCiclo: resta(a.ciclo, equipo.ciclo),
      dEfic: resta(a.efic, equipo.efic),
      pocosDatos: a.c < MIN_CERRADAS,
    }))
    .sort((x, y) => y.a.ventas - x.a.ventas);
  return { equipo, filas: lista };
}

export interface FilaForecast {
  k: string;
  pipeline: number;
  hit: number | null;
  /** true si se usó el hit rate del equipo porque el vendedor tiene pocas cerradas */
  usaEquipo: boolean;
  estimado: number;
}

/** Estimación simple: pipeline abierto × hit rate histórico (por cantidad) del vendedor. */
export function forecast(filas: Oportunidad[]): { total: number; filas: FilaForecast[] } {
  const hitEquipo = agg(filas).hitN;
  const lista = seriesBy(filas, 'vendedor')
    .filter(s => s.k && s.a.ma > 0)
    .map(({ k, a }) => {
      const usaEquipo = a.c < MIN_CERRADAS || a.hitN == null;
      const hit = usaEquipo ? hitEquipo : a.hitN;
      return { k, pipeline: a.ma, hit, usaEquipo, estimado: a.ma * (hit ?? 0) };
    })
    .sort((x, y) => y.estimado - x.estimado);
  return { total: lista.reduce((s, f) => s + f.estimado, 0), filas: lista };
}
