import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { formatNum, estadoBadgeClass } from '@/shared/lib/utils';
import { dmy } from '@/shared/lib/fechas';
import { atipicos, esAtipico } from '@/shared/lib/calidad';
import { mensajeError } from '@/shared/lib/errores';
import { ESTADOS, type Oportunidad } from '@/shared/types/oportunidad';
import {
  CAMPOS_EDITABLES,
  campoDeColumna,
  validarValor,
  valorComoTexto,
  type CampoEditable,
} from '@/features/cargas/lib/edicion';
import {
  deshacer,
  editarCampo,
  historialDe,
  marcarRevisada,
  type Edicion,
} from '@/features/cargas/lib/cargasService';

interface Columna {
  key: keyof Oportunidad;
  label: string;
  num?: boolean;
  wrap?: boolean;
  editable?: CampoEditable;
  ver?: (f: Oportunidad) => ReactNode;
}

const COLUMNAS: Columna[] = [
  { key: 'id', label: 'ID', num: true },
  { key: 'oportunidad', label: 'Oportunidad', wrap: true },
  { key: 'empresa', label: 'Empresa', editable: 'empresa' },
  { key: 'cliente', label: 'Faena', editable: 'cliente' },
  { key: 'region', label: 'Región', editable: 'region' },
  { key: 'vendedor', label: 'Vendedor', editable: 'vendedor' },
  {
    key: 'estado',
    label: 'Estado',
    editable: 'estado',
    ver: f => <span className={`badge ${estadoBadgeClass(f.estado)}`}>{f.estado}</span>,
  },
  { key: 'etapa', label: 'Etapa' },
  { key: 'monto', label: 'Monto (USD)', num: true, editable: 'monto', ver: f => formatNum(f.monto, 0) },
  { key: 'fechaCreacion', label: 'Creación', editable: 'fechaCreacion', ver: f => dmy(f.fechaCreacion) },
  { key: 'fechaCierre', label: 'Cierre', editable: 'fechaCierre', ver: f => dmy(f.fechaCierre) },
  {
    key: 'fechaCierreEstimada',
    label: 'Cierre estimado',
    editable: 'fechaCierreEstimada',
    ver: f => dmy(f.fechaCierreEstimada),
  },
  { key: 'dias', label: 'Días', num: true, editable: 'dias' },
  { key: 'calidad', label: 'Calidad del dato' },
];

type Filtro = 'todas' | 'pendientes' | 'editadas';

interface Celda {
  uid: string;
  campo: CampoEditable;
  texto: string;
}

const msg = (err: unknown, contexto: string) => mensajeError(err, contexto.replace(/\.$/, ''));

