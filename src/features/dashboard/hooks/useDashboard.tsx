import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { Oportunidad } from '@/shared/types/oportunidad';
import type { Carga } from '@/shared/types/datos';
import type { DashboardState, FilterState, SortState, TabKey } from '@/features/dashboard/types/dashboard';
import { agg, seriesBy, type AggResult } from '@/shared/lib/utils';
import { añoDe } from '@/shared/lib/fechas';
import { mensajeError } from '@/shared/lib/errores';
import { filasDeCarga, listarCargas } from '@/features/cargas/lib/cargasService';

const MOSTRADOS_INICIAL = 60;
const FILTROS_VACIOS: FilterState = { año: '', vendedor: '', region: '', cliente: '', busqueda: '' };

const initialState: DashboardState = {
  filtros: FILTROS_VACIOS,
  tabActivo: 'resumen',
  orden: {},
  mostrados: MOSTRADOS_INICIAL,
  cargas: [],
  cargaId: null,
  data: [],
  loading: true,
  error: null,
};

type Action =
  | { type: 'SET_FILTRO'; key: keyof FilterState; value: string }
  | { type: 'SET_TAB'; tab: TabKey }
  | { type: 'SET_SORT'; tableId: string; key: string }
  | { type: 'SET_MOSTRADOS'; n: number }
  | { type: 'RESET_FILTROS' }
  | { type: 'SET_CARGAS'; cargas: Carga[] }
  | { type: 'SET_CARGA'; cargaId: string | null; data: Oportunidad[] }
  | { type: 'SET_FILA'; fila: Oportunidad }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_ERROR'; error: string | null };

const CLAVES_TEXTO = ['k', 'oportunidad', 'cliente', 'empresa', 'region', 'vendedor', 'estado', 'tipo', 'etapa'];

function reducer(state: DashboardState, action: Action): DashboardState {
  switch (action.type) {
    case 'SET_FILTRO':
      return { ...state, filtros: { ...state.filtros, [action.key]: action.value }, mostrados: MOSTRADOS_INICIAL };
    case 'SET_TAB':
      return { ...state, tabActivo: action.tab };
    case 'SET_SORT': {
      const prev = state.orden[action.tableId];
      const direction: 1 | -1 =
        prev?.key === action.key ? (prev.direction === 1 ? -1 : 1) : CLAVES_TEXTO.includes(action.key) ? 1 : -1;
      const sort: SortState = { key: action.key, direction };
      return { ...state, orden: { ...state.orden, [action.tableId]: sort } };
    }
    case 'SET_MOSTRADOS':
      return { ...state, mostrados: action.n };
    case 'RESET_FILTROS':
      return { ...state, filtros: FILTROS_VACIOS, mostrados: MOSTRADOS_INICIAL };
    case 'SET_CARGAS':
      return { ...state, cargas: action.cargas };
    case 'SET_CARGA':
      return {
        ...state,
        cargaId: action.cargaId,
        data: action.data,
        filtros: FILTROS_VACIOS,
        mostrados: MOSTRADOS_INICIAL,
        loading: false,
        error: null,
      };
    case 'SET_FILA':
      return {
        ...state,
        data: state.data.map(f => (f.uid && f.uid === action.fila.uid ? action.fila : f)),
      };
    case 'SET_LOADING':
      return { ...state, loading: action.loading };
    case 'SET_ERROR':
      return { ...state, error: action.error, loading: false };
    default:
      return state;
  }
}

type Serie = { k: string; a: AggResult }[];

