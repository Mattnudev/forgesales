import type { Oportunidad } from '@/shared/types/oportunidad';
import { dmy as dmyTexto } from '@/shared/lib/fechas';

/** Formatea número con separador de miles - HTML exact num() */
export function num(v: number | null, decimals = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  return v.toLocaleString('es-CL', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Formatea porcentaje - HTML exact pct() */
export function pct(v: number | null): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  return (v * 100).toLocaleString('es-CL', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + '%';
}

/** Formatea fecha YYYY-MM-DD a DD-MM-YYYY, sin zona horaria */
export function dmy(iso: string | null): string {
  return dmyTexto(iso ? iso.slice(0, 10) : null);
}

/** Escape HTML - HTML exact esc() */
export function esc(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Badge de estado */
export function estadoBadgeClass(estado: string): string {
  switch (estado) {
    case 'Ganada': return 'badge-good';
    case 'Perdida': return 'badge-bad';
    default: return 'badge-open';
  }
}

/** Agrega oportunidades - HTML exact agg() */
export interface AggResult {
  c: number;
  g: number;
  p: number;
  ventas: number;
  hitN: number | null;
  hitM: number | null;
  ciclo: number | null;
  efic: number | null;
  pipe: number;
  a: number; // abiertas
  n: number;
  mg: number;
  mp: number;
  ma: number;
}

export function agg(rows: Oportunidad[]): AggResult {
  let g = 0, p = 0, a = 0, mg = 0, mp = 0, ma = 0, dg = 0, dc = 0;
  let hasValidDias = false;
  for (const r of rows) {
    if (r.estado === 'Ganada') {
      g++;
      mg += r.monto || 0;
      if (r.dias != null && r.dias !== 0) {
        dg += r.dias;
        hasValidDias = true;
      }
      dc += r.dias || 0;
    }
    else if (r.estado === 'Perdida') { p++; mp += r.monto || 0; dc += r.dias || 0; }
    else { a++; ma += r.monto || 0; }
  }
  const c = g + p;
  return {
    g, p, a, c,
    mg, mp, ma,
    n: rows.length,
    ventas: mg / 1e6,
    pipe: ma / 1e6,
    hitN: c ? g / c : null,
    hitM: (mg + mp) ? mg / (mg + mp) : null,
    ciclo: (g && hasValidDias) ? dg / g : null,
    efic: dc ? mg / dc : null,
  };
}

/** Agrupa por clave - HTML exact groupBy() */
export function groupBy<T>(rows: T[], key: keyof T): { k: string; a: T[] }[] {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = String(r[key] ?? '');
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(r);
  }
  return [...m].map(([k, v]) => ({ k, a: v }));
}

/** Series para gráficos - HTML exact seriesBy() */
export function seriesBy(rows: Oportunidad[], key: keyof Oportunidad): { k: string; a: AggResult }[] {
  let g = groupBy(rows, key);
  if (key === 'fechaCierre') {
    // Extract year from ISO date string - avoid timezone issues by parsing string directly
    g = g
      .filter(x => x.k != null)
      .map(x => ({
        ...x,
        k: x.k ? parseInt(x.k.slice(0, 4), 10).toString() : x.k,
      }))
      .sort((x, y) => parseInt(x.k || '0') - parseInt(y.k || '0'));
  }
  return g.map(({ k, a }) => ({ k, a: agg(a) }));
}

// HTML exact tipFor()
const tipFor = (k: string, a: AggResult) => [
  String(k),
  `Ventas: ${num(a.ventas, 2)} M USD`,
  `Ganadas / perdidas: ${a.g} / ${a.p}`,
  `Hit rate: ${pct(a.hitN)} (monto ${pct(a.hitM)})`,
  `Ciclo ganadas: ${num(a.ciclo, 0)} días`,
  `Eficiencia: ${num(a.efic, 0)} USD/día`,
];

// HTML exact MIN_N for dimming
const MIN_N = 10;

/** Datos para gráficos - HTML exact mk() */
export function mk(
  series: { k: string; a: AggResult }[],
  fn: (a: AggResult) => number | null,
  _fmt: (v: number | null) => string,
  isY: boolean,
  _dimKey?: string
): { label: string; value: number | null; dim?: boolean; tip?: string[] }[] {
  const it = series.map(x => ({
    label: String(x.k),
    value: fn(x.a),
    dim: x.a.c < MIN_N,
    tip: tipFor(x.k, x.a).concat([`Cerradas: ${x.a.c}`]),
  }));
  let v = it.filter(i => i.value != null);
  if (!isY) v.sort((a, b) => (b.value || 0) - (a.value || 0));
  return isY ? it : v;
}

/** KPIs - HTML exact kpis() */
export function kpis(a: AggResult): string {
  const k = (l: string, v: string, s: string) =>
    `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  return `<div class="kpis">` +
    k('Ventas (M USD)', num(a.ventas, 2), `${a.g} oportunidades ganadas`) +
    k('Hit rate (cantidad)', pct(a.hitN), `${a.g} ganadas de ${a.c} cerradas`) +
    k('Hit rate (monto)', pct(a.hitM), 'USD ganados ÷ USD cerrados') +
    k('Ciclo promedio ganadas', num(a.ciclo, 0) + ' días', 'creación → cierre') +
    k('Eficiencia', num(a.efic, 0) + ' USD/día', 'USD ganados ÷ días de ciclo') +
    k('Pipeline abierto (M USD)', num(a.pipe, 2), `${a.a} oportunidades abiertas`) +
    `</div>`;
}

/** Legend for stack chart */
export const LEG = '<div class="legend"><span><i style="background:var(--s1)"></i>Ganadas</span><span><i style="background:var(--s2)"></i>Perdidas</span></div>';

/** Card helper - HTML exact card() */
export function card(t: string, d: string, id: string, extra = ''): string {
  return `<section class="card"><h3>${esc(t)}</h3><div class="d">${esc(d || '')}</div>${extra || ''}<div class="chart" id="${id}"></div></section>`;
}

/** Backward compatibility aliases for existing components */
export const formatNum = num;
export const formatPct = pct;
export const formatDate = dmy;

/** mkColData - creates column chart data */
export function mkColData(series: { k: string; a: AggResult }[], fn: (a: AggResult) => number | null, fmt: (v: number | null) => string): { label: string; value: number | null; dim?: boolean; tip?: string[] }[] {
  return mk(series, fn, fmt, true);
}

/** mkLineData - creates line chart data */
export function mkLineData(series: { k: string; a: AggResult }[], fn: (a: AggResult) => number | null, fmt: (v: number | null) => string): { label: string; value: number | null; dim?: boolean; tip?: string[] }[] {
  return mk(series, fn, fmt, false);
}

/** Table HTML - HTML exact tableHTML() */
export interface TableCol {
  k: string;
  l: string;
  num?: boolean;
  wrap?: boolean;
  f?: (v: any, r: any) => string;
  r?: (r: any) => string;
  sv?: (r: any) => any;
}

export interface TableResult {
  html: string;
  total: number;
}

export function tableHTML(id: string, cols: TableCol[], data: any[], limit: number, sortState: { k: string; d: number }): TableResult {
  const st = sortState;
  let d = [...data];
  if (st.k) {
    const col = cols.find(c => c.k === st.k);
    if (col) {
      d.sort((a, b) => {
        const x = col.sv ? col.sv(a) : a[col.k];
        const y = col.sv ? col.sv(b) : b[col.k];
        if (x == null) return 1;
        if (y == null) return -1;
        return (typeof x === 'string' ? x.localeCompare(y, 'es') : (x as number) - (y as number)) * st.d;
      });
    }
  }
  const total = d.length;
  if (limit) d = d.slice(0, limit);
  let h = `<div class="scroll"><table><thead><tr>` +
    cols.map(c => `<th class="${c.num ? 'n' : ''}"><button type="button" data-sort="${id}|${c.k}">${esc(c.l)}${st.k === c.k ? (st.d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('') +
    `</tr></thead><tbody>`;
  for (const r of d) {
    h += '<tr>' + cols.map(c => `<td class="${c.num ? 'n' : ''}${c.wrap ? ' wrap' : ''}">${c.r ? c.r(r) : esc(c.f ? c.f(r[c.k], r) : r[c.k])}</td>`).join('') + '</tr>';
  }
  return { html: h + '</tbody></table></div>', total };
}