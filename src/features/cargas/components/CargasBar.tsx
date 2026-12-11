import { useState } from 'react';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { borrarCarga, marcarVigente, renombrarCarga } from '@/features/cargas/lib/cargasService';
import { dmy } from '@/shared/lib/fechas';
import { mensajeError } from '@/shared/lib/errores';
import { SubirExcel } from './SubirExcel';

export function CargasBar() {
  const { state, cargaActual, seleccionarCarga, recargarCargas, mostrarFilas } = useDashboard();
  const [subiendo, setSubiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Comprobación de la última carga: se muestra después de cargar, sin bloquear el dashboard */
  const [aviso, setAviso] = useState<{ texto: string; error?: string } | null>(null);

  async function accion(fn: () => Promise<void>) {
    setOcupado(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(mensajeError(err, 'La operación falló'));
    } finally {
      setOcupado(false);
    }
  }

  const renombrar = () =>
    cargaActual &&
    accion(async () => {
      const nombre = window.prompt('Nuevo nombre de la carga', cargaActual.nombre)?.trim();
      if (!nombre || nombre === cargaActual.nombre) return;
      await renombrarCarga(cargaActual.id, nombre);
      await recargarCargas(cargaActual.id);
    });

  const vigente = () =>
    cargaActual &&
    accion(async () => {
      await marcarVigente(cargaActual.id);
      await recargarCargas(cargaActual.id);
    });

  const borrar = () =>
    cargaActual &&
    accion(async () => {
      const ok = window.confirm(
        `¿Borrar «${cargaActual.nombre}» y sus ${cargaActual.n_filas ?? 0} oportunidades (con sus ediciones)?\n\n` +
          'No se puede deshacer. Si la necesitas, expórtala antes a Excel.',
      );
      if (!ok) return;
      await borrarCarga(cargaActual.id);
      await recargarCargas();
    });

  return (
    <>
      <section className="cargas-bar" aria-label="Historial de cargas">
        <label>
          Carga
          <select
            value={state.cargaId ?? ''}
            disabled={ocupado || !state.cargas.length}
            onChange={e => void seleccionarCarga(e.target.value || null)}
          >
            {!state.cargas.length && <option value="">Sin cargas todavía</option>}
            {state.cargas.map(c => (
              <option key={c.id} value={c.id}>
                {dmy(c.fecha_corte)} · {c.nombre} ({c.n_filas ?? 0}){c.vigente ? ' ★ vigente' : ''}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="primary" onClick={() => setSubiendo(s => !s)}>
          + Nueva carga
        </button>
        {cargaActual && (
          <>
            <button type="button" className="clear" disabled={ocupado} onClick={renombrar}>
              Renombrar
            </button>
            <button type="button" className="clear" disabled={ocupado || cargaActual.vigente} onClick={vigente}>
              {cargaActual.vigente ? '★ Vigente' : 'Marcar vigente'}
            </button>
            <button type="button" className="clear peligro" disabled={ocupado} onClick={borrar}>
              Borrar
            </button>
          </>
        )}
        {error && (
          <span className="error-banner" role="alert">
            {error}
          </span>
        )}
      </section>
      {aviso && (
        <div className={aviso.error ? 'aviso-carga warn' : 'aviso-carga'} role="status">
          <span>
            {aviso.texto}
            {aviso.error && (
              <>
                <br />
                Solo se muestra en esta sesión: no se guardó en la base de datos ({aviso.error}).
              </>
            )}
          </span>
          <button type="button" className="clear" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
            ✕
          </button>
        </div>
      )}
      {subiendo && (
        <SubirExcel
          onCancelar={() => setSubiendo(false)}
          onGuardada={(id, resumen) => {
            setSubiendo(false);
            setAviso({ texto: resumen });
            void recargarCargas(id);
          }}
          onSinGuardar={(filas, resumen, err) => {
            setSubiendo(false);
            setAviso({ texto: resumen, error: err });
            mostrarFilas(filas);
          }}
        />
      )}
    </>
  );
}
