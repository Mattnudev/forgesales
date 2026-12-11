/**
 * Chart utilities ported exactly from Dashboard_Ventas.html
 * All functions match the original JavaScript implementation
 */

// HTML exact nice() function
export function nice(v: number): number {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}

// HTML exact rbar() for horizontal bar charts
export function rbar(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w / 2, h / 2);
  return `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
}

// HTML exact rtop() for column/stack charts (rounded top)
export function rtop(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
}

// HTML exact axisY() - generates Y axis grid lines and labels
export function axisY(
  W: number, l: number, r: number, t: number, ih: number, max: number, fmt: (v: number) => string
): string {
  let s = '';
  for (let k = 0; k <= 4; k++) {
    const y = t + ih - ih * k / 4;
    s += `<line x1="${l}" x2="${W - r}" y1="${y}" y2="${y}" stroke="var(--grid)" stroke-dasharray="2,2" opacity="0.5"/>`;
    s += `<text x="${l - 6}" y="${y + 4}" text-anchor="end" class="ax" font-size="11" fill="var(--text2)">${fmt(max * k / 4)}</text>`;
  }
  return s;
}

// Chart item types matching HTML
export interface ChartItem {
  label: string;
  value: number | null;
  tip?: string[];
  dim?: boolean;
}

export interface StackChartItem {
  label: string;
  a: number; // ganadas
  b: number; // perdidas
  tip?: string[];
}

export interface ChartOptions {
  title: string;
  fmt: (v: number | null) => string;
  fmtAxis?: (v: number) => string;
}

// Global tooltip element (HTML pattern)
let tipEl: HTMLDivElement | null = null;

function ensureTipEl(): HTMLDivElement {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'chart-tip';
    document.body.appendChild(tipEl);
  }
  return tipEl;
}

// HTML exact showTip()
export function showTip(e: MouseEvent, lines: string[]): void {
  const tip = ensureTipEl();
  tip.innerHTML = '';
  lines.forEach((l, i) => {
    const d = document.createElement('div');
    if (i === 0) d.className = 'tt';
    d.textContent = l;
    tip.appendChild(d);
  });
  tip.style.display = 'block';
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let x = e.clientX + 14;
  let y = e.clientY + 14;
  if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
  if (y + h > window.innerHeight - 8) y = e.clientY - h - 14;
  tip.style.left = Math.max(4, x) + 'px';
  tip.style.top = Math.max(4, y) + 'px';
}

export function hideTip(): void {
  if (tipEl) tipEl.style.display = 'none';
}

// HTML exact bind() - attaches tooltip events to chart groups
export function bindChart(el: HTMLElement, items: (ChartItem | StackChartItem)[]): void {
  el.querySelectorAll('[data-i]').forEach(g => {
    const idx = parseInt(g.getAttribute('data-i') || '0', 10);
    const it = items[idx];
    if (!it) return;
    const tip = it.tip || [it.label];
    g.addEventListener('mousemove', (e) => showTip(e as MouseEvent, tip));
    g.addEventListener('mouseleave', hideTip);
  });
}

// HTML exact escape function
function esc(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// HTML exact trunc function
function trunc(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// HTML exact barChart() - horizontal bar chart
export function barChart(
  el: HTMLElement,
  items: ChartItem[],
  o: ChartOptions
): void {
  if (!items.length) {
    el.innerHTML = '<div class="note">Sin datos</div>';
    return;
  }
  const W = el.clientWidth || 500;
  const rowH = 28;
  const top = 4;
  const labW = Math.min(180, Math.max(112, W * 0.34));
  const valW = 70;
  const bw = Math.max(40, W - labW - valW - 8);
  const H = items.length * rowH + top * 2;
  const max = Math.max(...items.map(i => i.value || 0), 1e-9);

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">`;
  items.forEach((it, i) => {
    const y = top + i * rowH;
    const val = it.value ?? 0;
    const w = Math.max(2, val / max * bw);
    s += `<g data-i="${i}"><rect x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent"/>`;
    s += `<text x="${labW - 8}" y="${y + rowH / 2 + 4}" text-anchor="end" class="lb" font-size="12" fill="var(--text)">${esc(trunc(it.label, Math.floor((labW - 12) / 6.6)))}</text>`;
    s += `<path d="${rbar(labW, y + 6, w, rowH - 12, 4)}" fill="var(--s1)" opacity="${it.dim ? 0.45 : 1}"/>`;
    s += `<text x="${labW + w + 6}" y="${y + rowH / 2 + 4}" class="vl" font-size="12" fill="var(--text2)">${o.fmt(it.value)}</text></g>`;
  });
  el.innerHTML = s + '</svg>';
  bindChart(el, items);
}

