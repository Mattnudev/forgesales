import { useState, type ChangeEvent, type DragEvent } from 'react';
import type { WorkBook } from 'xlsx';
import { abrirLibro, CAMPOS, leerLibro, validarArchivo, type ResultadoLectura } from '@/shared/lib/excelParser';
import { atipicos, conteoEstados } from '@/shared/lib/calidad';
import { hoyISO } from '@/shared/lib/fechas';
import { mensajeError } from '@/shared/lib/errores';
import type { ColumnMapping, Oportunidad } from '@/shared/types/oportunidad';
import { guardarCarga } from '@/features/cargas/lib/cargasService';

const CLAVE_MAPEO = 'forgesale.mapeo';

function leerMapeo(): ColumnMapping {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_MAPEO) ?? '{}') as ColumnMapping;
  } catch {
    return {};
  }
}

function guardarMapeo(m: ColumnMapping) {
  try {
    localStorage.setItem(CLAVE_MAPEO, JSON.stringify(m));
  } catch {
    // Sin almacenamiento (modo privado): el mapeo no se recuerda, la carga sigue igual.
  }
}

/** Una línea legible con lo que se leyó del archivo. */
export function resumirLectura(nombre: string, r: ResultadoLectura): string {
  const c = conteoEstados(r.filas);
  const partes = [
    `«${nombre}»: ${r.filas.length} oportunidades (${c.Ganada} ganadas, ${c.Perdida} perdidas, ${c.Abierta} abiertas)`,
  ];
  const desconocidas = r.estadosDesconocidos.reduce((s, e) => s + e.filas, 0);
  if (desconocidas) partes.push(`${desconocidas} con estado no reconocido se tomaron como abiertas`);
  const raros = atipicos(r.filas).lista.length;
  if (raros) partes.push(`${raros} montos atípicos para revisar en Detalle`);
  return partes.join(' · ');
}

interface Props {
  /** Guardada en la bóveda local */
  onGuardada: (cargaId: string, resumen: string) => void;
  /** No se pudo guardar: se muestran los datos igual, sin persistir */
  onSinGuardar: (filas: Oportunidad[], resumen: string, error: string) => void;
  onCancelar?: () => void;
}

export function SubirExcel({ onGuardada, onSinGuardar, onCancelar }: Props) {
  const [arrastrando, setArrastrando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Solo si faltan columnas obligatorias */
  const [pendiente, setPendiente] = useState<{ archivo: File; libro: WorkBook; lectura: ResultadoLectura } | null>(
    null,
  );
  const [mapping, setMapping] = useState<ColumnMapping>(leerMapeo);

  async function guardar(archivo: File, lectura: ResultadoLectura) {
    const nombre = archivo.name.replace(/\.(xlsx|xls|csv)$/i, '');
    const resumen = resumirLectura(archivo.name, lectura);
    try {
      const carga = await guardarCarga(lectura.filas, { nombre, archivo: archivo.name, fechaCorte: hoyISO() });
      onGuardada(carga.id, resumen);
    } catch (err) {
      onSinGuardar(lectura.filas, resumen, mensajeError(err, 'No se guardó en la base de datos'));
    }
  }

  async function abrir(archivo: File) {
    setError(null);
    setPendiente(null);
    const invalido = validarArchivo(archivo);
    if (invalido) {
      setError(invalido);
      return;
    }
    setOcupado(true);
    try {
      const libro = abrirLibro(await archivo.arrayBuffer());
      const lectura = leerLibro(libro, { mapping });
      if (lectura.faltantes.length) {
        setPendiente({ archivo, libro, lectura });
        return;
      }
      if (!lectura.filas.length) {
        setError('El archivo no tiene filas de oportunidades.');
        return;
      }
      await guardar(archivo, lectura);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo leer el archivo'));
    } finally {
      setOcupado(false);
    }
  }

  function elegirColumna(campo: keyof ColumnMapping, col: string) {
    if (!pendiente) return;
    const nuevo: ColumnMapping = { ...mapping };
    if (col) nuevo[campo] = col;
    else delete nuevo[campo];
    setMapping(nuevo);
    guardarMapeo(nuevo);
    setPendiente({ ...pendiente, lectura: leerLibro(pendiente.libro, { mapping: nuevo }) });
  }

  async function continuar() {
    if (!pendiente) return;
    setOcupado(true);
    await guardar(pendiente.archivo, pendiente.lectura);
    setOcupado(false);
    setPendiente(null);
  }

  const onArchivo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void abrir(f);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setArrastrando(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void abrir(f);
  };

  const obligatorios = CAMPOS.filter(c => c.obligatorio);

  return (
    <section className="card subir">
      {onCancelar && (
        <div className="subir-cab">
          <h3>Subir archivo</h3>
          <button type="button" className="clear" onClick={onCancelar}>
            Cerrar
          </button>
        </div>
      )}
      <label
        className={`upload-area${arrastrando ? ' dragging' : ''}`}
        onDragOver={e => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={onDrop}
      >
        <input type="file" accept=".xlsx,.xls,.csv" onChange={onArchivo} hidden disabled={ocupado} />
        <div className="upload-text">{ocupado ? 'Cargando…' : 'Arrastra tu archivo aquí o haz clic para elegirlo'}</div>
        <div className="upload-hint">Excel (.xlsx, .xls) o CSV · máximo 10 MB</div>
      </label>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      {pendiente && (
        <div className="mapeo-pendiente">
          <p className="warn">
            No encontré algunas columnas en «{pendiente.archivo.name}». Indica cuál es cuál y pulsa Continuar (se recuerda
            para la próxima vez).
          </p>
          <div className="mapeo">
            {obligatorios.map(({ campo, etiqueta }) => (
              <label key={campo}>
                {etiqueta}
                <select
                  value={pendiente.lectura.columnas[campo] ?? ''}
                  onChange={e => elegirColumna(campo, e.target.value)}
                >
                  <option value="">— elegir columna —</option>
                  {pendiente.lectura.headers.map(h => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            type="button"
            className="primary"
            disabled={ocupado || pendiente.lectura.faltantes.length > 0 || !pendiente.lectura.filas.length}
            onClick={() => void continuar()}
          >
            Continuar
          </button>
        </div>
      )}
    </section>
  );
}
