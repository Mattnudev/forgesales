import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as boveda from '@/shared/lib/boveda';

/** cargando: leyendo el disco · nueva: aún no hay contraseña · bloqueada: pedir contraseña · abierta: usando la app */
export type EstadoBoveda = 'cargando' | 'nueva' | 'bloqueada' | 'abierta';

interface AuthContextType {
  estado: EstadoBoveda;
  /** Cambia en cada desbloqueo: sirve de key para reiniciar el dashboard */
  apertura: number;
  crear: (contrasena: string) => Promise<void>;
  desbloquear: (contrasena: string) => Promise<void>;
  restaurar: (respaldo: string, contrasena: string) => Promise<void>;
  bloquear: () => void;
}

/** Minutos sin usar la app antes de bloquearla. */
const MINUTOS_INACTIVIDAD = 15;
const EVENTOS_ACTIVIDAD = ['mousedown', 'keydown', 'wheel', 'touchstart'] as const;

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoBoveda>('cargando');
  const [apertura, setApertura] = useState(0);
  const temporizador = useRef<number | undefined>(undefined);

  useEffect(() => {
    boveda
      .existe()
      .then(hay => setEstado(hay ? 'bloqueada' : 'nueva'))
      .catch(() => setEstado('bloqueada'));
  }, []);

  const bloquear = useCallback(() => {
    boveda.bloquear();
    setEstado('bloqueada');
  }, []);

  const abrirSesion = () => {
    setApertura(n => n + 1);
    setEstado('abierta');
  };

  // Bloqueo automático por inactividad mientras la bóveda está abierta
  useEffect(() => {
    if (estado !== 'abierta') return;
    const reiniciar = () => {
      window.clearTimeout(temporizador.current);
      temporizador.current = window.setTimeout(bloquear, MINUTOS_INACTIVIDAD * 60_000);
    };
    reiniciar();
    EVENTOS_ACTIVIDAD.forEach(ev => window.addEventListener(ev, reiniciar, { passive: true }));
    return () => {
      window.clearTimeout(temporizador.current);
      EVENTOS_ACTIVIDAD.forEach(ev => window.removeEventListener(ev, reiniciar));
    };
  }, [estado, bloquear]);

  const valor: AuthContextType = {
    estado,
    apertura,
    bloquear,
    crear: async contrasena => {
      await boveda.crear(contrasena);
      abrirSesion();
    },
    desbloquear: async contrasena => {
      await boveda.abrir(contrasena);
      abrirSesion();
    },
    restaurar: async (respaldo, contrasena) => {
      await boveda.restaurar(respaldo, contrasena);
      abrirSesion();
    },
  };

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
