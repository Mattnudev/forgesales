// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import * as boveda from '@/shared/lib/boveda';
import type { Oportunidad } from '@/shared/types/oportunidad';
import {
  borrarCarga,
  deshacer,
  editarCampo,
  filasDeCarga,
  filasLivianas,
  guardarCarga,
  historialDe,
  listarCargas,
  marcarRevisada,
  marcarVigente,
  renombrarCarga,
} from './cargasService';

function fila(id: number, monto: number, estado: Oportunidad['estado'] = 'Abierta'): Oportunidad {
  return {
    id,
    oportunidad: `Oportunidad ${id}`,
    empresa: 'Empresa A',
    cliente: 'Faena Norte',
    region: 'Antofagasta',
    vendedor: 'Vendedor 1',
    tipo: 'Repuestos',
    etapa: '',
    estado,
    monto,
    fechaCreacion: '2026-10-01',
    fechaCierre: null,
    fechaCierreEstimada: null,
    dias: null,
    calidad: null,
  };
}

beforeEach(async () => {
  let contenido: string | null = null;
  boveda.usarDisco({
    leer: async () => contenido,
    escribir: async t => {
      contenido = t;
    },
  });
  boveda.bloquear();
  await boveda.crear('Faena2026segura', 1000);
});

describe('cargas en la bóveda local', () => {
  it('guarda una carga con sus filas y la lista primero por fecha de corte', async () => {
    await guardarCarga([fila(1, 100)], { nombre: 'Octubre', archivo: 'oct.xlsx', fechaCorte: '2026-10-31' });
    const nov = await guardarCarga([fila(2, 200), fila(1, 50)], {
      nombre: 'Noviembre',
      archivo: 'nov.xlsx',
      fechaCorte: '2026-11-30',
    });

    const cargas = await listarCargas();
    const filas = await filasDeCarga(nov.id);

    expect(cargas.map(c => c.nombre)).toEqual(['Noviembre', 'Octubre']);
    expect(nov.n_filas).toBe(2);
    expect(filas.map(f => f.id)).toEqual([1, 2]);
    expect(filas.every(f => typeof f.uid === 'string')).toBe(true);
    expect(await filasLivianas()).toHaveLength(3);
  });

  it('deja una sola carga vigente', async () => {
    const a = await guardarCarga([fila(1, 1)], { nombre: 'A', archivo: 'a.xlsx', fechaCorte: '2026-10-31' });
    const b = await guardarCarga([fila(1, 1)], { nombre: 'B', archivo: 'b.xlsx', fechaCorte: '2026-11-30' });

    await marcarVigente(a.id);
    await marcarVigente(b.id);

    expect((await listarCargas()).filter(c => c.vigente).map(c => c.id)).toEqual([b.id]);
  });

  it('renombra y borra una carga junto con sus filas y ediciones', async () => {
    const c = await guardarCarga([fila(1, 100)], { nombre: 'Vieja', archivo: 'v.xlsx', fechaCorte: '2026-10-31' });
    const [f] = await filasDeCarga(c.id);
    await editarCampo(f!, 'monto', 150);

    await renombrarCarga(c.id, 'Nueva');
    expect((await listarCargas())[0]?.nombre).toBe('Nueva');

    await borrarCarga(c.id);
    expect(await listarCargas()).toEqual([]);
    expect(await filasLivianas()).toEqual([]);
    expect(boveda.leer().ediciones).toEqual([]);
  });

  it('registra cada edición y permite deshacerla', async () => {
    const c = await guardarCarga([fila(1, 100)], { nombre: 'N', archivo: 'n.xlsx', fechaCorte: '2026-11-30' });
    const [original] = await filasDeCarga(c.id);

    const editada = await editarCampo(original!, 'monto', 250);
    const [edicion] = await historialDe(original!.uid!);
    const restaurada = await deshacer(editada, edicion!);

    expect(editada).toMatchObject({ monto: 250, editada: true });
    expect(edicion).toMatchObject({ campo: 'monto', valor_anterior: '100', valor_nuevo: '250' });
    expect(restaurada.monto).toBe(100);
    expect((await filasDeCarga(c.id))[0]?.monto).toBe(100);
    expect(await historialDe(original!.uid!)).toHaveLength(2);
  });

  it('marca una fila como revisada', async () => {
    const c = await guardarCarga([fila(1, 100)], { nombre: 'N', archivo: 'n.xlsx', fechaCorte: '2026-11-30' });
    const [f] = await filasDeCarga(c.id);

    await marcarRevisada(f!, true);

    expect((await filasDeCarga(c.id))[0]?.revisada).toBe(true);
  });
});
