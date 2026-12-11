// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import * as boveda from './boveda';
import { ContrasenaIncorrecta } from './cifrado';

const RAPIDO = 1000;

function discoEnMemoria() {
  let contenido: string | null = null;
  return {
    leer: async () => contenido,
    escribir: async (t: string) => {
      contenido = t;
    },
    get contenido() {
      return contenido;
    },
  };
}

let disco: ReturnType<typeof discoEnMemoria>;

beforeEach(() => {
  disco = discoEnMemoria();
  boveda.usarDisco(disco);
  boveda.bloquear();
});

describe('bóveda local', () => {
  it('no existe hasta que se crea con una contraseña', async () => {
    expect(await boveda.existe()).toBe(false);

    await boveda.crear('Faena2026segura', RAPIDO);

    expect(await boveda.existe()).toBe(true);
    expect(boveda.estaAbierta()).toBe(true);
    expect(boveda.leer().cargas).toEqual([]);
  });

  it('guarda los cambios cifrados y los recupera al volver a abrir', async () => {
    await boveda.crear('Faena2026segura', RAPIDO);
    const actual = boveda.leer();

    await boveda.guardar({ ...actual, cargas: [{ ...cargaDePrueba(), nombre: 'Reporte Minera Norte' }] });
    boveda.bloquear();

    expect(disco.contenido).not.toContain('Minera Norte');
    expect(() => boveda.leer()).toThrow(/bloqueada/);
    await boveda.abrir('Faena2026segura');
    expect(boveda.leer().cargas[0]?.nombre).toBe('Reporte Minera Norte');
  });

  it('no abre con una contraseña incorrecta', async () => {
    await boveda.crear('Faena2026segura', RAPIDO);
    boveda.bloquear();

    await expect(boveda.abrir('otraClave2026')).rejects.toBeInstanceOf(ContrasenaIncorrecta);
    expect(boveda.estaAbierta()).toBe(false);
  });

  it('no permite crear una segunda bóveda encima de la existente', async () => {
    await boveda.crear('Faena2026segura', RAPIDO);

    await expect(boveda.crear('otraClave2026', RAPIDO)).rejects.toThrow(/ya existe/i);
  });

  it('restaura un respaldo solo si su contraseña es correcta', async () => {
    await boveda.crear('Faena2026segura', RAPIDO);
    await boveda.guardar({ ...boveda.leer(), cargas: [cargaDePrueba()] });
    const respaldo = await boveda.exportar();

    disco = discoEnMemoria();
    boveda.usarDisco(disco);
    boveda.bloquear();

    await expect(boveda.restaurar(respaldo, 'malaClave2026')).rejects.toBeInstanceOf(ContrasenaIncorrecta);
    expect(disco.contenido).toBeNull();

    await boveda.restaurar(respaldo, 'Faena2026segura');
    expect(boveda.leer().cargas).toHaveLength(1);
    expect(disco.contenido).toBe(respaldo);
  });
});

function cargaDePrueba() {
  return {
    id: 'c1',
    user_id: 'local',
    nombre: 'Noviembre',
    archivo: 'nov.xlsx',
    fecha_corte: '2026-11-30',
    n_filas: 0,
    notas: null,
    vigente: false,
    creada_en: '2026-12-01T10:00:00.000Z',
  };
}
