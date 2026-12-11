import * as boveda from '@/shared/lib/boveda';
import type { Oportunidad } from '@/shared/types/oportunidad';
import type { Carga, Edicion, OportunidadDB } from '@/shared/types/datos';
import {
  aplicarEdicion,
  CAMPOS_EDITABLES,
  valorComoTexto,
  valorDesdeTexto,
  campoDeColumna,
  type CampoEditable,
  type Valor,
} from './edicion';

export type { Carga, Edicion };

const USUARIO_LOCAL = 'local';

export function desdeDB(r: OportunidadDB): Oportunidad {
  return {
    id: r.ext_id ?? 0,
    uid: r.id,
    oportunidad: r.oportunidad ?? '',
    empresa: r.empresa ?? '',
    cliente: r.cliente ?? '',
    region: r.region ?? '',
    vendedor: r.vendedor ?? '',
    tipo: r.tipo ?? '',
    etapa: r.etapa ?? '',
    estado: r.estado,
    monto: r.monto == null ? null : Number(r.monto),
    fechaCreacion: r.fecha_creacion,
    fechaCierre: r.fecha_cierre,
    fechaCierreEstimada: r.fecha_cierre_estimada,
    dias: r.dias,
    calidad: r.calidad,
    editada: r.editada,
    revisada: r.revisada,
  };
}

function haciaDB(f: Oportunidad, cargaId: string): OportunidadDB {
  return {
    id: crypto.randomUUID(),
    carga_id: cargaId,
    user_id: USUARIO_LOCAL,
    ext_id: f.id,
    oportunidad: f.oportunidad,
    empresa: f.empresa,
    cliente: f.cliente,
    region: f.region,
    vendedor: f.vendedor,
    tipo: f.tipo,
    etapa: f.etapa || null,
    estado: f.estado,
    monto: f.monto,
    fecha_creacion: f.fechaCreacion,
    fecha_cierre: f.fechaCierre,
    fecha_cierre_estimada: f.fechaCierreEstimada,
    dias: f.dias == null ? null : Math.round(f.dias),
    calidad: f.calidad,
    editada: false,
    revisada: false,
  };
}

export interface NuevaCarga {
  nombre: string;
  archivo: string;
  fechaCorte: string;
  notas?: string;
}

/** Guarda la carga y todas sus filas en un solo cambio de la bóveda (no puede quedar a medias). */
export async function guardarCarga(filas: Oportunidad[], meta: NuevaCarga): Promise<Carga> {
  const d = boveda.leer();
  const carga: Carga = {
    id: crypto.randomUUID(),
    user_id: USUARIO_LOCAL,
    nombre: meta.nombre,
    archivo: meta.archivo,
    fecha_corte: meta.fechaCorte,
    n_filas: filas.length,
    notas: meta.notas || null,
    vigente: false,
    creada_en: new Date().toISOString(),
  };
  await boveda.guardar({
    ...d,
    cargas: [...d.cargas, carga],
    oportunidades: [...d.oportunidades, ...filas.map(f => haciaDB(f, carga.id))],
  });
  return carga;
}

export async function listarCargas(): Promise<Carga[]> {
  return [...boveda.leer().cargas].sort(
    (a, b) => b.fecha_corte.localeCompare(a.fecha_corte) || b.creada_en.localeCompare(a.creada_en),
  );
}

export async function filasDeCarga(cargaId: string): Promise<Oportunidad[]> {
  return boveda
    .leer()
    .oportunidades.filter(o => o.carga_id === cargaId)
    .sort((a, b) => (a.ext_id ?? 0) - (b.ext_id ?? 0))
    .map(desdeDB);
}

/** Estado y monto de las filas de todas las cargas: alimenta la evolución por fecha de corte. */
export async function filasLivianas(): Promise<Pick<OportunidadDB, 'carga_id' | 'estado' | 'monto'>[]> {
  return boveda.leer().oportunidades.map(({ carga_id, estado, monto }) => ({ carga_id, estado, monto }));
}

