import { useDashboard } from '@/features/dashboard/hooks/useDashboard';

export function Filters() {
  const { state, dispatch, opciones } = useDashboard();
  const { vendedores, regiones, clientes, años } = opciones;

  return (
    <section className="filters" aria-label="Filtros">
      <label>
        Año de cierre
        <select value={state.filtros.año} onChange={e => dispatch({ type: 'SET_FILTRO', key: 'año', value: e.target.value })}>
          <option value="">Todos</option>
          {años.map(a => <option key={a} value={String(a)}>{a}</option>)}
        </select>
      </label>
      <label>
        Vendedor
        <select value={state.filtros.vendedor} onChange={e => dispatch({ type: 'SET_FILTRO', key: 'vendedor', value: e.target.value })}>
          <option value="">Todos</option>
          {vendedores.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
      </label>
      <label>
        Región
        <select value={state.filtros.region} onChange={e => dispatch({ type: 'SET_FILTRO', key: 'region', value: e.target.value })}>
          <option value="">Todas</option>
          {regiones.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <label>
        Cliente
        <select value={state.filtros.cliente} onChange={e => dispatch({ type: 'SET_FILTRO', key: 'cliente', value: e.target.value })}>
          <option value="">Todos</option>
          {clientes.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <button className="clear" onClick={() => dispatch({ type: 'RESET_FILTROS' })}>Limpiar filtros</button>
    </section>
  );
}
