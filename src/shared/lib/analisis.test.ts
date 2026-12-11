import { describe, it, expect } from 'vitest';
import type { Oportunidad } from '@/shared/types/oportunidad';
import { añoDe, diasEntre, dmy, hoyISO, trimestreDe } from './fechas';
import { atipicos, conteoEstados, esAtipico, mediana } from './calidad';
import { embudoPorEtapa, estancadas, forecast, pipelinePorTrimestre, rankingVendedores } from './analisis';
import { compararCargas } from './comparar';
import { filasParaExportar } from './exportar';

let siguienteId = 1;
const op = (o: Partial<Oportunidad> = {}): Oportunidad => ({
  id: siguienteId++,
  oportunidad: 'Opp',
  empresa: 'EmpresaX',
  cliente: 'FaenaY',
  region: 'Norte',
  vendedor: 'Ana',
  tipo: 'Nuevo',
  etapa: '',
  estado: 'Abierta',
  monto: 100,
  fechaCreacion: '2025-01-01',
  fechaCierre: null,
  fechaCierreEstimada: null,
  dias: 10,
  calidad: null,
  ...o,
});

describe('fechas', () => {
  it('extrae año y trimestre desde el texto, sin zona horaria', () => {
    expect(añoDe('2025-01-01')).toBe(2025);
    expect(añoDe(null)).toBeNull();
    expect(trimestreDe('2026-02-14')).toBe('2026-T1');
    expect(trimestreDe('2026-12-31')).toBe('2026-T4');
  });
  it('calcula días entre fechas y formatea DD-MM-AAAA', () => {
    expect(diasEntre('2025-01-01', '2025-03-01')).toBe(59);
    expect(diasEntre('2025-01-01', null)).toBeNull();
    expect(dmy('2025-09-30')).toBe('30-09-2025');
    expect(dmy('basura')).toBe('–');
  });
  it('hoyISO usa la fecha local', () => {
    expect(hoyISO(new Date(2026, 0, 1, 23, 59))).toBe('2026-01-01');
  });
});

describe('calidad', () => {
  it('mediana de pares e impares', () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(mediana([])).toBeNull();
  });
  it('marca ganadas de más de 1 M USD o de más de 3× la mediana', () => {
    const filas = [
      op({ estado: 'Ganada', monto: 100 }),
      op({ estado: 'Ganada', monto: 110 }),
      op({ estado: 'Ganada', monto: 120 }),
      op({ estado: 'Ganada', monto: 500 }),
      op({ estado: 'Ganada', monto: 2_000_000 }),
      op({ estado: 'Abierta', monto: 5_000_000 }),
    ];
    const r = atipicos(filas);
    expect(r.lista.map(a => a.fila.monto)).toEqual([2_000_000, 500]);
    expect(r.lista[0]!.motivo).toContain('1 M USD');
    expect(r.mediana).toBe(120);
    expect(esAtipico(filas[5]!, r.mediana)).toBe(false);
  });
  it('cuenta por estado', () => {
    expect(conteoEstados([op({ estado: 'Ganada' }), op(), op()])).toEqual({ Ganada: 1, Perdida: 0, Abierta: 2 });
  });
});

describe('análisis', () => {
  it('embudo agrupa abiertas por etapa en orden natural', () => {
    const r = embudoPorEtapa([
      op({ etapa: '10 Cierre', monto: 5 }),
      op({ etapa: '2 Calificar', monto: 1 }),
      op({ etapa: '2 Calificar', monto: 2 }),
      op({ etapa: '1 Prospecto', estado: 'Ganada' }),
    ]);
    expect(r).toEqual([
      { k: '2 Calificar', n: 2, monto: 3 },
      { k: '10 Cierre', n: 1, monto: 5 },
    ]);
  });
  it('pipeline por trimestre separa lo atrasado y deja "Sin fecha" al final', () => {
    const r = pipelinePorTrimestre(
      [
        op({ fechaCierreEstimada: '2026-01-15', monto: 10 }),
        op({ fechaCierreEstimada: '2026-03-20', monto: 5 }),
        op({ fechaCierreEstimada: null, monto: 7 }),
      ],
      '2026-02-01',
    );
    expect(r).toEqual([
      { k: '2026-T1', n: 2, monto: 15, atrasado: 10 },
      { k: 'Sin fecha', n: 1, monto: 7, atrasado: 0 },
    ]);
  });
  it('estancadas: abiertas con más de 1,5 × el ciclo de las ganadas', () => {
    const r = estancadas([
      op({ estado: 'Ganada', dias: 100 }),
      op({ dias: 151 }),
      op({ dias: 150 }),
    ]);
    expect(r.umbral).toBe(150);
    expect(r.lista.map(f => f.dias)).toEqual([151]);
  });
  it('ranking compara contra el equipo y atenúa a quien tiene pocas cerradas', () => {
    const r = rankingVendedores([
      op({ vendedor: 'Ana', estado: 'Ganada', monto: 1_000_000 }),
      op({ vendedor: 'Beto', estado: 'Perdida' }),
    ]);
    expect(r.equipo.hitN).toBe(0.5);
    expect(r.filas[0]).toMatchObject({ k: 'Ana', dHit: 0.5, pocosDatos: true });
  });
  it('forecast usa el hit rate del equipo si el vendedor tiene menos de 10 cerradas', () => {
    const r = forecast([
      op({ vendedor: 'Ana', estado: 'Ganada' }),
      op({ vendedor: 'Ana', estado: 'Perdida' }),
      op({ vendedor: 'Ana', monto: 1000 }),
    ]);
    expect(r.filas).toEqual([{ k: 'Ana', pipeline: 1000, hit: 0.5, usaEquipo: true, estimado: 500 }]);
    expect(r.total).toBe(500);
  });
});

describe('compararCargas', () => {
  const a = [
    op({ id: 1, estado: 'Abierta', monto: 100 }),
    op({ id: 2, monto: 200, fechaCierreEstimada: '2026-01-01' }),
    op({ id: 3 }),
  ];
  const b = [
    op({ id: 1, estado: 'Ganada', monto: 100 }),
    op({ id: 2, monto: 250, fechaCierreEstimada: '2026-06-01' }),
    op({ id: 4 }),
  ];

  it('detecta nuevas, cerradas, cambios y desaparecidas por ID', () => {
    const r = compararCargas(a, b);
    expect(r.nuevas.map(f => f.id)).toEqual([4]);
    expect(r.desaparecidas.map(f => f.id)).toEqual([3]);
    expect(r.cerradas.map(c => c.despues.id)).toEqual([1]);
    expect(r.cambiosMonto.map(c => c.despues.id)).toEqual([2]);
    expect(r.cambiosFecha.map(c => c.despues.id)).toEqual([2]);
  });
  it('puede cruzar por oportunidad + faena cuando cambian los ID', () => {
    const r = compararCargas(
      [op({ id: 1, oportunidad: 'Planta Á', cliente: 'Faena 1' })],
      [op({ id: 99, oportunidad: 'planta a', cliente: 'FAENA 1' })],
      'nombre',
    );
    expect(r.nuevas).toEqual([]);
    expect(r.desaparecidas).toEqual([]);
  });
});

describe('exportar', () => {
  it('usa encabezados en español y marca editadas/revisadas', () => {
    const [fila] = filasParaExportar([op({ id: 7, monto: 5, editada: true })]);
    expect(fila).toMatchObject({ ID: 7, 'Monto USD': 5, Faena: 'FaenaY', Editada: 'Sí', Revisada: 'No' });
  });
});
