import { describe, it, expect } from 'vitest'
import {
  num,
  pct,
  dmy,
  esc,
  estadoBadgeClass,
  agg,
  AggResult,
  groupBy,
  seriesBy,
  mk,
  kpis,
  mkColData,
  mkLineData,
  tableHTML,
} from './utils'
import type { Oportunidad } from '@/shared/types/oportunidad'

// Test data helpers
const createOportunidad = (overrides: Partial<Oportunidad> = {}): Oportunidad => ({
  id: 1,
  oportunidad: 'Test Opp',
  empresa: 'Test Corp',
  cliente: 'Test Client',
  region: 'Test Region',
  vendedor: 'Test Vendedor',
  tipo: 'Test Tipo',
  estado: 'Abierta',
  etapa: '',
  monto: 1000000,
  fechaCreacion: '2024-01-15',
  fechaCierre: '2024-06-15',
  fechaCierreEstimada: null,
  dias: 150,
  calidad: 'Alta',
  ...overrides,
})

describe('utils - formatting functions', () => {
  describe('num', () => {
    it('formats positive numbers with Chilean locale', () => {
      expect(num(1234567.89)).toBe('1.234.568')
      expect(num(1234567.89, 2)).toBe('1.234.567,89')
    })

    it('formats negative numbers', () => {
      expect(num(-1234567.89)).toBe('-1.234.568')
    })

    it('returns dash for null/undefined/NaN', () => {
      expect(num(null)).toBe('–')
      expect(num(undefined)).toBe('–')
      expect(num(NaN)).toBe('–')
    })

    it('handles zero', () => {
      expect(num(0)).toBe('0')
      expect(num(0, 2)).toBe('0,00')
    })
  })

  describe('pct', () => {
    it('formats as percentage with 1 decimal', () => {
      expect(pct(0.5)).toBe('50,0%')
      expect(pct(0.1234)).toBe('12,3%')
      expect(pct(1)).toBe('100,0%')
    })

    it('returns dash for null/undefined/NaN', () => {
      expect(pct(null)).toBe('–')
      expect(pct(undefined)).toBe('–')
      expect(pct(NaN)).toBe('–')
    })
  })

  describe('dmy', () => {
    it('formats ISO date to DD-MM-YYYY', () => {
      expect(dmy('2024-06-15T00:00:00.000Z')).toBe('15-06-2024')
      expect(dmy('2024-01-01T00:00:00.000Z')).toBe('01-01-2024')
    })

    it('returns dash for null/undefined/invalid', () => {
      expect(dmy(null)).toBe('–')
      expect(dmy(undefined)).toBe('–')
      expect(dmy('invalid')).toBe('–')
    })
  })

  describe('esc', () => {
    it('escapes HTML special characters', () => {
      expect(esc('a&b')).toBe('a&amp;b')
      expect(esc('a<b>c')).toBe('a&lt;b&gt;c')
      expect(esc('"quoted"')).toBe('&quot;quoted&quot;')
      expect(esc("'single'")).toBe('&#39;single&#39;')
    })

    it('handles empty string', () => {
      expect(esc('')).toBe('')
    })
  })

  describe('estadoBadgeClass', () => {
    it('returns correct badge class for each state', () => {
      expect(estadoBadgeClass('Ganada')).toBe('badge-good')
      expect(estadoBadgeClass('Perdida')).toBe('badge-bad')
      expect(estadoBadgeClass('Abierta')).toBe('badge-open')
      expect(estadoBadgeClass('Unknown')).toBe('badge-open')
    })
  })
})

