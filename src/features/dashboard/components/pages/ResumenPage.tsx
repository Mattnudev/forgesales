import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { KPIs } from '@/shared/components/ui/KPIs';
import { Chart } from '@/shared/components/ui/Chart';
import { mkColData, mkLineData } from '@/shared/lib/utils';
import { formatNum, formatPct } from '@/shared/lib/utils';

export function ResumenPage() {
  const { filasFiltradas, seriesVendedores, seriesRegiones, seriesAños } = useDashboard();

  if (!filasFiltradas.length) {
    return <div className="card empty">No hay oportunidades con estos filtros.</div>;
  }

  const añosSeries = seriesAños;

  // Preparar datos con tooltips detallados - igual que el HTML original
  const tipFor = (k: string, a: any) => [
    String(k),
    `Ventas: ${formatNum(a.ventas, 2)} M USD`,
    `Ganadas / perdidas: ${a.g} / ${a.p}`,
    `Hit rate: ${formatPct(a.hitN)} (monto ${formatPct(a.hitM)})`,
    `Ciclo ganadas: ${Math.round(a.ciclo)} días`,
    `Eficiencia: ${formatNum(a.efic, 0)} USD/día`,
    `Cerradas: ${a.c}`,
  ];

  const ventasAño = mkColData(añosSeries, a => (a.c || a.g) ? a.ventas : null, v => formatNum(v, 2)).map(d => {
    if (!d.value) return { label: d.label, value: null };
    const match = añosSeries.find(s => s.k === d.label);
    const obj: any = { label: d.label, value: d.value };
    if (match) obj.tip = tipFor(d.label, match.a);
    return obj;
  });

  const hitAño = mkLineData(añosSeries, a => a.hitN, formatPct).map(d => {
    if (d.value === null) return { label: d.label, value: null };
    const match = añosSeries.find(s => s.k === d.label);
    const obj: any = { label: d.label, value: d.value };
    if (match) obj.tip = tipFor(d.label, match.a);
    return obj;
  });

  const stackAño = añosSeries.map(x => ({
    label: String(x.k),
    value: null,
    a: x.a.g,
    b: x.a.p,
    tip: [`${x.k}`, `Ganadas: ${x.a.g}`, `Perdidas: ${x.a.p}`, `Hit rate: ${formatPct(x.a.hitN)}`],
  }));

  const cicloAño = mkLineData(añosSeries, a => a.ciclo, v => v !== null ? Math.round(v).toString() : '–').map(d => {
    if (d.value === null) return { label: d.label, value: null };
    const match = añosSeries.find(s => s.k === d.label);
    const obj: any = { label: d.label, value: d.value };
    if (match) obj.tip = tipFor(d.label, match.a);
    return obj;
  });

  const ventasRegion = mkColData(seriesRegiones, a => a.ventas, v => formatNum(v, 2))
    .filter(d => (d.value ?? 0) > 0)
    .map(d => {
      const base: any = { label: d.label, value: d.value };
      if (!d.value) return base;
      const match = seriesRegiones.find(s => s.k === d.label);
      if (match) base.tip = [`Región: ${d.label}`, `Ventas: ${formatNum(d.value, 2)} M USD`, `Opps: ${match?.a.c ?? 0}`];
      return base;
    });

  const ventasVendedor = mkColData(seriesVendedores, a => a.ventas, v => formatNum(v, 2))
    .filter(d => (d.value ?? 0) > 0)
    .map(d => {
      const base: any = { label: d.label, value: d.value };
      if (!d.value) return base;
      const match = seriesVendedores.find(s => s.k === d.label);
      if (match) base.tip = [
        `Vendedor: ${d.label}`,
        `Ventas: ${formatNum(d.value, 2)} M USD`,
        `Opps: ${match?.a.c ?? 0}`,
        `Hit rate: ${formatPct(match?.a.hitN ?? null)}`
      ];
      return base;
    });

  return (
    <div className="tab-content">
      <KPIs />
      {/* Grid 2 columnas x 3 filas - igual que el HTML original */}
      <div className="grid">
        <div className="card">
          <h3>Ventas por año de cierre</h3>
          <div className="d">Millones de USD</div>
          <Chart id="c1" kind="col" data={ventasAño} title="Ventas por año" fmt={v => formatNum(v, 2)} fmtAxis={v => formatNum(v, 1)} />
        </div>
        <div className="card">
          <h3>Hit rate por año</h3>
          <div className="d">Ganadas ÷ cerradas</div>
          <Chart id="c2" kind="line" data={hitAño} title="Hit rate por año" fmt={formatPct} fmtAxis={v => formatNum(v * 100, 0) + '%'} />
        </div>
        <div className="card">
          <h3>Ganadas y perdidas por año</h3>
          <div className="d">Cantidad de oportunidades cerradas</div>
          <Chart id="c3" kind="stack" data={stackAño as any} title="Ganadas y perdidas" />
        </div>
        <div className="card">
          <h3>Período de cierre por año</h3>
          <div className="d">Días promedio de las ganadas</div>
          <Chart id="c4" kind="line" data={cicloAño} title="Ciclo por año" fmt={v => v !== null ? Math.round(v).toString() : '–'} />
        </div>
        <div className="card">
          <h3>Ventas por región</h3>
          <div className="d">Millones de USD</div>
          <Chart id="c5" kind="bar" data={ventasRegion} title="Ventas por región" fmt={v => formatNum(v, 2)} />
        </div>
        <div className="card">
          <h3>Ventas por vendedor</h3>
          <div className="d">Millones de USD</div>
          <Chart id="c6" kind="bar" data={ventasVendedor} title="Ventas por vendedor" fmt={v => formatNum(v, 2)} />
        </div>
      </div>
    </div>
  );
}
