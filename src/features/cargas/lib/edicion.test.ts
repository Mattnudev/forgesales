import { describe, it, expect } from 'vitest';
import type { Oportunidad } from '@/shared/types/oportunidad';
import { aplicarEdicion, campoDeColumna, validarValor, valorDesdeTexto } from './edicion';

const base: Oportunidad = {
  id: 1,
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
  dias: 30,
  calidad: null,
};

describe('validarValor', () => {
  it('valida números, fechas y estados', () => {
    expect(validarValor('monto', '1.500.000')).toEqual({ ok: true, valor: 1500000 });
    expect(validarValor('monto', '-5').ok).toBe(false);
    expect(validarValor('monto', 'abc').ok).toBe(false);
    expect(validarValor('fechaCierre', '31-03-2025')).toEqual({ ok: true, valor: '2025-03-31' });
    expect(validarValor('fechaCierre', '31/13/x').ok).toBe(false);
    expect(validarValor('estado', 'Ganada')).toEqual({ ok: true, valor: 'Ganada' });
    expect(validarValor('estado', 'ganadísima').ok).toBe(false);
  });
  it('vacío significa borrar el valor', () => {
    expect(validarValor('fechaCierre', '  ')).toEqual({ ok: true, valor: null });
  });
});

describe('aplicarEdicion', () => {
  it('marca la fila como editada y devuelve solo lo que cambió', () => {
    const r = aplicarEdicion(base, 'monto', 200);
    expect(r.fila).toMatchObject({ monto: 200, editada: true });
    expect(r.cambios).toEqual({ monto: 200 });
    expect(base.monto).toBe(100);
  });
  it('no registra cambios si el valor es el mismo', () => {
    expect(aplicarEdicion(base, 'vendedor', 'Ana').cambios).toEqual({});
  });
  it('al cerrar una oportunidad recalcula los días de ciclo', () => {
    const cerrada = aplicarEdicion({ ...base, fechaCierre: '2025-03-01' }, 'estado', 'Ganada');
    expect(cerrada.cambios).toEqual({ estado: 'Ganada', dias: 59 });
    const otraFecha = aplicarEdicion({ ...base, estado: 'Perdida' }, 'fechaCierre', '2025-01-11');
    expect(otraFecha.cambios).toEqual({ fechaCierre: '2025-01-11', dias: 10 });
  });
  it('no toca los días de las abiertas', () => {
    expect(aplicarEdicion(base, 'fechaCierre', '2025-03-01').cambios).toEqual({ fechaCierre: '2025-03-01' });
  });
});

describe('deshacer', () => {
  it('traduce columna y valor guardados de vuelta al campo', () => {
    expect(campoDeColumna('fecha_cierre')).toBe('fechaCierre');
    expect(campoDeColumna('otra')).toBeNull();
    expect(valorDesdeTexto('monto', '150')).toBe(150);
    expect(valorDesdeTexto('monto', '')).toBeNull();
    expect(valorDesdeTexto('estado', '')).toBe('Abierta');
    expect(valorDesdeTexto('fechaCierre', '2025-01-01')).toBe('2025-01-01');
  });
});
