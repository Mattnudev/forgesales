/** Error como objeto plano (sin ser instancia de Error), con mensaje y código opcionales. */
interface ErrorPlano {
  message?: unknown;
  code?: unknown;
}

const POR_CODIGO: Record<string, string> = {
  ENOSPC: 'No queda espacio en el disco para guardar los datos.',
  EACCES: 'Windows no permitió escribir en la carpeta de datos de ForgeSale.',
  EPERM: 'Windows no permitió escribir en la carpeta de datos de ForgeSale.',
};

/** Texto legible para cualquier error (Error, objeto con mensaje o valor desconocido). */
export function mensajeError(err: unknown, contexto = 'Ocurrió un error'): string {
  if (err && typeof err === 'object') {
    const e = err as ErrorPlano;
    const codigo = typeof e.code === 'string' ? e.code : '';
    if (codigo && POR_CODIGO[codigo]) return `${contexto}: ${POR_CODIGO[codigo]}`;
    if (typeof e.message === 'string' && e.message) {
      return `${contexto}: ${e.message}${codigo ? ` (código ${codigo})` : ''}`;
    }
  }
  if (typeof err === 'string' && err) return `${contexto}: ${err}`;
  return `${contexto}.`;
}
