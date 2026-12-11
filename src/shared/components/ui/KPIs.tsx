import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { formatNum, formatPct } from '@/shared/lib/utils';

export function KPIs() {
  const { resumen } = useDashboard();

  const kpis = [
    { label: 'Ventas', value: formatNum(resumen.ventas, 2), sub: 'M USD ganados' },
    { label: 'Hit rate (cant.)', value: formatPct(resumen.hitN), sub: `${resumen.g} / ${resumen.c} cerradas` },
    { label: 'Hit rate (monto)', value: formatPct(resumen.hitM), sub: 'USD ganados ÷ total' },
    { label: 'Ciclo promedio', value: resumen.ciclo ? Math.round(resumen.ciclo).toString() : '–', sub: 'Días (ganadas)' },
    { label: 'Eficiencia', value: resumen.efic ? formatNum(resumen.efic, 0) : '–', sub: 'USD / día ciclo' },
    { label: 'Pipeline', value: formatNum(resumen.pipe, 2), sub: 'M USD abiertas' },
  ];

  return (
    <div className="kpis">
      {kpis.map((k, i) => (
        <div key={i} className="kpi">
          <div className="l">{k.label}</div>
          <div className="v">{k.value}</div>
          <div className="s">{k.sub}</div>
        </div>
      ))}
    </div>
  );
}
