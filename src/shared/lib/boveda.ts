/**
 * Bóveda local: los datos de ForgeSale viven cifrados en el computador del usuario.
 * Mientras está abierta, los datos están en memoria; cada cambio se cifra y se escribe completo en disco.
 */
import type { Carga, Edicion, OportunidadDB } from '@/shared/types/datos';
import { abrirSobre, cerrarSobre, derivarClave, ITERACIONES, nuevaSal } from './cifrado';

export interface DatosBoveda {
  version: 1;
  cargas: Carga[];
  oportunidades: OportunidadDB[];
  ediciones: Edicion[];
}

/** Dónde se guarda el sobre cifrado: un archivo en la app de escritorio, localStorage en el navegador. */
export interface Disco {
  leer(): Promise<string | null>;
  escribir(texto: string): Promise<void>;
}

interface Abierta {
  datos: DatosBoveda;
  clave: CryptoKey;
  sal: Uint8Array<ArrayBuffer>;
  iteraciones: number;
}

const VACIA: DatosBoveda = { version: 1, cargas: [], oportunidades: [], ediciones: [] };
const CLAVE_LOCAL = 'forgesale.boveda';

function discoPorDefecto(): Disco {
  if (typeof window !== 'undefined' && window.forgesale) return window.forgesale.boveda;
  return {
    leer: async () => localStorage.getItem(CLAVE_LOCAL),
    escribir: async texto => localStorage.setItem(CLAVE_LOCAL, texto),
  };
}

let disco: Disco | null = null;
let abierta: Abierta | null = null;
/** Las escrituras se encadenan para que nunca quede en disco una versión más vieja que la última. */
let cola: Promise<void> = Promise.resolve();

function elDisco(): Disco {
  disco ??= discoPorDefecto();
  return disco;
}

/** Solo para tests: reemplaza el disco. */
export function usarDisco(d: Disco) {
  disco = d;
}

export async function existe(): Promise<boolean> {
  return (await elDisco().leer()) !== null;
}

export function estaAbierta(): boolean {
  return abierta !== null;
}

export function leer(): DatosBoveda {
  if (!abierta) throw new Error('La bóveda está bloqueada.');
  return abierta.datos;
}

async function escribir(estado: Abierta): Promise<string> {
  const texto = await cerrarSobre(estado.datos, estado.clave, estado.sal, estado.iteraciones);
  const paso = cola.then(() => elDisco().escribir(texto));
  cola = paso.catch(() => undefined);
  await paso;
  return texto;
}

export async function crear(contrasena: string, iteraciones = ITERACIONES): Promise<void> {
  if (await existe()) throw new Error('Ya existe una bóveda en este equipo.');
  const sal = nuevaSal();
  const estado: Abierta = { datos: VACIA, clave: await derivarClave(contrasena, sal, iteraciones), sal, iteraciones };
  await escribir(estado);
  abierta = estado;
}

export async function abrir(contrasena: string): Promise<void> {
  const texto = await elDisco().leer();
  if (texto === null) throw new Error('No hay datos guardados en este equipo.');
  abierta = await abrirSobre<DatosBoveda>(texto, contrasena);
}

export function bloquear() {
  abierta = null;
}

/** Reemplaza los datos: primero se escriben en disco y solo entonces quedan como actuales. */
export async function guardar(datos: DatosBoveda): Promise<void> {
  if (!abierta) throw new Error('La bóveda está bloqueada.');
  const nuevo = { ...abierta, datos };
  await escribir(nuevo);
  abierta = nuevo;
}

/** Sobre cifrado con los datos actuales: sirve como respaldo (se abre con la misma contraseña). */
export async function exportar(): Promise<string> {
  if (!abierta) throw new Error('La bóveda está bloqueada.');
  return cerrarSobre(abierta.datos, abierta.clave, abierta.sal, abierta.iteraciones);
}

/** Reemplaza los datos del equipo por los de un respaldo, si la contraseña del respaldo es correcta. */
export async function restaurar(texto: string, contrasena: string): Promise<void> {
  const estado = await abrirSobre<DatosBoveda>(texto, contrasena);
  const paso = cola.then(() => elDisco().escribir(texto));
  cola = paso.catch(() => undefined);
  await paso;
  abierta = estado;
}