interface DashboardContextValue {
  state: DashboardState;
  dispatch: Dispatch<Action>;
  cargaActual: Carga | null;
  filasFiltradas: Oportunidad[];
  resumen: AggResult;
  seriesVendedores: Serie;
  seriesRegiones: Serie;
  seriesAños: Serie;
  seriesClientes: Serie;
  opciones: { vendedores: string[]; regiones: string[]; clientes: string[]; años: number[] };
  loading: boolean;
  /** Abre una carga del historial (null = ninguna) */
  seleccionarCarga: (id: string | null) => Promise<void>;
  /** Vuelve a leer el historial y abre la carga indicada (o la vigente / la más reciente) */
  recargarCargas: (abrir?: string | null) => Promise<void>;
  /** Reemplaza una fila tras editarla */
  actualizarFila: (fila: Oportunidad) => void;
  /** Muestra filas que no quedaron guardadas en la base de datos (solo en esta sesión) */
  mostrarFilas: (filas: Oportunidad[]) => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

const mensaje = (err: unknown) => mensajeError(err, 'No se pudieron leer los datos');

function unicos(filas: Oportunidad[], key: 'vendedor' | 'region' | 'cliente'): string[] {
  return [...new Set(filas.map(f => f[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const seleccionarCarga = useCallback(async (id: string | null) => {
    if (!id) {
      dispatch({ type: 'SET_CARGA', cargaId: null, data: [] });
      return;
    }
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      dispatch({ type: 'SET_CARGA', cargaId: id, data: await filasDeCarga(id) });
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: mensaje(err) });
    }
  }, []);

  const recargarCargas = useCallback(
    async (abrir?: string | null) => {
      try {
        const cargas = await listarCargas();
        dispatch({ type: 'SET_CARGAS', cargas });
        const destino =
          (abrir && cargas.find(c => c.id === abrir)?.id) ??
          cargas.find(c => c.vigente)?.id ??
          cargas[0]?.id ??
          null;
        await seleccionarCarga(destino);
      } catch (err) {
        dispatch({ type: 'SET_ERROR', error: mensaje(err) });
      }
    },
    [seleccionarCarga],
  );

  useEffect(() => {
    void recargarCargas();
  }, [recargarCargas]);

  const actualizarFila = useCallback((fila: Oportunidad) => dispatch({ type: 'SET_FILA', fila }), []);
  const mostrarFilas = useCallback(
    (filas: Oportunidad[]) => dispatch({ type: 'SET_CARGA', cargaId: null, data: filas }),
    [],
  );

  const filasFiltradas = useMemo(() => {
    const { año, vendedor, region, cliente, busqueda } = state.filtros;
    const q = busqueda.toLowerCase();
    return state.data.filter(
      r =>
        (!año || añoDe(r.fechaCierre) === parseInt(año, 10)) &&
        (!vendedor || r.vendedor === vendedor) &&
        (!region || r.region === region) &&
        (!cliente || r.cliente === cliente) &&
        (!q || `${r.oportunidad} ${r.cliente} ${r.empresa} ${r.vendedor}`.toLowerCase().includes(q)),
    );
  }, [state.filtros, state.data]);

  const resumen = useMemo(() => agg(filasFiltradas), [filasFiltradas]);
  const seriesVendedores = useMemo(() => seriesBy(filasFiltradas, 'vendedor'), [filasFiltradas]);
  const seriesRegiones = useMemo(() => seriesBy(filasFiltradas, 'region'), [filasFiltradas]);
  const seriesClientes = useMemo(() => seriesBy(filasFiltradas, 'cliente'), [filasFiltradas]);

  const seriesAños = useMemo(() => {
    const porAño = new Map<number, Oportunidad[]>();
    for (const r of filasFiltradas) {
      const y = añoDe(r.fechaCierre);
      if (y != null) porAño.set(y, [...(porAño.get(y) ?? []), r]);
    }
    return [...porAño]
      .sort(([a], [b]) => a - b)
      .map(([k, filas]) => ({ k: String(k), a: agg(filas) }));
  }, [filasFiltradas]);

  const opciones = useMemo(
    () => ({
      vendedores: unicos(state.data, 'vendedor'),
      regiones: unicos(state.data, 'region'),
      clientes: unicos(state.data, 'cliente'),
      años: [...new Set(state.data.map(r => añoDe(r.fechaCierre)).filter((y): y is number => y != null))].sort(
        (a, b) => b - a,
      ),
    }),
    [state.data],
  );

  const cargaActual = state.cargas.find(c => c.id === state.cargaId) ?? null;

  return (
    <DashboardContext.Provider
      value={{
        state,
        dispatch,
        cargaActual,
        filasFiltradas,
        resumen,
        seriesVendedores,
        seriesRegiones,
        seriesAños,
        seriesClientes,
        opciones,
        loading: state.loading,
        seleccionarCarga,
        recargarCargas,
        actualizarFila,
        mostrarFilas,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider');
  return ctx;
}