// HTML exact colChart() - vertical column chart
export function colChart(
  el: HTMLElement,
  items: ChartItem[],
  o: ChartOptions
): void {
  if (!items.length) {
    el.innerHTML = '<div class="note">Sin datos</div>';
    return;
  }
  const W = el.clientWidth || 500;
  const H = 250;
  const l = 48, r = 8, t = 20, b = 28;
  const iw = W - l - r;
  const ih = H - t - b;
  const n = items.length;
  const step = iw / n;
  const bw = Math.min(52, step * 0.62);
  const max = nice(Math.max(...items.map(i => i.value || 0), 1e-9) * 1.02);

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">`;
  s += axisY(W, l, r, t, ih, max, o.fmtAxis || o.fmt);
  s += `<line x1="${l}" y1="${t}" x2="${l}" y2="${t + ih}" stroke="var(--text2)"/>`;
  s += `<line x1="${l}" y1="${t + ih}" x2="${W - r}" y2="${t + ih}" stroke="var(--text2)"/>`;

  items.forEach((it, i) => {
    const cx = l + step * (i + 0.5);
    const val = it.value ?? 0;
    const h = Math.max(1, val / max * ih);
    s += `<g data-i="${i}"><rect x="${cx - step / 2}" y="${t}" width="${step}" height="${ih + b}" fill="transparent"/>`;
    s += `<path d="${rtop(cx - bw / 2, t + ih - h, bw, h, 4)}" fill="var(--s1)" opacity="${it.dim ? 0.45 : 1}"/>`;
    if (step > 44) {
      s += `<text x="${cx}" y="${t + ih - h - 5}" text-anchor="middle" class="vl" font-size="12" fill="var(--text)" font-weight="650">${o.fmt(it.value)}</text>`;
    }
    s += `<text x="${cx}" y="${H - 9}" text-anchor="middle" class="lb" font-size="12" fill="var(--text)">${esc(it.label)}</text></g>`;
  });
  el.innerHTML = s + '</svg>';
  bindChart(el, items);
}

// HTML exact stackChart() - stacked column chart (ganadas/perdidas)
export function stackChart(
  el: HTMLElement,
  items: StackChartItem[],
  o: ChartOptions
): void {
  if (!items.length) {
    el.innerHTML = '<div class="note">Sin datos</div>';
    return;
  }
  const W = el.clientWidth || 500;
  const H = 250;
  const l = 40, r = 8, t = 14, b = 28;
  const iw = W - l - r;
  const ih = H - t - b;
  const n = items.length;
  const step = iw / n;
  const bw = Math.min(52, step * 0.62);
  const max = nice(Math.max(...items.map(i => (i.a || 0) + (i.b || 0)), 1) * 1.02);

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">`;
  s += axisY(W, l, r, t, ih, max, o.fmtAxis ?? (v => String(Math.round(v))));
  s += `<line x1="${l}" y1="${t}" x2="${l}" y2="${t + ih}" stroke="var(--text2)"/>`;
  s += `<line x1="${l}" y1="${t + ih}" x2="${W - r}" y2="${t + ih}" stroke="var(--text2)"/>`;

  items.forEach((it, i) => {
    const cx = l + step * (i + 0.5);
    const ha = (it.a || 0) / max * ih;
    const hb = (it.b || 0) / max * ih;
    s += `<g data-i="${i}"><rect x="${cx - step / 2}" y="${t}" width="${step}" height="${ih + b}" fill="transparent"/>`;
    if (it.a && it.a > 0) {
      s += `<rect x="${cx - bw / 2}" y="${t + ih - ha}" width="${bw}" height="${ha}" fill="var(--s1)"/>`;
    }
    if (it.b && it.b > 0) {
      s += `<path d="${rtop(cx - bw / 2, t + ih - ha - hb, bw, Math.max(0, hb - (it.a ? 2 : 0)), 4)}" fill="var(--s2)"/>`;
    }
    s += `<text x="${cx}" y="${H - 9}" text-anchor="middle" class="lb" font-size="12" fill="var(--text)">${esc(it.label)}</text></g>`;
  });
  el.innerHTML = s + '</svg>';
  bindChart(el, items);
}

