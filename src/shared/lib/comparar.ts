import type { Oportunidad } from '@/shared/types/oportunidad';
import { norm } from '@/shared/lib/excelParser';

export type ClaveCruce = 'id' | 'nombre';

export interface Cambio {
  antes: Oportunidad;
  despues: Oportunidad;
}

export interface Comparacion {
  nuevas: Oportunidad[];
  desaparecidas: Oportunidad[];
  /** Abiertas en A que en B ya están ganadas o perdidas */
  cerradas: Cambio[];
  cambiosMonto: Cambio[];
  cambiosFecha: Cambio[];
}

/** Cruza por ID del Excel o, si el ID cambia entre reportes, por oportunidad + faena. */
export function claveDe(f: Oportunidad, clave: ClaveCruce): string {
  return clave === 'id' ? String(f.id) : `${norm(f.oportunidad)}|${norm(f.cliente)}`;
}

/** A = carga anterior, B = carga nueva */
export function compararCargas(a: Oportunidad[], b: Oportunidad[], clave: ClaveCruce = 'id'): Comparacion {
  const mapaA = new Map(a.map(f => [claveDe(f, clave), f]));
  const mapaB = new Map(b.map(f => [claveDe(f, clave), f]));
  const res: Comparacion = { nuevas: [], desaparecidas: [], cerradas: [], cambiosMonto: [], cambiosFecha: [] };

  for (const [k, despues] of mapaB) {
    const antes = mapaA.get(k);
    if (!antes) {
      res.nuevas.push(despues);
      continue;
    }
    if (antes.estado === 'Abierta' && despues.estado !== 'Abierta') res.cerradas.push({ antes, despues });
    if ((antes.monto ?? 0) !== (despues.monto ?? 0)) res.cambiosMonto.push({ antes, despues });
    if ((antes.fechaCierreEstimada ?? '') !== (despues.fechaCierreEstimada ?? '')) {
      res.cambiosFecha.push({ antes, despues });
    }
  }
  for (const [k, antes] of mapaA) if (!mapaB.has(k)) res.desaparecidas.push(antes);
  return res;
}
