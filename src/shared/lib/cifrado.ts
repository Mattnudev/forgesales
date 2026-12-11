/**
 * Cifrado de la bóveda local con WebCrypto: la contraseña deriva una clave AES-256-GCM (PBKDF2-SHA256).
 * El archivo guardado es un "sobre" JSON con la sal, el IV y los datos cifrados; nunca la contraseña.
 */

export const ITERACIONES = 600_000;
const FORMATO = 'forgesale-boveda';
const VERSION = 1;

export class ContrasenaIncorrecta extends Error {
  constructor() {
    super('Contraseña incorrecta.');
    this.name = 'ContrasenaIncorrecta';
  }
}

interface Sobre {
  formato: typeof FORMATO;
  version: number;
  kdf: { nombre: 'PBKDF2-SHA256'; iteraciones: number; sal: string };
  iv: string;
  datos: string;
}

function aBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const s = atob(texto);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

export function nuevaSal(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(16));
}

export async function derivarClave(
  contrasena: string,
  sal: Uint8Array<ArrayBuffer>,
  iteraciones = ITERACIONES,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(contrasena), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Cifra los datos con un IV nuevo y devuelve el sobre listo para escribir en disco. */
export async function cerrarSobre(
  datos: unknown,
  clave: CryptoKey,
  sal: Uint8Array<ArrayBuffer>,
  iteraciones = ITERACIONES,
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plano = new TextEncoder().encode(JSON.stringify(datos));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, plano));
  const sobre: Sobre = {
    formato: FORMATO,
    version: VERSION,
    kdf: { nombre: 'PBKDF2-SHA256', iteraciones, sal: aBase64(sal) },
    iv: aBase64(iv),
    datos: aBase64(cifrado),
  };
  return JSON.stringify(sobre);
}

function leerSobre(texto: string): Sobre {
  let s: Partial<Sobre> | null = null;
  try {
    s = JSON.parse(texto) as Partial<Sobre>;
  } catch {
    // se informa abajo
  }
  const valido =
    s?.formato === FORMATO &&
    typeof s.iv === 'string' &&
    typeof s.datos === 'string' &&
    typeof s.kdf?.sal === 'string' &&
    Number.isInteger(s.kdf.iteraciones) &&
    s.kdf.iteraciones > 0;
  if (!valido) throw new Error('El archivo no es un archivo de ForgeSale o está dañado.');
  if ((s as Sobre).version > VERSION) throw new Error('El archivo es de una versión más nueva de ForgeSale.');
  return s as Sobre;
}

/** Descifra el sobre. Devuelve los datos y la clave/sal para volver a guardar sin pedir la contraseña. */
export async function abrirSobre<T = unknown>(
  texto: string,
  contrasena: string,
): Promise<{ datos: T; clave: CryptoKey; sal: Uint8Array<ArrayBuffer>; iteraciones: number }> {
  const sobre = leerSobre(texto);
  const sal = deBase64(sobre.kdf.sal);
  const clave = await derivarClave(contrasena, sal, sobre.kdf.iteraciones);
  let plano: ArrayBuffer;
  try {
    plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(sobre.iv) }, clave, deBase64(sobre.datos));
  } catch {
    // AES-GCM falla igual con contraseña errónea o con datos alterados: no se distingue a propósito.
    throw new ContrasenaIncorrecta();
  }
  return { datos: JSON.parse(new TextDecoder().decode(plano)) as T, clave, sal, iteraciones: sobre.kdf.iteraciones };
}
