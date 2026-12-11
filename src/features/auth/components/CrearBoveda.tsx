import { useState, type FormEvent } from 'react';
import { CLAVE_MIN, validarClave } from '@/features/auth/lib/credenciales';
import { mensajeError } from '@/shared/lib/errores';
import { useAuth } from './AuthProvider';
import { CampoClave } from './CampoClave';
import { RestaurarRespaldo } from './RestaurarRespaldo';

/** Primer uso en este equipo: define la contraseña que cifra los datos. */
export function CrearBoveda() {
  const { crear } = useAuth();
  const [clave, setClave] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [isEntendido, setIsEntendido] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCreando, setIsCreando] = useState(false);
  const [isRestaurando, setIsRestaurando] = useState(false);

  if (isRestaurando) return <RestaurarRespaldo onVolver={() => setIsRestaurando(false)} />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const invalida =
      validarClave(clave, confirmacion) ??
      (isEntendido ? null : 'Confirma que entiendes que la contraseña no se puede recuperar.');
    if (invalida) {
      setError(invalida);
      return;
    }
    setIsCreando(true);
    setError(null);
    try {
      await crear(clave);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo crear el espacio cifrado'));
      setIsCreando(false);
    }
  }

  return (
    <>
      <h2>Protege tus datos</h2>
      <p className="acceso-sub">
        ForgeSale guarda la información solo en este equipo, cifrada con la contraseña que definas ahora. Se pedirá
        cada vez que abras la aplicación.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <CampoClave
          id="clave-nueva"
          etiqueta="Contraseña"
          valor={clave}
          onCambio={setClave}
          autoComplete="new-password"
          disabled={isCreando}
          ayuda={`Mínimo ${CLAVE_MIN} caracteres, con letras y números.`}
        />
        <CampoClave
          id="clave-confirmar"
          etiqueta="Repite la contraseña"
          valor={confirmacion}
          onCambio={setConfirmacion}
          autoComplete="new-password"
          disabled={isCreando}
        />
        <label className="check acceso-aviso">
          <input type="checkbox" checked={isEntendido} onChange={e => setIsEntendido(e.target.checked)} />
          Entiendo que si olvido la contraseña no se podrán recuperar los datos, y que debo guardar respaldos.
        </label>
        {error && (
          <p className="acceso-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="acceso-principal" disabled={isCreando}>
          {isCreando ? 'Cifrando…' : 'Crear contraseña y entrar'}
        </button>
      </form>
      <p className="acceso-ayuda">
        ¿Vienes de otro equipo?{' '}
        <button type="button" className="acceso-enlace" onClick={() => setIsRestaurando(true)}>
          Restaurar un respaldo
        </button>
      </p>
    </>
  );
}
