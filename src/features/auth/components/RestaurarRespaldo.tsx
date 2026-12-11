import { useState, type FormEvent } from 'react';
import { elegirRespaldo } from '@/features/auth/lib/respaldo';
import { ContrasenaIncorrecta } from '@/shared/lib/cifrado';
import { mensajeError } from '@/shared/lib/errores';
import { useAuth } from './AuthProvider';
import { CampoClave } from './CampoClave';

type Props = {
  onVolver: () => void;
  /** true si ya hay datos en este equipo: se avisa que serán reemplazados */
  reemplaza?: boolean;
};

/** Carga un archivo de respaldo .forgesale y lo abre con la contraseña con que se creó. */
export function RestaurarRespaldo({ onVolver, reemplaza = false }: Props) {
  const { restaurar } = useAuth();
  const [respaldo, setRespaldo] = useState<string | null>(null);
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isAbriendo, setIsAbriendo] = useState(false);

  async function elegir() {
    setError(null);
    const texto = await elegirRespaldo();
    if (texto !== null) setRespaldo(texto);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!respaldo) {
      setError('Primero elige el archivo de respaldo.');
      return;
    }
    setIsAbriendo(true);
    setError(null);
    try {
      await restaurar(respaldo, clave);
    } catch (err) {
      setIsAbriendo(false);
      setError(
        err instanceof ContrasenaIncorrecta
          ? 'Contraseña incorrecta para este respaldo.'
          : mensajeError(err, 'No se pudo restaurar'),
      );
    }
  }

  return (
    <>
      <h2>Restaurar respaldo</h2>
      <p className="acceso-sub">
        Elige un archivo <strong>.forgesale</strong> e ingresa la contraseña con que se creó.
        {reemplaza && ' Los datos que hay ahora en este equipo serán reemplazados por los del respaldo.'}
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <button type="button" className="acceso-secundario" onClick={() => void elegir()} disabled={isAbriendo}>
          {respaldo ? '✓ Respaldo elegido · cambiar archivo' : 'Elegir archivo de respaldo…'}
        </button>
        <CampoClave
          id="clave-respaldo"
          etiqueta="Contraseña del respaldo"
          valor={clave}
          onCambio={setClave}
          autoComplete="current-password"
          disabled={isAbriendo}
        />
        {error && (
          <p className="acceso-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="acceso-principal" disabled={isAbriendo || !clave}>
          {isAbriendo ? 'Restaurando…' : 'Restaurar y entrar'}
        </button>
      </form>
      <button type="button" className="acceso-enlace acceso-volver" onClick={onVolver}>
        ← Volver
      </button>
    </>
  );
}