// HTML exact lineChart() - line chart with points
export function lineChart(
  el: HTMLElement,
  items: ChartItem[],
  o: ChartOptions
): void {
  const pts = items.filter(i => i.value != null);
  if (!pts.length) {
    el.innerHTML = '<div class="note">Sin datos</div>';
    return;
  }
  const W = el.clientWidth || 500;
  const H = 250;
  const l = 48, r = 16, t = 20, b = 28;
  const iw = W - l - r;
  const ih = H - t - b;
  const n = items.length;
  const step = iw / n;
  const max = nice(Math.max(...pts.map(i => i.value!)) * 1.1);

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">`;
  s += axisY(W, l, r, t, ih, max, o.fmtAxis || o.fmt);
  s += `<line x1="${l}" y1="${t}" x2="${l}" y2="${t + ih}" stroke="var(--text2)"/>`;
  s += `<line x1="${l}" y1="${t + ih}" x2="${W - r}" y2="${t + ih}" stroke="var(--text2)"/>`;

  const X = (i: number) => l + step * (i + 0.5);
  const Y = (v: number) => t + ih - v / max * ih;

  let path = '';
  let pen = false;
  items.forEach((it, i) => {
    if (it.value == null) { pen = false; return; }
    path += (pen ? 'L' : 'M') + X(i) + ',' + Y(it.value);
    pen = true;
  });
  s += `<path d="${path}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`;

  items.forEach((it, i) => {
    const x = X(i);
    s += `<g data-i="${i}"><rect x="${x - step / 2}" y="${t}" width="${step}" height="${ih + b}" fill="transparent"/>`;
    if (it.value != null) {
      const y = Y(it.value);
      s += `<circle cx="${x}" cy="${y}" r="4.5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2"/>`;
    }
    s += `<text x="${x}" y="${H - 9}" text-anchor="middle" class="lb" font-size="12" fill="var(--text)">${esc(it.label)}</text></g>`;
  });

  // Last value label
  const lastIdx = [...items].reverse().findIndex(i => i.value != null);
  if (lastIdx !== -1) {
    const li = items.length - 1 - lastIdx;
    const item = items[li];
    if (item) {
      const lastVal = item.value ?? 0;
      s += `<text x="${X(li)}" y="${Y(lastVal) - 10}" text-anchor="middle" class="vl" font-size="12" fill="var(--text)" font-weight="650">${o.fmt(item.value)}</text>`;
    }
  }

  el.innerHTML = s + '</svg>';
  bindChart(el, items);
}

// Draw function to dispatch to correct chart type
export function drawChart(
  id: string,
  kind: 'bar' | 'col' | 'line' | 'stack',
  items: ChartItem[] | StackChartItem[],
  o: ChartOptions
): void {
  const el = document.getElementById(id);
  if (!el) return;
  switch (kind) {
    case 'bar': barChart(el, items as ChartItem[], o); break;
    case 'col': colChart(el, items as ChartItem[], o); break;
    case 'line': lineChart(el, items as ChartItem[], o); break;
    case 'stack': stackChart(el, items as StackChartItem[], o); break;
  }
}
