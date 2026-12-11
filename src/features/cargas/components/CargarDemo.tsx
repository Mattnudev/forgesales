import { useState } from 'react';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { guardarCarga, marcarVigente } from '@/features/cargas/lib/cargasService';
import { generarDemo } from '@/shared/lib/datosDemo';
import { mensajeError } from '@/shared/lib/errores';

/** Solo en la demo pública (VITE_DEMO=1): carga dos cortes de datos inventados. */
export function CargarDemo() {
  const { recargarCargas } = useDashboard();
  const [isCargando, setIsCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargar() {
    setIsCargando(true);
    setError(null);
    try {
      let ultima = '';
      for (const corte of generarDemo()) {
        const carga = await guardarCarga(corte.filas, {
          nombre: corte.nombre,
          archivo: 'datos-de-ejemplo.xlsx',
          fechaCorte: corte.fechaCorte,
          notas: 'Datos inventados para la demo',
        });
        ultima = carga.id;
      }
      await marcarVigente(ultima);
      await recargarCargas(ultima);
    } catch (err) {
      setError(mensajeError(err, 'No se pudieron cargar los datos de ejemplo'));
      setIsCargando(false);
    }
  }

  return (
    <div className="demo-acciones">
      <button type="button" className="primary" onClick={() => void cargar()} disabled={isCargando}>
        {isCargando ? 'Cargando…' : 'Cargar datos de ejemplo'}
      </button>
      <span>Empresas, faenas y vendedores inventados.</span>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
