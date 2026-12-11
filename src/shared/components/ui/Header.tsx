import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { exportarRespaldo } from '@/features/auth/lib/respaldo';
import { mensajeError } from '@/shared/lib/errores';
import { exportarExcel } from '@/shared/lib/exportar';
import { dmy, hoyISO } from '@/shared/lib/fechas';
import { Logo } from './Logo';

function alternarTema() {
  const root = document.documentElement;
  const oscuro = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  root.dataset.theme = oscuro ? 'light' : 'dark';
}

export function Header() {
  const { filasFiltradas, cargaActual } = useDashboard();
  const { bloquear } = useAuth();

  const exportar = () => {
    const base = cargaActual ? cargaActual.nombre.replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, '').trim() : 'oportunidades';
    exportarExcel(filasFiltradas, `ForgeSale ${base} ${hoyISO()}`);
  };

  const respaldar = async () => {
    try {
      if (await exportarRespaldo()) window.alert('Respaldo guardado. Se abre con tu contraseña actual.');
    } catch (err) {
      window.alert(mensajeError(err, 'No se pudo guardar el respaldo'));
    }
  };

  return (
    <header>
      <div className="marca">
        <Logo />
        <div>
          <h1>ForgeSale · Ventas Mineras</h1>
          <div className="sub">
            {cargaActual
              ? `${cargaActual.nombre} · corte ${dmy(cargaActual.fecha_corte)} · ${filasFiltradas.length} oportunidades`
              : 'Sin carga seleccionada'}{' '}
            · montos en USD · datos cifrados en este equipo
          </div>
        </div>
      </div>
      <div className="acciones no-print">
        <button className="theme" onClick={exportar} disabled={!filasFiltradas.length}>
          Exportar Excel
        </button>
        <button className="theme" onClick={() => window.print()}>
          Imprimir / PDF
        </button>
        <button className="theme" onClick={alternarTema}>
          Cambiar tema
        </button>
        <button className="theme" onClick={() => void respaldar()} title="Guarda una copia cifrada de todos los datos">
          Respaldo
        </button>
        <button className="theme" onClick={bloquear} title="Bloquea la aplicación hasta ingresar la contraseña">
          Bloquear
        </button>
      </div>
    </header>
  );
}
