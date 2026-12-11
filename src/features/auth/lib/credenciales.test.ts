import { describe, expect, it } from 'vitest';
import { CLAVE_MIN, validarClave } from './credenciales';

describe("validarClave", () => {
  it("rechaza contraseñas más cortas que el mínimo", () => {
    expect(validarClave("abc123", "abc123")).toContain(String(CLAVE_MIN));
  });

  it("exige letras y números", () => {
    expect(validarClave("soloLetrasLargas", "soloLetrasLargas")).toMatch(
      /letras y números/,
    );
    expect(validarClave("1234567890", "1234567890")).toMatch(
      /letras y números/,
    );
  });

  it("exige que la confirmación coincida", () => {
    expect(validarClave("Faena2026segura", "Faena2026Segura")).toMatch(
      /no coinciden/,
    );
  });

  it("acepta una contraseña válida y confirmada", () => {
    expect(validarClave("Faena2026segura", "Faena2026segura")).toBeNull();
  });
});
