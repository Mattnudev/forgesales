import { useEffect, useRef } from 'react';
import { drawChart, type ChartItem, type StackChartItem, type ChartOptions } from '@/shared/lib/charts';
import { formatNum } from '@/shared/lib/utils';

interface ChartProps {
  id: string;
  kind: 'col' | 'line' | 'stack' | 'bar';
  data: ChartItem[] | StackChartItem[];
  title: string;
  fmt?: (v: number | null) => string;
  fmtAxis?: (v: number) => string;
}

export function Chart({ id, kind, data, title, fmt = formatNum, fmtAxis }: ChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.id = id;

    const opts: ChartOptions = fmtAxis ? { title, fmt, fmtAxis } : { title, fmt };
    drawChart(id, kind, data as ChartItem[] | StackChartItem[], opts);

    // Handle resize with debounce (HTML pattern)
    let resizeTimer: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        drawChart(id, kind, data, opts);
      }, 150);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(resizeTimer);
    };
  }, [id, kind, data, title, fmt, fmtAxis]);

  return <div ref={containerRef} className="chart" style={{ minHeight: 250 }} />;
}