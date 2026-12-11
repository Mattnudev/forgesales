/** API que expone electron/preload.cjs en la app de escritorio (no existe en el navegador). */
interface ForgeSaleEscritorio {
  boveda: {
    leer(): Promise<string | null>;
    escribir(texto: string): Promise<void>;
  };
  respaldo: {
    /** Abre "Guardar como" y escribe el respaldo cifrado. false si el usuario cancela. */
    exportar(texto: string, nombreSugerido: string): Promise<boolean>;
    /** Abre "Abrir archivo" y devuelve el contenido del respaldo elegido, o null si cancela. */
    importar(): Promise<string | null>;
  };
}

interface Window {
  forgesale?: ForgeSaleEscritorio;
}
