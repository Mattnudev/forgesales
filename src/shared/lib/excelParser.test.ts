import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import {
  aEstado,
  aISO,
  aNumero,
  detectarSeparador,
  EQUIVALENCIAS_BASE,
  elegirHoja,
  leerExcel,
  leerLibro,
  norm,
  resolverColumnas,
  validarArchivo,
} from './excelParser';

/** Libro sintético: una hoja de resumen primero, como el Excel real. */
function libro(filas: unknown[][], nombreHoja = 'Oportunidades') {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Resumen'], ['Total', 3]]), 'Resumen');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), nombreHoja);
  return wb;
}

const ENCABEZADOS = [
  'ID', 'Oportunidad', 'Cliente', 'Faena', 'Región', 'Vendedor', 'Tipo de venta', 'Etapa',
  'Estado', 'Monto USD', 'Fecha creación', 'Fecha cierre', 'Fecha cierre estimada', 'Días ciclo', 'Calidad del dato',
];

describe('norm', () => {
  it('quita tildes, mayúsculas y signos', () => {
    expect(norm('  Fecha Creación ')).toBe('fecha creacion');
    expect(norm('Closed - New Account')).toBe('closed new account');
    expect(norm(null)).toBe('');
  });
});

describe('aISO', () => {
  it('convierte el número de serie de Excel sin zona horaria', () => {
    expect(aISO(45930)).toBe('2025-09-30');
    expect(aISO(45658)).toBe('2025-01-01');
  });
  it('acepta texto ISO y DD-MM-AAAA', () => {
    expect(aISO('2025-1-5')).toBe('2025-01-05');
    expect(aISO('30-09-2025')).toBe('2025-09-30');
    expect(aISO('30/09/2025')).toBe('2025-09-30');
  });
  it('devuelve null para valores no reconocidos', () => {
    expect(aISO('ayer')).toBeNull();
    expect(aISO('')).toBeNull();
    expect(aISO(null)).toBeNull();
  });
});

describe('aNumero', () => {
  it('lee formatos chilenos y anglosajones', () => {
    expect(aNumero('1.500.000,50')).toBe(1500000.5);
    expect(aNumero('1.500.000')).toBe(1500000);
    expect(aNumero('1,500,000')).toBe(1500000);
    expect(aNumero('USD 300000')).toBe(300000);
    expect(aNumero(1234)).toBe(1234);
  });
  it('devuelve null si no hay número', () => {
    expect(aNumero('n/a')).toBeNull();
    expect(aNumero(null)).toBeNull();
  });
});

describe('aEstado', () => {
  it('usa las equivalencias normalizadas', () => {
    expect(aEstado('Closed - New Account', EQUIVALENCIAS_BASE)).toBe('Ganada');
    expect(aEstado('Closed - Missed', EQUIVALENCIAS_BASE)).toBe('Perdida');
    expect(aEstado('ABIERTA', EQUIVALENCIAS_BASE)).toBe('Abierta');
  });
  it('vacío es Abierta y lo desconocido es null', () => {
    expect(aEstado('', EQUIVALENCIAS_BASE)).toBe('Abierta');
    expect(aEstado('En pausa', EQUIVALENCIAS_BASE)).toBeNull();
  });
});

describe('elegirHoja', () => {
  it('prefiere la hoja Oportunidades aunque no sea la primera', () => {
    expect(elegirHoja(libro([ENCABEZADOS]))).toBe('Oportunidades');
  });
  it('si no existe, usa la primera hoja con columna de monto', () => {
    expect(elegirHoja(libro([['Vendedor', 'Monto']], 'Datos'))).toBe('Datos');
  });
});

describe('resolverColumnas', () => {
  it('con Faena: Cliente → empresa y Faena → cliente', () => {
    const c = resolverColumnas(ENCABEZADOS);
    expect(c.empresa).toBe('Cliente');
    expect(c.cliente).toBe('Faena');
    expect(c.monto).toBe('Monto USD');
    expect(c.fechaCierre).toBe('Fecha cierre');
    expect(c.fechaCierreEstimada).toBe('Fecha cierre estimada');
    expect(c.dias).toBe('Días ciclo');
  });
  it('sin Faena: Cliente → cliente', () => {
    const c = resolverColumnas(['Empresa', 'Cliente', 'Monto']);
    expect(c.empresa).toBe('Empresa');
    expect(c.cliente).toBe('Cliente');
  });
  it('el mapeo manual tiene prioridad', () => {
    const c = resolverColumnas(['Valor neto', 'Monto'], { monto: 'Valor neto' });
    expect(c.monto).toBe('Valor neto');
  });
});

