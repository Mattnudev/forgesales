import { describe, expect, it } from 'vitest';
import { ESTADOS } from '@/shared/types/oportunidad';
import { generarDemo } from './datosDemo';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

describe('datos de ejemplo de la demo', () => {
  it('genera dos cortes con las mismas oportunidades', () => {
    const cortes = generarDemo();

    expect(cortes).toHaveLength(2);
    expect(cortes[0]!.fechaCorte < cortes[1]!.fechaCorte).toBe(true);
    expect(cortes[0]!.filas.length).toBeGreaterThan(150);
    expect(cortes[1]!.filas.map(f => f.id)).toEqual(cortes[0]!.filas.map(f => f.id));
  });

  it('es determinista: la misma semilla da los mismos datos', () => {
    expect(generarDemo(7)).toEqual(generarDemo(7));
    expect(generarDemo(7)).not.toEqual(generarDemo(8));
  });

  it('produce filas válidas para el dashboard', () => {
    for (const { filas, fechaCorte } of generarDemo()) {
      for (const f of filas) {
        expect(ESTADOS).toContain(f.estado);
        expect(f.monto).toBeGreaterThan(0);
        expect(f.fechaCreacion).toMatch(FECHA);
        expect(f.fechaCreacion! <= fechaCorte).toBe(true);
        if (f.estado === 'Abierta') {
          expect(f.fechaCierre).toBeNull();
          expect(f.fechaCierreEstimada).toMatch(FECHA);
        } else {
          expect(f.fechaCierre).toMatch(FECHA);
          expect(f.fechaCierre! >= f.fechaCreacion!).toBe(true);
          expect(f.fechaCierre! <= fechaCorte).toBe(true);
        }
      }
    }
  });

  it('en el segundo corte cierra parte de las oportunidades abiertas', () => {
    const [octubre, noviembre] = generarDemo();
    const abiertas = (c: typeof octubre) => c!.filas.filter(f => f.estado === 'Abierta').length;

    expect(abiertas(noviembre)).toBeLessThan(abiertas(octubre));
  });

  it('usa solo las empresas inventadas de la demo', () => {
    const empresas = new Set(generarDemo().flatMap(c => c.filas.map(f => f.empresa)));

    expect([...empresas].sort()).toEqual([
      'Andes Litio',
      'Cobre del Desierto',
      'Minera Altiplano',
      'Pacífico Sur Minerales',
      'Quebrada Alta',
    ]);
  });
});
