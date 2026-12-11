// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { abrirSobre, cerrarSobre, derivarClave, ContrasenaIncorrecta, nuevaSal } from './cifrado';

// Pocas iteraciones para que los tests sean rápidos; la app usa ITERACIONES (600.000).
const RAPIDO = 1000;

describe('cifrado de la bóveda', () => {
  it('descifra con la contraseña correcta los mismos datos que se cifraron', async () => {
    const sal = nuevaSal();
    const clave = await derivarClave('Faena2026segura', sal, RAPIDO);
    const datos = { cargas: [{ id: 'a', nombre: 'Noviembre' }], monto: 1234.5 };

    const sobre = await cerrarSobre(datos, clave, sal, RAPIDO);
    const abierto = await abrirSobre(sobre, 'Faena2026segura');

    expect(abierto.datos).toEqual(datos);
  });

  it('no deja el contenido legible dentro del archivo', async () => {
    const sal = nuevaSal();
    const clave = await derivarClave('Faena2026segura', sal, RAPIDO);

    const sobre = await cerrarSobre({ cliente: 'Minera Confidencial' }, clave, sal, RAPIDO);

    expect(sobre).not.toContain('Minera Confidencial');
    expect(JSON.parse(sobre)).toMatchObject({ formato: 'forgesale-boveda', version: 1 });
  });

  it('rechaza una contraseña incorrecta', async () => {
    const sal = nuevaSal();
    const clave = await derivarClave('Faena2026segura', sal, RAPIDO);
    const sobre = await cerrarSobre({ x: 1 }, clave, sal, RAPIDO);

    await expect(abrirSobre(sobre, 'otraClave2026')).rejects.toBeInstanceOf(ContrasenaIncorrecta);
  });

  it('usa un IV distinto en cada guardado', async () => {
    const sal = nuevaSal();
    const clave = await derivarClave('Faena2026segura', sal, RAPIDO);

    const a = JSON.parse(await cerrarSobre({ x: 1 }, clave, sal, RAPIDO));
    const b = JSON.parse(await cerrarSobre({ x: 1 }, clave, sal, RAPIDO));

    expect(a.iv).not.toBe(b.iv);
  });

  it('rechaza un archivo alterado', async () => {
    const sal = nuevaSal();
    const clave = await derivarClave('Faena2026segura', sal, RAPIDO);
    const sobre = JSON.parse(await cerrarSobre({ x: 1 }, clave, sal, RAPIDO));
    const bytes = atob(sobre.datos);
    sobre.datos = btoa(String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1));

    await expect(abrirSobre(JSON.stringify(sobre), 'Faena2026segura')).rejects.toBeInstanceOf(ContrasenaIncorrecta);
  });

  it('rechaza un archivo que no es una bóveda de ForgeSale', async () => {
    await expect(abrirSobre('{"hola":1}', 'Faena2026segura')).rejects.toThrow(/no es un archivo de ForgeSale/);
    await expect(abrirSobre('no es json', 'Faena2026segura')).rejects.toThrow(/no es un archivo de ForgeSale/);
  });
});