describe('leerLibro', () => {
  const filas = [
    ENCABEZADOS,
    [1, 'Planta A', 'EmpresaX', 'FaenaY', 'Norte', 'Ana', 'Nuevo', '2 Calificar', 'Ganada', 100000, 45658, 45700, null, 42, 'OK'],
    [2, 'Planta B', 'EmpresaX', 'FaenaZ', 'Sur', 'Beto', 'Nuevo', '1 Prospecto', 'Closed - Missed', '1.500,50', 45658, 45750, null, 92, 'OK'],
    [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    [4, 'Planta C', 'EmpresaW', 'FaenaQ', 'Centro', 'Ana', 'Nuevo', '3 Propuesta', 'En pausa', null, 'no sé', null, 46000, 10, 'Revisar'],
  ];

  it('lee filas, convierte fechas y montos y reporta problemas', () => {
    const r = leerLibro(libro(filas));
    expect(r.hoja).toBe('Oportunidades');
    expect(r.faltantes).toEqual([]);
    expect(r.filas).toHaveLength(3);
    expect(r.filas[0]).toMatchObject({
      id: 1,
      empresa: 'EmpresaX',
      cliente: 'FaenaY',
      etapa: '2 Calificar',
      estado: 'Ganada',
      monto: 100000,
      fechaCreacion: '2025-01-01',
      fechaCierre: '2025-02-12',
    });
    expect(r.filas[1]).toMatchObject({ estado: 'Perdida', monto: 1500.5 });
    expect(r.filas[2]).toMatchObject({ estado: 'Abierta', monto: null, fechaCreacion: null, fechaCierreEstimada: '2025-12-09' });
    expect(r.estadosDesconocidos).toEqual([{ valor: 'En pausa', filas: 1 }]);
    expect(r.montoVacio).toBe(1);
    expect(r.fechaInvalida).toBe(1);
  });

  it('las equivalencias del usuario resuelven estados nuevos', () => {
    const r = leerLibro(libro(filas), { equivalencias: { 'en pausa': 'Perdida' } });
    expect(r.estadosDesconocidos).toEqual([]);
    expect(r.filas[2]!.estado).toBe('Perdida');
  });

  it('informa las columnas obligatorias que faltan', () => {
    const r = leerLibro(libro([['Oportunidad', 'Estado'], ['X', 'Ganada']]));
    expect(r.faltantes).toEqual(['monto', 'vendedor', 'fechaCreacion']);
  });

  it('descarta filas sin oportunidad, monto ni estado', () => {
    const r = leerLibro(libro([ENCABEZADOS, [null, null, null, null, 'Norte']]));
    expect(r.filas).toHaveLength(0);
    expect(r.descartadas).toEqual([{ fila: 2, motivo: expect.stringContaining('Sin oportunidad') }]);
  });
});

describe('CSV', () => {
  const csv = (texto: string) => new TextEncoder().encode(texto);
  // Mismo formato que la exportación antigua de ForgeSale: BOM, ";" y comillas.
  const EXPORTADO =
    '﻿ID;Oportunidad;Cliente;Faena;Región;Vendedor;Estado;Tipo;Monto USD;Creación;Cierre;Días;Calidad\n' +
    '"1";"Planta A, Norte-2027";"EmpresaX";"FaenaY";"Norte";"Ana";"Abierta";"Nuevo";"300000";"30-09-2025";"–";"427";"OK"\n' +
    '"2";"Planta B";"EmpresaX";"FaenaZ";"Sur";"Beto";"Ganada";"Nuevo";"1.500,50";"01-01-2026";"15-01-2026";"14";"OK"';

  it('detecta el separador fuera de comillas', () => {
    expect(detectarSeparador('a;b;"c,d,e"')).toBe(';');
    expect(detectarSeparador('a,b,c')).toBe(',');
    expect(detectarSeparador('a\tb\tc')).toBe('\t');
    expect(detectarSeparador('solo')).toBe(',');
  });

  it('lee el CSV exportado con ";" sin juntar las columnas', () => {
    const r = leerExcel(csv(EXPORTADO));
    expect(r.faltantes).toEqual([]);
    expect(r.estadosDesconocidos).toEqual([]);
    expect(r.fechaInvalida).toBe(0);
    expect(r.filas).toHaveLength(2);
    expect(r.filas[0]).toMatchObject({
      id: 1,
      oportunidad: 'Planta A, Norte-2027',
      empresa: 'EmpresaX',
      cliente: 'FaenaY',
      estado: 'Abierta',
      monto: 300000,
      fechaCreacion: '2025-09-30',
      fechaCierre: null,
      dias: 427,
    });
    expect(r.filas[1]).toMatchObject({ estado: 'Ganada', monto: 1500.5, fechaCierre: '2026-01-15' });
  });

  it('también lee CSV con comas', () => {
    const r = leerExcel(csv('Vendedor,Estado,Monto,Fecha creacion\nAna,Ganada,100,2025-01-01'));
    expect(r.filas[0]).toMatchObject({ vendedor: 'Ana', estado: 'Ganada', monto: 100, fechaCreacion: '2025-01-01' });
  });
});

describe('validarArchivo', () => {
  const archivo = (nombre: string, bytes = 10) => new File([new Uint8Array(bytes)], nombre);

  it('acepta .xlsx, .xls y .csv', () => {
    expect(validarArchivo(archivo('a.xlsx'))).toBeNull();
    expect(validarArchivo(archivo('a.XLS'))).toBeNull();
    expect(validarArchivo(archivo('a.csv'))).toBeNull();
  });
  it('rechaza otros tipos y archivos vacíos', () => {
    expect(validarArchivo(archivo('a.pdf'))).toMatch(/xlsx/);
    expect(validarArchivo(archivo('a.xlsx', 0))).toMatch(/vacío/);
  });
  it('rechaza archivos de más de 10 MB', () => {
    const grande = archivo('a.xlsx');
    Object.defineProperty(grande, 'size', { value: 11 * 1024 * 1024 });
    expect(validarArchivo(grande)).toMatch(/10 MB/);
  });
});
