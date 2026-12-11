import { formatNum, formatPct, formatDate, estadoBadgeClass } from '@/shared/lib/utils';

interface Column {
  key: string;
  label: string;
  num?: boolean;
  wrap?: boolean;
  fmt?: (v: any) => string;
  render?: (row: any) => React.ReactNode;
}

interface TableProps {
  id: string;
  columns: Column[];
  rows: any[];
  total?: number;
  sortKey?: string | undefined;
  sortDir?: 1 | -1;
  onSort?: (key: string) => void;
  shown?: number;
  onShowMore?: () => void;
  onExportCSV?: () => void;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
}

export function Table({
  columns,
  rows,
  total,
  sortKey,
  sortDir,
  onSort,
  shown,
  onShowMore,
  onExportCSV,
  searchValue,
  onSearchChange,
}: TableProps) {
  const displayRows = shown ? rows.slice(0, shown) : rows;

  return (
    <section className="card">
      <h3>{columns[0]?.label || 'Tabla'}</h3>
      {searchValue !== undefined && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <input
            type="search"
            placeholder="Buscar..."
            value={searchValue}
            onChange={e => onSearchChange?.(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          {onExportCSV && <button className="clear" onClick={onExportCSV}>Descargar CSV</button>}
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map(col => (
                <th key={col.key} className={col.num ? 'n' : ''} style={{ whiteSpace: col.wrap ? 'normal' : 'nowrap' }}>
                  {onSort && (
                    <button onClick={() => onSort(col.key)} style={{ textAlign: 'inherit' }}>
                      {col.label}
                      {sortKey === col.key && (sortDir === 1 ? ' ▲' : ' ▼')}
                    </button>
                  )}
                  {!onSort && col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row, i) => (
              <tr key={row.id ?? i}>
                {columns.map(col => {
                  const val = row[col.key];
                  let content: React.ReactNode;
                  if (col.render) {
                    content = col.render(row);
                  } else if (col.fmt) {
                    content = col.fmt(val);
                  } else if (col.key === 'estado') {
                    content = <span className={`badge ${estadoBadgeClass(val)}`}>{val}</span>;
                  } else if (col.key === 'fechaCreacion' || col.key === 'fechaCierre') {
                    content = formatDate(val);
                  } else if (col.key === 'hitN' || col.key === 'hitM') {
                    content = formatPct(val);
                  } else if (col.key === 'ventas' || col.key === 'monto' || col.key === 'pipe') {
                    content = formatNum(val, 2);
                  } else if (col.key === 'ciclo' || col.key === 'efic') {
                    content = val !== null && val !== undefined ? Math.round(val).toString() : '–';
                  } else {
                    content = val ?? '–';
                  }
                  return (
                    <td key={col.key} className={col.num ? 'n' : ''} style={{ whiteSpace: col.wrap ? 'normal' : 'nowrap' }}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onShowMore && shown && total && total > shown && (
        <button className="more" onClick={onShowMore}>
          Mostrar más ({total - shown} restantes)
        </button>
      )}
    </section>
  );
}
