import type { ReactNode } from 'react';
import { Logo } from '@/shared/components/ui/Logo';

const AÑO = new Date().getFullYear();

/** Pantalla de acceso en dos paneles: marca a la izquierda, formulario a la derecha. */
export function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <main className="acceso">
      <section className="acceso-marca" aria-label="ForgeSale">
        <div className="acceso-marca-cab">
          <Logo className="logo logo-marca" />
          <span className="acceso-nombre">ForgeSale</span>
        </div>
        <div className="acceso-lema">
          <h1>Ventas mineras, en un solo tablero.</h1>
          <p>Oportunidades, cierres y pronósticos de cada faena, con el historial de cada carga.</p>
        </div>
        <p className="acceso-pie">© {AÑO} ForgeSale</p>
      </section>
      <section className="acceso-panel">
        <div className="acceso-form">
          <Logo className="logo logo-movil" />
          {import.meta.env.VITE_DEMO === '1' && (
            <p className="acceso-demo">
              Demo pública: usa cualquier contraseña. Los datos quedan cifrados solo en este navegador.
            </p>
          )}
          {children}
        </div>
        <p className="acceso-legal">
          Acceso restringido. Los datos se guardan cifrados (AES-256) solo en este equipo.
        </p>
      </section>
    </main>
  );
}
