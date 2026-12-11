import * as boveda from '@/shared/lib/boveda';
import { hoyISO } from '@/shared/lib/fechas';

export const EXTENSION_RESPALDO = '.forgesale';

/** Guarda una copia cifrada de los datos. En escritorio abre "Guardar como"; en el navegador la descarga. */
export async function exportarRespaldo(): Promise<boolean> {
  const texto = await boveda.exportar();
  const nombre = `ForgeSale respaldo ${hoyISO()}${EXTENSION_RESPALDO}`;
  if (window.forgesale) return window.forgesale.respaldo.exportar(texto, nombre);

  const url = URL.createObjectURL(new Blob([texto], { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

/** Pide elegir un archivo de respaldo y devuelve su contenido (null si se cancela). */
export function elegirRespaldo(): Promise<string | null> {
  if (window.forgesale) return window.forgesale.respaldo.importar();
  return new Promise(resolve => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: EXTENSION_RESPALDO });
    input.addEventListener('change', () => {
      const archivo = input.files?.[0];
      if (!archivo) resolve(null);
      else archivo.text().then(resolve, () => resolve(null));
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
