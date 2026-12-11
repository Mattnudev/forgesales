import { ESTADOS, type Estado, type Oportunidad } from '@/shared/types/oportunidad';
import { aISO, aNumero } from '@/shared/lib/excelParser';
import { diasEntre } from '@/shared/lib/fechas';

export type CampoEditable =
  | 'monto'
  | 'estado'
  | 'vendedor'
  | 'region'
  | 'empresa'
  | 'cliente'
  | 'fechaCreacion'
  | 'fechaCierre'
  | 'fechaCierreEstimada'
  | 'dias';

type Tipo = 'numero' | 'fecha' | 'estado' | 'texto';

export const CAMPOS_EDITABLES: Record<CampoEditable, { columna: string; tipo: Tipo; etiqueta: string }> = {
  monto: { columna: 'monto', tipo: 'numero', etiqueta: 'Monto' },
  estado: { columna: 'estado', tipo: 'estado', etiqueta: 'Estado' },
  vendedor: { columna: 'vendedor', tipo: 'texto', etiqueta: 'Vendedor' },
  region: { columna: 'region', tipo: 'texto', etiqueta: 'Región' },
  empresa: { columna: 'empresa', tipo: 'texto', etiqueta: 'Empresa' },
  cliente: { columna: 'cliente', tipo: 'texto', etiqueta: 'Faena' },
  fechaCreacion: { columna: 'fecha_creacion', tipo: 'fecha', etiqueta: 'Fecha creación' },
  fechaCierre: { columna: 'fecha_cierre', tipo: 'fecha', etiqueta: 'Fecha cierre' },
  fechaCierreEstimada: { columna: 'fecha_cierre_estimada', tipo: 'fecha', etiqueta: 'Cierre estimado' },
  dias: { columna: 'dias', tipo: 'numero', etiqueta: 'Días' },
};

const CAMPO_POR_COLUMNA = Object.fromEntries(
  Object.entries(CAMPOS_EDITABLES).map(([campo, d]) => [d.columna, campo as CampoEditable]),
) as Record<string, CampoEditable>;

export function campoDeColumna(columna: string): CampoEditable | null {
  return CAMPO_POR_COLUMNA[columna] ?? null;
}

export type Valor = string | number | null;

export type Validacion = { ok: true; valor: Valor } | { ok: false; error: string };

/** Valida lo que escribió el usuario según el tipo del campo. Vacío = null (salvo estado). */
export function validarValor(campo: CampoEditable, texto: string): Validacion {
  const t = texto.trim();
  const { tipo } = CAMPOS_EDITABLES[campo];
  if (tipo === 'estado') {
    return ESTADOS.includes(t as Estado) ? { ok: true, valor: t } : { ok: false, error: 'Estado: Ganada, Perdida o Abierta.' };
  }
  if (!t) return { ok: true, valor: null };
  if (tipo === 'numero') {
    const n = aNumero(t);
    if (n == null || n < 0) return { ok: false, error: 'Ingresa un número mayor o igual a 0.' };
    return { ok: true, valor: n };
  }
  if (tipo === 'fecha') {
    const iso = aISO(t);
    return iso ? { ok: true, valor: iso } : { ok: false, error: 'Fecha inválida: usa DD-MM-AAAA o AAAA-MM-DD.' };
  }
  return { ok: true, valor: t };
}

export function valorComoTexto(v: unknown): string {
  return v == null ? '' : String(v);
}

/** Convierte valor_anterior (texto guardado en la auditoría) de vuelta al tipo del campo. */
export function valorDesdeTexto(campo: CampoEditable, texto: string | null): Valor {
  if (texto == null || texto === '') return CAMPOS_EDITABLES[campo].tipo === 'estado' ? 'Abierta' : null;
  return CAMPOS_EDITABLES[campo].tipo === 'numero' ? Number(texto) : texto;
}

export interface ResultadoEdicion {
  fila: Oportunidad;
  /** Solo los campos que cambiaron (incluye "dias" si se recalculó) */
  cambios: Partial<Record<CampoEditable, Valor>>;
}

/**
 * Aplica un cambio y, si cambia el estado o una fecha, recalcula los días de ciclo
 * de las cerradas (creación → cierre). El año de cierre se deriva siempre de fechaCierre.
 */
export function aplicarEdicion(f: Oportunidad, campo: CampoEditable, valor: Valor): ResultadoEdicion {
  const fila = { ...f, [campo]: valor, editada: true } as Oportunidad;
  const cambios: ResultadoEdicion['cambios'] = {};
  if (valorComoTexto(f[campo]) !== valorComoTexto(valor)) cambios[campo] = valor;

  const afectaCiclo = campo === 'estado' || campo === 'fechaCierre' || campo === 'fechaCreacion';
  if (afectaCiclo && fila.estado !== 'Abierta') {
    const dias = diasEntre(fila.fechaCreacion, fila.fechaCierre);
    if (dias != null && dias >= 0 && dias !== f.dias) {
      fila.dias = dias;
      cambios.dias = dias;
    }
  }
  return { fila, cambios };
}