function CeldaEditor({
  celda,
  onCambio,
  onGuardar,
  onCancelar,
}: {
  celda: Celda;
  onCambio: (t: string) => void;
  onGuardar: () => void;
  onCancelar: () => void;
}) {
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter') onGuardar();
    if (e.key === 'Escape') onCancelar();
  };
  if (CAMPOS_EDITABLES[celda.campo].tipo === 'estado') {
    return (
      <select autoFocus value={celda.texto} onChange={e => onCambio(e.target.value)} onKeyDown={teclas} onBlur={onGuardar}>
        {ESTADOS.map(s => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      autoFocus
      className="celda-input"
      value={celda.texto}
      onChange={e => onCambio(e.target.value)}
      onKeyDown={teclas}
      onBlur={onGuardar}
      aria-label={CAMPOS_EDITABLES[celda.campo].etiqueta}
    />
  );
}

function Historial({ fila, onCerrar }: { fila: Oportunidad; onCerrar: () => void }) {
  const { actualizarFila } = useDashboard();
  const [items, setItems] = useState<Edicion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uid = fila.uid;

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    historialDe(uid)
      .then(r => vivo && setItems(r))
      .catch(err => vivo && setError(msg(err, 'No se pudo leer el historial.')));
    return () => {
      vivo = false;
    };
  }, [uid]);

  async function revertir(e: Edicion) {
    setError(null);
    try {
      actualizarFila(await deshacer(fila, e));
      setItems(await historialDe(uid!));
    } catch (err) {
      setError(msg(err, 'No se pudo deshacer.'));
    }
  }

  const etiqueta = (col: string) => {
    const c = campoDeColumna(col);
    return c ? CAMPOS_EDITABLES[c].etiqueta : col;
  };

  return (
    <section className="card historial">
      <div className="subir-cab">
        <h3>
          Historial de cambios · #{fila.id} {fila.oportunidad}
        </h3>
        <button type="button" className="clear" onClick={onCerrar}>
          Cerrar
        </button>
      </div>
      {error && <p className="error-banner">{error}</p>}
      {!items && !error && <p className="note">Cargando…</p>}
      {items && !items.length && <p className="note">Sin cambios registrados.</p>}
      {items && items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Campo</th>
              <th>Antes</th>
              <th>Después</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map(e => (
              <tr key={e.id}>
                <td>{new Date(e.creada_en).toLocaleString('es-CL')}</td>
                <td>{etiqueta(e.campo)}</td>
                <td>{e.valor_anterior || '–'}</td>
                <td>{e.valor_nuevo || '–'}</td>
                <td>
                  <button type="button" className="clear mini" onClick={() => void revertir(e)}>
                    Deshacer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function DetallePage() {
  const { state, dispatch, filasFiltradas, actualizarFila } = useDashboard();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [celda, setCelda] = useState<Celda | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historialUid, setHistorialUid] = useState<string | null>(null);

  const med = useMemo(() => atipicos(state.data).mediana, [state.data]);
  const editadas = useMemo(() => state.data.filter(f => f.editada).length, [state.data]);
  const pendientes = useMemo(() => state.data.filter(f => esAtipico(f, med) && !f.revisada).length, [state.data, med]);
  const historial = historialUid ? state.data.find(f => f.uid === historialUid) ?? null : null;

  const orden = state.orden.det ?? { key: 'id', direction: 1 as const };
  const datos = useMemo(() => {
    const base = filasFiltradas.filter(f =>
      filtro === 'pendientes' ? esAtipico(f, med) && !f.revisada : filtro === 'editadas' ? f.editada : true,
    );
    const k = orden.key as keyof Oportunidad;
    return [...base].sort((a, b) => {
      const x = a[k];
      const y = b[k];
      if (x == null || x === '') return 1;
      if (y == null || y === '') return -1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
      return c * orden.direction;
    });
  }, [filasFiltradas, filtro, med, orden.key, orden.direction]);

  const visibles = datos.slice(0, state.mostrados);

  async function guardarCelda() {
    if (!celda) return;
    const actual = celda;
    const fila = state.data.find(f => f.uid === actual.uid);
    if (!fila) {
      setCelda(null);
      return;
    }
    const v = validarValor(actual.campo, actual.texto);
    if (!v.ok) {
      setError(v.error);
      return;
    }
    setCelda(null);
    setError(null);
    try {
      actualizarFila(await editarCampo(fila, actual.campo, v.valor));
    } catch (err) {
      setError(`No se guardó el cambio: ${msg(err, 'error desconocido')}`);
    }
  }

  async function alternarRevisada(f: Oportunidad) {
    try {
      actualizarFila(await marcarRevisada(f, !f.revisada));
    } catch (err) {
      setError(msg(err, 'No se pudo marcar como revisada.'));
    }
  }

  function textoInicial(f: Oportunidad, campo: CampoEditable) {
    const v = f[campo];
    return CAMPOS_EDITABLES[campo].tipo === 'fecha' && typeof v === 'string' ? dmy(v) : valorComoTexto(v);
  }

  return (
    <div className="tab-content">
      {editadas > 0 && (
        <p className="aviso">
          {editadas} {editadas === 1 ? 'fila editada' : 'filas editadas'} manualmente: el dashboard usa los valores
          corregidos.
        </p>
      )}
      {historial && <Historial fila={historial} onCerrar={() => setHistorialUid(null)} />}
      <section className="card">
        <h3>Oportunidades</h3>
        <div className="d">
          {datos.length} registros · doble clic en una celda marcada con ✎ para corregirla (Enter guarda, Esc cancela)
        </div>
        <div className="toolbar">
          <input
            type="search"
            placeholder="Buscar oportunidad, faena, empresa o vendedor…"
            value={state.filtros.busqueda}
            onChange={e => dispatch({ type: 'SET_FILTRO', key: 'busqueda', value: e.target.value })}
          />
          <select value={filtro} onChange={e => setFiltro(e.target.value as Filtro)} aria-label="Filtro de revisión">
            <option value="todas">Todas</option>
            <option value="pendientes">Pendientes de revisar ({pendientes})</option>
            <option value="editadas">Editadas ({editadas})</option>
          </select>
        </div>
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <div className="scroll">
          <table className="detalle">
            <thead>
              <tr>
                {COLUMNAS.map(c => (
                  <th key={c.key} className={c.num ? 'n' : ''}>
                    <button type="button" onClick={() => dispatch({ type: 'SET_SORT', tableId: 'det', key: c.key })}>
                      {c.label}
                      {c.editable ? ' ✎' : ''}
                      {orden.key === c.key ? (orden.direction > 0 ? ' ▲' : ' ▼') : ''}
                    </button>
                  </th>
                ))}
                <th>Revisada</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibles.map(f => (
                <tr key={f.uid ?? f.id} className={esAtipico(f, med) && !f.revisada ? 'atipico' : ''}>
                  {COLUMNAS.map(c => {
                    const enEdicion = !!celda && celda.uid === f.uid && celda.campo === c.editable;
                    return (
                      <td
                        key={c.key}
                        className={`${c.num ? 'n' : ''}${c.wrap ? ' wrap' : ''}${c.editable ? ' editable' : ''}`}
                        onDoubleClick={() => {
                          if (c.editable && f.uid) {
                            setError(null);
                            setCelda({ uid: f.uid, campo: c.editable, texto: textoInicial(f, c.editable) });
                          }
                        }}
                      >
                        {enEdicion && celda ? (
                          <CeldaEditor
                            celda={celda}
                            onCambio={t => setCelda({ ...celda, texto: t })}
                            onGuardar={() => void guardarCelda()}
                            onCancelar={() => {
                              setCelda(null);
                              setError(null);
                            }}
                          />
                        ) : c.ver ? (
                          c.ver(f)
                        ) : (
                          String(f[c.key] ?? '–')
                        )}
                      </td>
                    );
                  })}
                  <td>
                    <input
                      type="checkbox"
                      checked={!!f.revisada}
                      onChange={() => void alternarRevisada(f)}
                      aria-label={`Revisada #${f.id}`}
                    />
                  </td>
                  <td>
                    <button type="button" className="clear mini" onClick={() => setHistorialUid(f.uid ?? null)}>
                      Historial{f.editada ? ' •' : ''}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {datos.length > state.mostrados && (
          <button className="more" onClick={() => dispatch({ type: 'SET_MOSTRADOS', n: state.mostrados + 100 })}>
            Mostrar más ({datos.length - state.mostrados} restantes)
          </button>
        )}
      </section>
    </div>
  );
}
