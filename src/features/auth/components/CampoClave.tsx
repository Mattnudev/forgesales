import { useState, type KeyboardEvent } from 'react';

type Props = {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  autoComplete: 'current-password' | 'new-password';
  disabled?: boolean;
  ayuda?: string;
};

/** Campo de contraseña con botón mostrar/ocultar y aviso de Bloq Mayús. */
export function CampoClave({ id, etiqueta, valor, onCambio, autoComplete, disabled, ayuda }: Props) {
  const [visible, setVisible] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);

  const revisarMayus = (e: KeyboardEvent<HTMLInputElement>) => setMayusculas(e.getModifierState('CapsLock'));
  const descripcion = [ayuda && `${id}-ayuda`, mayusculas && `${id}-mayus`].filter(Boolean).join(' ') || undefined;

  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-clave">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={valor}
          onChange={e => onCambio(e.target.value)}
          onKeyUp={revisarMayus}
          onKeyDown={revisarMayus}
          disabled={disabled}
          aria-describedby={descripcion}
        />
        <button
          type="button"
          className="ver-clave"
          onClick={() => setVisible(v => !v)}
          aria-pressed={visible}
          aria-controls={id}
          disabled={disabled}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {ayuda && (
        <p id={`${id}-ayuda`} className="campo-ayuda">
          {ayuda}
        </p>
      )}
      {mayusculas && (
        <p id={`${id}-mayus`} className="campo-aviso" role="status">
          Bloq Mayús está activado.
        </p>
      )}
    </div>
  );
}
