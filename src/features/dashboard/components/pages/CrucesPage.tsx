import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { formatNum, formatPct, agg, groupBy } from '@/shared/lib/utils';
import type { Oportunidad } from '@/shared/types/oportunidad';
import { añoDe } from '@/shared/lib/fechas';

export function CrucesPage() {
  const { filasFiltradas } = useDashboard();

  if (!filasFiltradas.length) {
    return <div className="card empty">No hay oportunidades con estos filtros.</div>;
  }

  const conAño = filasFiltradas.filter(r => r.fechaCierre);

  const matrices = [
    {
      key: 'vendedor' as keyof Oportunidad,
      label: 'Vendedor',
      metric: (a: ReturnType<typeof agg>) => a.c ? a.ventas : null,
      fmt: (v: number) => formatNum(v, 2),
      title: 'Ventas (M USD): vendedor por año',
      desc: 'Millones de USD ganados',
    },
    {
      key: 'vendedor' as keyof Oportunidad,
      label: 'Vendedor',
      metric: (a: ReturnType<typeof agg>) => a.hitN,
      fmt: formatPct,
      title: 'Hit rate: vendedor por año',
      desc: 'Ganadas ÷ cerradas',
    },
    {
      key: 'region' as keyof Oportunidad,
      label: 'Región',
      metric: (a: ReturnType<typeof agg>) => a.hitN,
      fmt: formatPct,
      title: 'Hit rate: región por año',
      desc: 'Ganadas ÷ cerradas',
    },
    {
      key: 'cliente' as keyof Oportunidad,
      label: 'Cliente',
      metric: (a: ReturnType<typeof agg>) => a.ciclo,
      fmt: (v: number) => Math.round(v).toString(),
      title: 'Período de cierre (días): cliente por año',
      desc: 'Días promedio de las ganadas',
    },
  ];

  const renderMatrix = (m: typeof matrices[0]) => {
    const years = [...new Set(conAño.map(r => añoDe(r.fechaCierre)!))].sort((a, b) => a - b);
    const keys = groupBy(conAño, m.key)
      .sort((a, b) => agg(b.a).ventas - agg(a.a).ventas)
      .map(x => x.k);

    const cells: Record<string, { value: number | null; agg: ReturnType<typeof agg> }> = {};
    let vals: number[] = [];

    for (const k of keys) {
      for (const y of years) {
        const a = agg(conAño.filter(r => r[m.key] === k && añoDe(r.fechaCierre) === y));
        const v = m.metric(a);
        cells[`${k}|${y}`] = { value: v, agg: a };
        if (v != null) vals.push(v);
      }
    }

    const mn = vals.length ? Math.min(...vals, 0) : 0;
    const mx = vals.length ? Math.max(...vals, 0) : 0;

    return (
      <section className="card" style={{ marginBottom: 12 }}>
        <h3>{m.title}</h3>
        <div className="d">{m.desc}</div>
        <div className="scroll">
          <table className="heat">
            <thead>
              <tr>
                <th>{m.label}</th>
                {years.map(y => <th key={y}>{y}</th>)}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {keys.map(k => {
                const tot = m.metric(agg(conAño.filter(r => r[m.key] === k && r.fechaCierre)));
                return (
                  <tr key={k}>
                    <td className="k">{k}</td>
                    {years.map(y => {
                      const cell = cells[`${k}|${y}`];
                      if (!cell) return <td key={y} className="low">–</td>;
                      if (cell.value == null) return <td key={y} className="low">–</td>;
                      const t = mx === mn ? 0 : (cell.value - mn) / (mx - mn);
                      const style: React.CSSProperties = {
                        background: `color-mix(in srgb, var(--s1) ${Math.round(8 + t * 80)}%, var(--surface))`,
                        color: t > 0.55 ? 'var(--on-s1)' : 'var(--text)',
                      };
                      return (
                        <td
                          key={y}
                          className={cell.agg.c < 5 ? 'low' : ''}
                          style={style}
                          title={`${k} · ${y} · cerradas: ${cell.agg.c}`}
                        >
                          {m.fmt(cell.value)}
                        </td>
                      );
                    })}
                    <td><b>{tot !== null ? m.fmt(tot) : '–'}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="tab-content">
      <p className="note">
        Cada celda se colorea de claro a oscuro según su valor dentro de la matriz.
        Celdas atenuadas = menos de 5 oportunidades cerradas. Pasa el cursor para ver la cantidad.
      </p>
      {matrices.map((m) => renderMatrix(m))}
    </div>
  );
}
