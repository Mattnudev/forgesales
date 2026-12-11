/** Filas de la bóveda local (mismas columnas que tenían las tablas de Supabase). Fechas: texto YYYY-MM-DD. */

export interface Carga {
  id: string;
  user_id: string;
  nombre: string;
  archivo: string | null;
  fecha_corte: string;
  n_filas: number | null;
  notas: string | null;
  vigente: boolean;
  creada_en: string;
}

export interface OportunidadDB {
  id: string;
  carga_id: string;
  user_id: string;
  ext_id: number | null;
  oportunidad: string | null;
  empresa: string | null;
  cliente: string | null;
  region: string | null;
  vendedor: string | null;
  tipo: string | null;
  etapa: string | null;
  estado: 'Ganada' | 'Perdida' | 'Abierta';
  monto: number | string | null;
  fecha_creacion: string | null;
  fecha_cierre: string | null;
  fecha_cierre_estimada: string | null;
  dias: number | null;
  calidad: string | null;
  editada: boolean;
  revisada: boolean;
}

export interface Edicion {
  id: number;
  oportunidad_id: string;
  user_id: string;
  campo: string;
  valor_anterior: string | null;
  valor_nuevo: string | null;
  creada_en: string;
}
