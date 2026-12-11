import { useEffect, useMemo, useState } from 'react';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { Chart } from '@/shared/components/ui/Chart';
import { formatNum } from '@/shared/lib/utils';
import { dmy } from '@/shared/lib/fechas';
import { mensajeError } from '@/shared/lib/errores';
import { compararCargas, type Cambio, type ClaveCruce } from '@/shared/lib/comparar';
import { filasDeCarga, filasLivianas } from '@/features/cargas/lib/cargasService';
import type { Oportunidad } from '@/shared/types/oportunidad';

const M = (usd: number) => usd / 1e6;
const msg = (err: unknown) => mensajeError(err, 'No se pudieron leer las cargas');

interface PuntoEvolucion {
  cargaId: string;
  etiqueta: string;
  ventas: number;
  pipeline: number;
}

function useEvolucion(): { puntos: PuntoEvolucion[] | null; error: string | null } {
  const { state } = useDashboard();
  const [puntos, setPuntos] = useState<PuntoEvolucion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    filasLivianas()
      .then(filas => {
        if (!vivo) return;
        const suma = new Map<string, { ventas: number; pipeline: number }>();
        for (const f of filas) {
          const s = suma.get(f.carga_id) ?? { ventas: 0, pipeline: 0 };
          const monto = Number(f.monto ?? 0);
          if (f.estado === 'Ganada') s.ventas += monto;
          if (f.estado === 'Abierta') s.pipeline += monto;
          suma.set(f.carga_id, s);
        }
        const ordenadas = [...state.cargas].sort((a, b) => a.fecha_corte.localeCompare(b.fecha_corte));
        setPuntos(
          ordenadas.map(c => ({
            cargaId: c.id,
            etiqueta: dmy(c.fecha_corte),
            ventas: suma.get(c.id)?.ventas ?? 0,
            pipeline: suma.get(c.id)?.pipeline ?? 0,
          })),
        );
      })
      .catch(err => vivo && setError(msg(err)));
    return () => {
      vivo = false;
    };
  }, [state.cargas]);

  return { puntos, error };
}

function ListaCambios({ titulo, items, detalle }: { titulo: string; items: Cambio[]; detalle: (c: Cambio) => string }) {
  return (
    <details>
      <summary>
        {titulo} ({items.length})
      </summary>
      <ul>
        {items.slice(0, 100).map(c => (
          <li key={c.despues.uid ?? c.despues.id}>
            #{c.despues.id} {c.despues.oportunidad}: {detalle(c)}
          </li>
        ))}
      </ul>
    </details>
  );
}

function ListaFilas({ titulo, items }: { titulo: string; items: Oportunidad[] }) {
  return (
    <details>
      <summary>
        {titulo} ({items.length})
      </summary>
      <ul>
        {items.slice(0, 100).map(f => (
          <li key={f.uid ?? f.id}>
            #{f.id} {f.oportunidad} · {f.estado} · {formatNum(f.monto, 0)} USD
          </li>
        ))}
      </ul>
    </details>
  );
}