/** Borra la carga con sus filas y las ediciones de esas filas. */
export async function borrarCarga(id: string): Promise<void> {
  const d = boveda.leer();
  const filasBorradas = new Set(d.oportunidades.filter(o => o.carga_id === id).map(o => o.id));
  await boveda.guardar({
    ...d,
    cargas: d.cargas.filter(c => c.id !== id),
    oportunidades: d.oportunidades.filter(o => o.carga_id !== id),
    ediciones: d.ediciones.filter(e => !filasBorradas.has(e.oportunidad_id)),
  });
}

function actualizarCargas(cambio: (c: Carga) => Carga): Promise<void> {
  const d = boveda.leer();
  return boveda.guardar({ ...d, cargas: d.cargas.map(cambio) });
}

export async function renombrarCarga(id: string, nombre: string): Promise<void> {
  await actualizarCargas(c => (c.id === id ? { ...c, nombre } : c));
}

/** Deja una sola carga marcada como vigente (la que se abre por defecto). */
export async function marcarVigente(id: string): Promise<void> {
  await actualizarCargas(c => ({ ...c, vigente: c.id === id }));
}

function filaGuardada(uid: string | undefined): OportunidadDB {
  const r = uid ? boveda.leer().oportunidades.find(o => o.id === uid) : undefined;
  if (!r) throw new Error('La fila no está guardada.');
  return r;
}

/**
 * Cambia un campo, marca la fila como editada y deja registro en "ediciones"
 * (valor anterior y nuevo de cada columna que cambió, incluido "dias" si se recalculó).
 */
export async function editarCampo(f: Oportunidad, campo: CampoEditable, valor: Valor): Promise<Oportunidad> {
  const actual = filaGuardada(f.uid);
  const { fila, cambios } = aplicarEdicion(f, campo, valor);
  const campos = Object.keys(cambios) as CampoEditable[];
  if (!campos.length) return f;

  const d = boveda.leer();
  const nuevaFila: OportunidadDB = { ...actual, editada: true };
  for (const c of campos) Object.assign(nuevaFila, { [CAMPOS_EDITABLES[c].columna]: cambios[c] ?? null });

  const ahora = new Date().toISOString();
  let sig = d.ediciones.reduce((m, e) => Math.max(m, e.id), 0);
  const auditoria: Edicion[] = campos.map(c => ({
    id: ++sig,
    oportunidad_id: actual.id,
    user_id: USUARIO_LOCAL,
    campo: CAMPOS_EDITABLES[c].columna,
    valor_anterior: valorComoTexto(f[c]),
    valor_nuevo: valorComoTexto(cambios[c]),
    creada_en: ahora,
  }));

  await boveda.guardar({
    ...d,
    oportunidades: d.oportunidades.map(o => (o.id === actual.id ? nuevaFila : o)),
    ediciones: [...d.ediciones, ...auditoria],
  });
  return { ...fila, editada: true };
}

export async function historialDe(uid: string): Promise<Edicion[]> {
  return boveda
    .leer()
    .ediciones.filter(e => e.oportunidad_id === uid)
    .sort((a, b) => b.id - a.id);
}

/** Restaura el valor anterior de una edición (queda registrado como una edición más). */
export async function deshacer(f: Oportunidad, e: Edicion): Promise<Oportunidad> {
  const campo = campoDeColumna(e.campo);
  if (!campo) throw new Error(`Campo desconocido: ${e.campo}`);
  return editarCampo(f, campo, valorDesdeTexto(campo, e.valor_anterior));
}

export async function marcarRevisada(f: Oportunidad, revisada: boolean): Promise<Oportunidad> {
  const actual = filaGuardada(f.uid);
  const d = boveda.leer();
  await boveda.guardar({
    ...d,
    oportunidades: d.oportunidades.map(o => (o.id === actual.id ? { ...o, revisada } : o)),
  });
  return { ...f, revisada };
}
