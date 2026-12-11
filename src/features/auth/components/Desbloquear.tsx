import { useEffect, useState, type FormEvent } from 'react';
import { ContrasenaIncorrecta } from '@/shared/lib/cifrado';
import { mensajeError } from '@/shared/lib/errores';
import { useAuth } from './AuthProvider';
import { CampoClave } from './CampoClave';
import { RestaurarRespaldo } from './RestaurarRespaldo';

/** Intentos fallidos permitidos antes de hacer esperar; la espera se duplica con cada fallo extra. */
const INTENTOS_LIBRES = 5;
const ESPERA_BASE_S = 30;
const ESPERA_MAX_S = 300;

function esperaPara(fallos: number): number {
  if (fallos < INTENTOS_LIBRES) return 0;
  return Math.min(ESPERA_BASE_S * 2 ** (fallos - INTENTOS_LIBRES), ESPERA_MAX_S);
}

/** Pide la contraseña para descifrar los datos guardados en este equipo. */
export function Desbloquear() {
  const { desbloquear } = useAuth();
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isAbriendo, setIsAbriendo] = useState(false);
  const [fallos, setFallos] = useState(0);
  const [restante, setRestante] = useState(0);
  const [isRestaurando, setIsRestaurando] = useState(false);

  useEffect(() => {
    if (restante <= 0) return;
    const id = window.setTimeout(() => setRestante(s => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [restante]);

  if (isRestaurando) return <RestaurarRespaldo reemplaza onVolver={() => setIsRestaurando(false)} />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!clave || restante > 0) return;
    setIsAbriendo(true);
    setError(null);
    try {
      await desbloquear(clave);
    } catch (err) {
      setIsAbriendo(false);
      setClave('');
      if (!(err instanceof ContrasenaIncorrecta)) {
        setError(mensajeError(err, 'No se pudieron abrir los datos'));
        return;
      }
      const total = fallos + 1;
      setFallos(total);
      setRestante(esperaPara(total));
      setError('Contraseña incorrecta.');
    }
  }

  const bloqueado = restante > 0;

  return (
    <>
      <h2>ForgeSale está bloqueado</h2>
      <p className="acceso-sub">Ingresa tu contraseña para abrir tus datos.</p>
      <form onSubmit={handleSubmit} noValidate>
        <CampoClave
          id="clave"
          etiqueta="Contraseña"
          valor={clave}
          onCambio={setClave}
          autoComplete="current-password"
          disabled={isAbriendo || bloqueado}
        />
        {error && (
          <p className="acceso-error" role="alert">
            {error}
            {bloqueado && ` Demasiados intentos: espera ${restante} s para volver a intentar.`}
          </p>
        )}
        <button type="submit" className="acceso-principal" disabled={isAbriendo || bloqueado || !clave}>
          {isAbriendo ? 'Abriendo…' : 'Desbloquear'}
        </button>
      </form>
      <p className="acceso-ayuda">
        ¿Olvidaste la contraseña? Los datos no se pueden recuperar sin ella, pero puedes{' '}
        <button type="button" className="acceso-enlace" onClick={() => setIsRestaurando(true)}>
          restaurar un respaldo
        </button>
        .
      </p>
    </>
  );
}
