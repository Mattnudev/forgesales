/** Política de contraseña de la bóveda local. */

export const CLAVE_MIN = 10;

export function validarClave(clave: string, confirmacion: string): string | null {
  if (clave.length < CLAVE_MIN) return `La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`;
  if (!/[a-zA-Z]/.test(clave) || !/\d/.test(clave)) return 'La contraseña debe combinar letras y números.';
  if (clave !== confirmacion) return 'Las contraseñas no coinciden.';
  return null;
}
