export type Estado = 'Abierta' | 'Ganada' | 'Perdida';

export const ESTADOS: readonly Estado[] = ['Ganada', 'Perdida', 'Abierta'];

export interface Oportunidad {
  /** ID del Excel (ext_id en la base de datos) */
  id: number;
  /** ID de la fila en la bóveda local; ausente mientras la carga no se guarda */
  uid?: string;
  oportunidad: string;
  /** Casa matriz ("Cliente" en el Excel cuando existe la columna "Faena") */
  empresa: string;
  /** Faena ("Faena" en el Excel) */
  cliente: string;
  region: string;
  vendedor: string;
  tipo: string;
  etapa: string;
  estado: Estado;
  monto: number | null;
  /** Fechas de negocio como texto YYYY-MM-DD: nunca pasar por Date con zona horaria */
  fechaCreacion: string | null;
  fechaCierre: string | null;
  fechaCierreEstimada: string | null;
  dias: number | null;
  calidad: string | null;
  editada?: boolean;
  revisada?: boolean;
}

/** Campos que se pueden mapear a una columna del Excel */
export type CampoExcel =
  | 'id'
  | 'oportunidad'
  | 'empresa'
  | 'cliente'
  | 'region'
  | 'vendedor'
  | 'tipo'
  | 'etapa'
  | 'estado'
  | 'monto'
  | 'fechaCreacion'
  | 'fechaCierre'
  | 'fechaCierreEstimada'
  | 'dias'
  | 'calidad';

/** Campo de la app → encabezado exacto de la columna del Excel */
export type ColumnMapping = Partial<Record<CampoExcel, string>>;

/** Texto normalizado del estado del Excel → estado de la app */
export type EquivalenciasEstado = Record<string, Estado>;

export interface FilterState {
  año: string;
  vendedor: string;
  region: string;
  cliente: string;
  busqueda: string;
}
