import type { FilterState, Oportunidad } from '@/shared/types/oportunidad';
import type { Carga } from '@/shared/types/datos';

export type { FilterState };

export interface SortState {
  key: string;
  direction: 1 | -1;
}

export type TabKey =
  | 'resumen'
  | 'vendedores'
  | 'regiones'
  | 'años'
  | 'clientes'
  | 'cruces'
  | 'analisis'
  | 'evolucion'
  | 'detalle';

export interface DashboardState {
  filtros: FilterState;
  tabActivo: TabKey;
  orden: Record<string, SortState>;
  mostrados: number;
  cargas: Carga[];
  cargaId: string | null;
  data: Oportunidad[];
  loading: boolean;
  error: string | null;
}