describe('utils - aggregation functions', () => {
  describe('agg', () => {
    it('returns zeros for empty array', () => {
      const result = agg([])
      expect(result).toEqual({
        g: 0, p: 0, a: 0, c: 0,
        mg: 0, mp: 0, ma: 0,
        n: 0,
        ventas: 0,
        pipe: 0,
        hitN: null,
        hitM: null,
        ciclo: null,
        efic: null,
      })
    })

    it('counts Ganada correctly', () => {
      const rows = [
        createOportunidad({ estado: 'Ganada', monto: 1000000, dias: 100 }),
        createOportunidad({ estado: 'Ganada', monto: 2000000, dias: 200 }),
      ]
      const result = agg(rows)
      expect(result.g).toBe(2)
      expect(result.mg).toBe(3000000)
      expect(result.ventas).toBe(3)
      expect(result.hitN).toBe(1)
      expect(result.ciclo).toBe(150)
    })

    it('counts Perdida correctly', () => {
      const rows = [
        createOportunidad({ estado: 'Perdida', monto: 500000, dias: 50 }),
        createOportunidad({ estado: 'Perdida', monto: 1500000, dias: 150 }),
      ]
      const result = agg(rows)
      expect(result.p).toBe(2)
      expect(result.mp).toBe(2000000)
      expect(result.hitM).toBe(0)
    })

    it('counts Abierta correctly', () => {
      const rows = [
        createOportunidad({ estado: 'Abierta', monto: 1000000 }),
        createOportunidad({ estado: 'Abierta', monto: 2000000 }),
      ]
      const result = agg(rows)
      expect(result.a).toBe(2)
      expect(result.ma).toBe(3000000)
      expect(result.pipe).toBe(3)
    })

    it('mixed states calculates all metrics', () => {
      const rows = [
        createOportunidad({ estado: 'Ganada', monto: 1000000, dias: 100 }),
        createOportunidad({ estado: 'Perdida', monto: 500000, dias: 50 }),
        createOportunidad({ estado: 'Abierta', monto: 2000000 }),
      ]
      const result = agg(rows)
      expect(result.g).toBe(1)
      expect(result.p).toBe(1)
      expect(result.a).toBe(1)
      expect(result.c).toBe(2)
      expect(result.mg).toBe(1000000)
      expect(result.mp).toBe(500000)
      expect(result.ma).toBe(2000000)
      expect(result.hitN).toBe(0.5)
      expect(result.hitM).toBeCloseTo(1000000 / 1500000)
      expect(result.ciclo).toBe(100)
      expect(result.efic).toBeCloseTo(1000000 / 150)
    })

    it('handles null monto and dias', () => {
      const rows = [
        createOportunidad({ estado: 'Ganada', monto: null, dias: null }),
      ]
      const result = agg(rows)
      expect(result.mg).toBe(0)
      expect(result.ciclo).toBeNull()
    })
  })

  describe('groupBy', () => {
    it('groups by string key', () => {
      const rows = [
        { k: 'a', v: 1 },
        { k: 'b', v: 2 },
        { k: 'a', v: 3 },
      ]
      const result = groupBy(rows, 'k')
      expect(result).toHaveLength(2)
      expect(result.find(g => g.k === 'a')?.a).toHaveLength(2)
      expect(result.find(g => g.k === 'b')?.a).toHaveLength(1)
    })

    it('handles null/undefined keys as empty string', () => {
      const rows = [
        { k: 'a', v: 1 },
        { k: null, v: 2 },
        { k: undefined, v: 3 },
      ]
      const result = groupBy(rows, 'k')
      expect(result.find(g => g.k === '')?.a).toHaveLength(2)
    })
  })

  describe('seriesBy', () => {
    it('creates series grouped by key with agg', () => {
      const rows = [
        createOportunidad({ vendedor: 'Juan', estado: 'Ganada', monto: 1000000 }),
        createOportunidad({ vendedor: 'Juan', estado: 'Perdida', monto: 500000 }),
        createOportunidad({ vendedor: 'Maria', estado: 'Ganada', monto: 2000000 }),
      ]
      const result = seriesBy(rows, 'vendedor')
      expect(result).toHaveLength(2)
      const juan = result.find(s => s.k === 'Juan')
      expect(juan?.a.g).toBe(1)
      expect(juan?.a.p).toBe(1)
      const maria = result.find(s => s.k === 'Maria')
      expect(maria?.a.g).toBe(1)
    })

    it('sorts by key when key is fechaCierre', () => {
      const rows = [
        createOportunidad({ fechaCierre: '2025-01-01T00:00:00.000Z', estado: 'Ganada' }),
        createOportunidad({ fechaCierre: '2023-01-01T00:00:00.000Z', estado: 'Ganada' }),
        createOportunidad({ fechaCierre: '2024-01-01T00:00:00.000Z', estado: 'Ganada' }),
      ]
      const result = seriesBy(rows, 'fechaCierre')
      expect(result[0].k).toBe('2023')
      expect(result[1].k).toBe('2024')
      expect(result[2].k).toBe('2025')
    })
  })
})

