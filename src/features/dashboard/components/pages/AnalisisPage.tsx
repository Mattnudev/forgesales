import { useMemo } from 'react';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { Chart } from '@/shared/components/ui/Chart';
import { formatNum, formatPct } from '@/shared/lib/utils';
import { dmy, hoyISO } from '@/shared/lib/fechas';
import {
  embudoPorEtapa,
  estancadas,
  forecast,
  MIN_CERRADAS,
  pipelinePorTrimestre,
  rankingVendedores,
} from '@/shared/lib/analisis';

const M = (usd: number) => usd / 1e6;
const signo = (v: number | null, fmt: (x: number) => string) => (v == null ? '–' : `${v > 0 ? '+' : ''}${fmt(v)}`);

export function AnalisisPage() {
  const { filasFiltradas } = useDashboard();
  const hoy = hoyISO();

  const embudo = useMemo(() => embudoPorEtapa(filasFiltradas), [filasFiltradas]);
  const trimestres = useMemo(() => pipelinePorTrimestre(filasFiltradas, hoy), [filasFiltradas, hoy]);
  const estanc = useMemo(() => estancadas(filasFiltradas), [filasFiltradas]);
  const ranking = useMemo(() => rankingVendedores(filasFiltradas), [filasFiltradas]);
  const fc = useMemo(() => forecast(filasFiltradas), [filasFiltradas]);

  const datosEmbudo = useMemo(
    () =>
      embudo.map(t => ({
        label: t.k,
        value: M(t.monto),
        tip: [t.k, `${t.n} abiertas`, `${formatNum(M(t.monto), 2)} M USD`],
      })),
    [embudo],
  );
  const datosTrimestre = useMemo(
    () =>
      trimestres.map(t => ({
        label: t.k,
        a: M(t.monto - t.atrasado),
        b: M(t.atrasado),
        tip: [
          t.k,
          `${t.n} abiertas · ${formatNum(M(t.monto), 2)} M USD`,
          `Atrasadas (cierre estimado vencido): ${formatNum(M(t.atrasado), 2)} M USD`,
        ],
      })),
    [trimestres],
  );

  return (
    <div className="tab-content">
      <div className="grid">
        <section className="card">
          <h3>Embudo por etapa</h3>
          <div className="d">Millones de USD abiertos en cada etapa</div>
          {embudo.length ? (
            <Chart id="an1" kind="bar" data={datosEmbudo} title="Embudo" fmt={v => formatNum(v, 2)} />
          ) : (
            <p className="note">No hay oportunidades abiertas con etapa.</p>
          )}
        </section>
        <section className="card">
          <h3>Pipeline por trimestre de cierre estimado</h3>
          <div className="d">Millones de USD · en naranjo, las que ya pasaron su fecha estimada</div>
          {trimestres.length ? (
            <>
              <Chart id="an2" kind="stack" data={datosTrimestre} title="Pipeline" fmt={v => formatNum(v, 2)} fmtAxis={v => formatNum(v, 1)} />
              <div className="legend">
                <span>
                  <i style={{ background: 'var(--s1)' }} />A tiempo
                </span>
                <span>
                  <i style={{ background: 'var(--s2)' }} />
                  Atrasadas
                </span>
              </div>
            </>
          ) : (
            <p className="note">No hay oportunidades abiertas.</p>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Oportunidades estancadas</h3>
        <div className="d">
          Abiertas con más de 1,5 × el ciclo promedio de las ganadas
          {estanc.umbral != null ? ` (más de ${formatNum(estanc.umbral, 0)} días)` : ''} · {estanc.lista.length}
        </div>
        {estanc.lista.length > 0 && (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th className="n">ID</th>
                  <th>Oportunidad</th>
                  <th>Faena</th>
                  <th>Vendedor</th>
                  <th>Etapa</th>
                  <th className="n">Monto USD</th>
                  <th className="n">Días</th>
                  <th>Cierre estimado</th>
                </tr>
              </thead>
              <tbody>
                {estanc.lista.map(f => (
                  <tr key={f.uid ?? f.id}>
                    <td className="n">{f.id}</td>
                    <td className="wrap">{f.oportunidad}</td>
                    <td>{f.cliente}</td>
                    <td>{f.vendedor}</td>
                    <td>{f.etapa || '–'}</td>
                    <td className="n">{formatNum(f.monto, 0)}</td>
                    <td className="n">{f.dias}</td>
                    <td className={f.fechaCierreEstimada && f.fechaCierreEstimada < hoy ? 'atrasada' : ''}>
                      {dmy(f.fechaCierreEstimada)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h3>Ranking de vendedores frente al equipo</h3>
        <div className="d">
          Equipo: hit rate {formatPct(ranking.equipo.hitN)} · ciclo {formatNum(ranking.equipo.ciclo, 0)} días · eficiencia{' '}
          {formatNum(ranking.equipo.efic, 0)} USD/día · atenuados: menos de {MIN_CERRADAS} cerradas
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Vendedor</th>
                <th className="n">Ventas (M USD)</th>
                <th className="n">Cerradas</th>
                <th className="n">Hit rate</th>
                <th className="n">vs equipo</th>
                <th className="n">Ciclo (días)</th>
                <th className="n">vs equipo</th>
                <th className="n">Eficiencia</th>
                <th className="n">vs equipo</th>
              </tr>
            </thead>
            <tbody>
              {ranking.filas.map(r => (
                <tr key={r.k} className={r.pocosDatos ? 'low' : ''}>
                  <td>{r.k}</td>
                  <td className="n">{formatNum(r.a.ventas, 2)}</td>
                  <td className="n">{r.a.c}</td>
                  <td className="n">{formatPct(r.a.hitN)}</td>
                  <td className="n">{signo(r.dHit, v => formatNum(v * 100, 1) + ' pp')}</td>
                  <td className="n">{formatNum(r.a.ciclo, 0)}</td>
                  <td className="n">{signo(r.dCiclo, v => formatNum(v, 0))}</td>
                  <td className="n">{formatNum(r.a.efic, 0)}</td>
                  <td className="n">{signo(r.dEfic, v => formatNum(v, 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3>Forecast simple</h3>
        <div className="d">
          Pipeline abierto × hit rate histórico del vendedor (el del equipo si tiene menos de {MIN_CERRADAS} cerradas). Total
          estimado: <b>{formatNum(M(fc.total), 2)} M USD</b>
        </div>
        <p className="aviso">Es una estimación simple con datos históricos, no una predicción.</p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Vendedor</th>
                <th className="n">Pipeline (M USD)</th>
                <th className="n">Hit rate usado</th>
                <th className="n">Estimado (M USD)</th>
              </tr>
            </thead>
            <tbody>
              {fc.filas.map(f => (
                <tr key={f.k}>
                  <td>{f.k}</td>
                  <td className="n">{formatNum(M(f.pipeline), 2)}</td>
                  <td className="n">
                    {formatPct(f.hit)}
                    {f.usaEquipo ? ' (equipo)' : ''}
                  </td>
                  <td className="n">{formatNum(M(f.estimado), 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
