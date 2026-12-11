import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { Chart } from '@/shared/components/ui/Chart';
import { Table } from '@/shared/components/ui/Table';
import { mkColData, mkLineData, type AggResult } from '@/shared/lib/utils';
import { formatNum, formatPct } from '@/shared/lib/utils';

interface DimPageProps {
  dim: 'vendedor' | 'region' | 'año' | 'cliente';
  label: string;
  tableId: string;
  series: { k: string; a: AggResult }[];
}

export function DimPage({ dim, label, tableId, series }: DimPageProps) {
  const { state, dispatch } = useDashboard();
  const isAño = dim === 'año';

  const kind = isAño ? ['col', 'line', 'line', 'col'] : ['bar', 'bar', 'bar', 'bar'];

  const ventasData = mkColData(series, a => (a.c || a.g) ? a.ventas : null, v => formatNum(v, 2)).filter(d => d.value != null && (isAño || (d.value ?? 0) > 0));
  const hitData = mkLineData(series, a => a.hitN, formatPct);
  const cicloData = mkLineData(series, a => a.ciclo, v => v !== null ? Math.round(v).toString() : '–');
  const eficData = mkLineData(series, a => a.efic, v => formatNum(v, 0));

  const data = series.map(x => ({ k: String(x.k), ...x.a }));

  const sortState = state.orden[tableId];
  const handleSort = (k: string) => dispatch({ type: 'SET_SORT', tableId, key: k });

  const labelCapitalized = label.charAt(0).toUpperCase() + label.slice(1);

  const cols = [
    { key: 'k', label: labelCapitalized },
    { key: 'ventas', label: 'Ventas (M USD)', num: true, fmt: (v: number) => formatNum(v, 2) },
    { key: 'g', label: 'Ganadas', num: true },
    { key: 'p', label: 'Perdidas', num: true },
    { key: 'hitN', label: 'Hit rate (cant.)', num: true, fmt: formatPct },
    { key: 'hitM', label: 'Hit rate (monto)', num: true, fmt: formatPct },
    { key: 'ciclo', label: 'Ciclo (días)', num: true, fmt: (v: number) => Math.round(v).toString() },
    { key: 'efic', label: 'Eficiencia (USD/día)', num: true, fmt: (v: number) => formatNum(v, 0) },
    { key: 'pipe', label: 'Pipeline (M USD)', num: true, fmt: (v: number) => formatNum(v, 2) },
  ];

  return (
    <div className="tab-content">
      <div className="grid">
        <div className="card">
          <h3>Ventas por {label}</h3>
          <div className="d">Millones de USD</div>
          <Chart id={`${tableId}1`} kind={kind[0] as any} data={ventasData} title="Ventas" fmt={v => formatNum(v, 2)} fmtAxis={v => formatNum(v, 1)} />
        </div>
        <div className="card">
          <h3>Hit rate por {label}</h3>
          <div className="d">Ganadas ÷ cerradas · atenuado = menos de 10 cerradas</div>
          <Chart id={`${tableId}2`} kind={kind[1] as any} data={hitData} title="Hit rate" fmt={formatPct} fmtAxis={v => formatNum(v * 100, 0) + '%'} />
        </div>
        <div className="card">
          <h3>Período de cierre por {label}</h3>
          <div className="d">Días promedio de las ganadas</div>
          <Chart id={`${tableId}3`} kind={kind[2] as any} data={cicloData} title="Ciclo" fmt={v => v !== null ? Math.round(v).toString() : '–'} />
        </div>
        <div className="card">
          <h3>Eficiencia por {label}</h3>
          <div className="d">USD ganados por día de ciclo (todas las cerradas)</div>
          <Chart id={`${tableId}4`} kind={kind[3] as any} data={eficData} title="Eficiencia" fmt={v => formatNum(v, 0)} />
        </div>
      </div>
      <Table
        id={tableId}
        columns={cols}
        rows={data}
        sortKey={sortState?.key}
        sortDir={sortState?.direction ?? 1}
        onSort={handleSort}
      />
    </div>
  );
}