export function EvolucionPage() {
  const { state } = useDashboard();
  const { puntos, error: errorEvol } = useEvolucion();
  const porFecha = useMemo(
    () => [...state.cargas].sort((a, b) => b.fecha_corte.localeCompare(a.fecha_corte)),
    [state.cargas],
  );

  const [idB, setIdB] = useState(state.cargaId ?? porFecha[0]?.id ?? '');
  const [idA, setIdA] = useState(() => porFecha.find(c => c.id !== idB)?.id ?? '');
  const [clave, setClave] = useState<ClaveCruce>('id');
  const [filas, setFilas] = useState<{ a: Oportunidad[]; b: Oportunidad[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!idA || !idB || idA === idB) {
      setFilas(null);
      return;
    }
    let vivo = true;
    setFilas(null);
    Promise.all([filasDeCarga(idA), filasDeCarga(idB)])
      .then(([a, b]) => vivo && setFilas({ a, b }))
      .catch(err => vivo && setError(msg(err)));
    return () => {
      vivo = false;
    };
  }, [idA, idB]);

  const comp = useMemo(() => (filas ? compararCargas(filas.a, filas.b, clave) : null), [filas, clave]);

  const datosPipeline = useMemo(
    () => (puntos ?? []).map(p => ({ label: p.etiqueta, value: M(p.pipeline) })),
    [puntos],
  );
  const datosVentas = useMemo(() => (puntos ?? []).map(p => ({ label: p.etiqueta, value: M(p.ventas) })), [puntos]);

  if (state.cargas.length < 2) {
    return (
      <div className="tab-content">
        <div className="card empty">Sube al menos dos cargas (con distinta fecha de corte) para comparar y ver la evolución.</div>
      </div>
    );
  }

  const selector = (valor: string, set: (v: string) => void, etiqueta: string) => (
    <label>
      {etiqueta}
      <select value={valor} onChange={e => set(e.target.value)}>
        {porFecha.map(c => (
          <option key={c.id} value={c.id}>
            {dmy(c.fecha_corte)} · {c.nombre}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="tab-content">
      {(errorEvol || error) && <p className="error-banner">{errorEvol ?? error}</p>}
      <div className="grid">
        <section className="card">
          <h3>Evolución del pipeline abierto</h3>
          <div className="d">Millones de USD por fecha de corte</div>
          {puntos ? (
            <Chart id="ev1" kind="col" data={datosPipeline} title="Pipeline" fmt={v => formatNum(v, 2)} fmtAxis={v => formatNum(v, 1)} />
          ) : (
            <p className="note">Cargando…</p>
          )}
        </section>
        <section className="card">
          <h3>Evolución de las ventas acumuladas</h3>
          <div className="d">Millones de USD ganados por fecha de corte</div>
          {puntos ? (
            <Chart id="ev2" kind="col" data={datosVentas} title="Ventas" fmt={v => formatNum(v, 2)} fmtAxis={v => formatNum(v, 1)} />
          ) : (
            <p className="note">Cargando…</p>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Comparar dos cargas</h3>
        <div className="filters">
          {selector(idA, setIdA, 'A (anterior)')}
          {selector(idB, setIdB, 'B (nueva)')}
          <label>
            Cruzar por
            <select value={clave} onChange={e => setClave(e.target.value as ClaveCruce)}>
              <option value="id">ID del Excel</option>
              <option value="nombre">Oportunidad + faena</option>
            </select>
          </label>
        </div>
        {idA === idB && <p className="note">Elige dos cargas distintas.</p>}
        {idA !== idB && !comp && !error && <p className="note">Comparando…</p>}
        {comp && (
          <>
            <div className="stats">
              <div>
                <span>Nuevas</span>
                <b>{comp.nuevas.length}</b>
              </div>
              <div>
                <span>Cerradas desde A</span>
                <b>{comp.cerradas.length}</b>
              </div>
              <div>
                <span>Cambios de monto</span>
                <b>{comp.cambiosMonto.length}</b>
              </div>
              <div>
                <span>Cambios de cierre estimado</span>
                <b>{comp.cambiosFecha.length}</b>
              </div>
              <div>
                <span>Desaparecidas</span>
                <b>{comp.desaparecidas.length}</b>
              </div>
            </div>
            <ListaFilas titulo="Nuevas (en B y no en A)" items={comp.nuevas} />
            <ListaCambios
              titulo="Cerradas desde A"
              items={comp.cerradas}
              detalle={c => `Abierta → ${c.despues.estado} (${formatNum(c.despues.monto, 0)} USD)`}
            />
            <ListaCambios
              titulo="Cambios de monto"
              items={comp.cambiosMonto}
              detalle={c => `${formatNum(c.antes.monto, 0)} → ${formatNum(c.despues.monto, 0)} USD`}
            />
            <ListaCambios
              titulo="Cambios de cierre estimado"
              items={comp.cambiosFecha}
              detalle={c => `${dmy(c.antes.fechaCierreEstimada)} → ${dmy(c.despues.fechaCierreEstimada)}`}
            />
            <ListaFilas titulo="Desaparecidas (en A y no en B)" items={comp.desaparecidas} />
          </>
        )}
      </section>
    </div>
  );
}