describe('utils - chart data functions', () => {
  const sampleSeries = [
    { k: 'A', a: { g: 1, p: 1, a: 1, c: 2, mg: 100, mp: 50, ma: 200, n: 3, ventas: 0.1, pipe: 0.2, hitN: 0.5, hitM: 0.67, ciclo: 100, efic: 1 } as AggResult },
    { k: 'B', a: { g: 0, p: 2, a: 0, c: 2, mg: 0, mp: 200, ma: 0, n: 2, ventas: 0, pipe: 0, hitN: 0, hitM: 0, ciclo: null, efic: null } as AggResult },
    { k: 'C', a: { g: 5, p: 0, a: 0, c: 5, mg: 500, mp: 0, ma: 0, n: 5, ventas: 0.5, pipe: 0, hitN: 1, hitM: 1, ciclo: 50, efic: 10 } as AggResult },
  ]

  describe('mk', () => {
    it('returns all items when isY=true', () => {
      const result = mk(sampleSeries, a => a.ventas, num, true)
      expect(result).toHaveLength(3)
      expect(result[0].label).toBe('A')
      expect(result[0].value).toBe(0.1)
      expect(result[0].tip).toBeDefined()
    })

    it('filters out null values and sorts desc when isY=false', () => {
      const result = mk(sampleSeries, a => a.ventas, num, false)
      expect(result).toHaveLength(3)
      expect(result[0].label).toBe('C')
      expect(result[1].label).toBe('A')
      expect(result[2].label).toBe('B')
    })

    it('marks dim when c < MIN_N (10)', () => {
      const result = mk(sampleSeries, a => a.ventas, num, true)
      expect(result[0].dim).toBe(true)
      expect(result[1].dim).toBe(true)
      expect(result[2].dim).toBe(true)
    })

    it('does not mark dim when c >= MIN_N', () => {
      const bigSeries = { k: 'D', a: { ...sampleSeries[0].a, c: 15 } }
      const result = mk([bigSeries], a => a.ventas, num, true)
      expect(result[0].dim).toBe(false)
    })
  })

  describe('mkColData / mkLineData', () => {
    it('mkColData calls mk with isY=true', () => {
      const result = mkColData(sampleSeries, a => a.ventas, num)
      expect(result).toHaveLength(3)
    })

    it('mkLineData calls mk with isY=false', () => {
      const result = mkLineData(sampleSeries, a => a.ventas, num)
      expect(result).toHaveLength(3)
    })
  })
})

describe('utils - kpis', () => {
  it('generates HTML string with all KPI cards', () => {
    const aggResult: AggResult = {
      g: 10, p: 5, a: 20, c: 15,
      mg: 10000000, mp: 5000000, ma: 20000000,
      n: 35, ventas: 10, pipe: 20,
      hitN: 0.666, hitM: 0.666, ciclo: 120, efic: 83333,
    }
    const html = kpis(aggResult)
    expect(html).toContain('kpis')
    expect(html).toContain('Ventas (M USD)')
    expect(html).toContain('Hit rate (cantidad)')
    expect(html).toContain('Hit rate (monto)')
    expect(html).toContain('Ciclo promedio ganadas')
    expect(html).toContain('Eficiencia')
    expect(html).toContain('Pipeline abierto (M USD)')
  })
})

describe('utils - tableHTML', () => {
  const cols = [
    { k: 'name', l: 'Name' },
    { k: 'value', l: 'Value', num: true },
  ]
  const data = [
    { name: 'B', value: 2 },
    { name: 'A', value: 1 },
    { name: 'C', value: 3 },
  ]

  it('generates table HTML', () => {
    const result = tableHTML('test', cols, data, 10, { k: '', d: 1 })
    expect(result.html).toContain('<table>')
    expect(result.html).toContain('Name')
    expect(result.html).toContain('Value')
    expect(result.total).toBe(3)
  })

  it('sorts by column when sortState provided', () => {
    const result = tableHTML('test', cols, data, 10, { k: 'value', d: 1 })
    const aIdx = result.html.indexOf('A')
    const bIdx = result.html.indexOf('B')
    const cIdx = result.html.indexOf('C')
    expect(aIdx).toBeLessThan(bIdx)
    expect(bIdx).toBeLessThan(cIdx)
  })

  it('sorts descending when d=-1', () => {
    const result = tableHTML('test', cols, data, 10, { k: 'value', d: -1 })
    const aIdx = result.html.indexOf('A')
    const cIdx = result.html.indexOf('C')
    expect(cIdx).toBeLessThan(aIdx)
  })

  it('limits rows when limit provided', () => {
    const result = tableHTML('test', cols, data, 2, { k: '', d: 1 })
    const rowCount = (result.html.match(/<tr>/g) || []).length - 1
    expect(rowCount).toBe(2)
  })

  it('uses custom formatter when f provided', () => {
    const customCols = [{ k: 'value', l: 'Value', num: true, f: (v) => `USD ${v}` }]
    const result = tableHTML('test', customCols, data, 10, { k: '', d: 1 })
    expect(result.html).toContain('USD 1')
    expect(result.html).toContain('USD 2')
  })

  it('uses row renderer when r provided', () => {
    const customCols = [{ k: 'name', l: 'Name', r: (row) => `Row: ${row.name}` }]
    const result = tableHTML('test', customCols, data, 10, { k: '', d: 1 })
    expect(result.html).toContain('Row: A')
    expect(result.html).toContain('Row: B')
  })

  it('uses sort value extractor when sv provided', () => {
    const customCols = [{ k: 'name', l: 'Name', sv: (row) => row.value }]
    const result = tableHTML('test', customCols, data, 10, { k: 'name', d: 1 })
    const aIdx = result.html.indexOf('A')
    const bIdx = result.html.indexOf('B')
    expect(aIdx).toBeLessThan(bIdx)
  })
})