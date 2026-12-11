import * as XLSX from 'xlsx';
import type {
  CampoExcel,
  ColumnMapping,
  EquivalenciasEstado,
  Estado,
  Oportunidad,
} from '@/shared/types/oportunidad';

export const MAX_BYTES = 10 * 1024 * 1024;

/** Minúsculas, sin tildes y sin signos: "Fecha creación" → "fecha creacion" */
export function norm(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Alias aceptados para cada campo, ya normalizados. El orden define la prioridad. */
const ALIAS: Record<CampoExcel, string[]> = {
  id: ['id', 'n', 'nro', 'numero'],
  oportunidad: ['oportunidad', 'nombre oportunidad', 'opportunity', 'opportunity name', 'nombre'],
  empresa: ['empresa', 'casa matriz', 'company', 'account', 'cuenta'],
  cliente: ['cliente', 'client', 'customer'],
  region: ['region', 'zona', 'area'],
  vendedor: ['vendedor', 'ejecutivo', 'salesperson', 'owner', 'opportunity owner', 'propietario'],
  tipo: ['tipo de venta', 'tipo', 'type'],
  etapa: ['etapa', 'stage', 'fase'],
  estado: ['estado', 'status', 'state'],
  monto: ['monto usd', 'monto', 'amount', 'valor', 'monto total'],
  fechaCreacion: ['fecha creacion', 'fecha de creacion', 'created date', 'creation date', 'creada', 'creacion'],
  fechaCierre: ['fecha cierre', 'fecha de cierre', 'close date', 'closed date', 'cierre'],
  fechaCierreEstimada: ['fecha cierre estimada', 'fecha estimada de cierre', 'expected close date'],
  dias: ['dias ciclo', 'dias', 'days', 'ciclo'],
  calidad: ['calidad del dato', 'calidad', 'quality'],
};

export const CAMPOS: { campo: CampoExcel; etiqueta: string; obligatorio: boolean }[] = [
  { campo: 'monto', etiqueta: 'Monto (USD)', obligatorio: true },
  { campo: 'estado', etiqueta: 'Estado', obligatorio: true },
  { campo: 'vendedor', etiqueta: 'Vendedor', obligatorio: true },
  { campo: 'fechaCreacion', etiqueta: 'Fecha de creación', obligatorio: true },
  { campo: 'oportunidad', etiqueta: 'Oportunidad', obligatorio: false },
  { campo: 'empresa', etiqueta: 'Empresa (casa matriz)', obligatorio: false },
  { campo: 'cliente', etiqueta: 'Cliente / faena', obligatorio: false },
  { campo: 'region', etiqueta: 'Región', obligatorio: false },
  { campo: 'tipo', etiqueta: 'Tipo de venta', obligatorio: false },
  { campo: 'etapa', etiqueta: 'Etapa', obligatorio: false },
  { campo: 'fechaCierre', etiqueta: 'Fecha de cierre', obligatorio: false },
  { campo: 'fechaCierreEstimada', etiqueta: 'Fecha de cierre estimada', obligatorio: false },
  { campo: 'dias', etiqueta: 'Días de ciclo', obligatorio: false },
  { campo: 'calidad', etiqueta: 'Calidad del dato', obligatorio: false },
  { campo: 'id', etiqueta: 'ID', obligatorio: false },
];

/** Equivalencias por defecto (claves normalizadas con norm()) */
export const EQUIVALENCIAS_BASE: EquivalenciasEstado = {
  ganada: 'Ganada',
  ganado: 'Ganada',
  won: 'Ganada',
  'closed won': 'Ganada',
  'closed new account': 'Ganada',
  perdida: 'Perdida',
  perdido: 'Perdida',
  lost: 'Perdida',
  'closed lost': 'Perdida',
  'closed missed': 'Perdida',
  abierta: 'Abierta',
  abierto: 'Abierta',
  open: 'Abierta',
  'en curso': 'Abierta',
};

const p2 = (n: number | string) => String(n).padStart(2, '0');

/** Textos que significan "sin valor" en los reportes */
const VACIOS = new Set(['', '–', '—', '-', 'n/a', 'N/A', 'null']);

/** Convierte cualquier fecha del Excel a texto YYYY-MM-DD, sin zona horaria. */
export function aISO(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v);
    return d && d.y > 1900 ? `${d.y}-${p2(d.m)}-${p2(d.d)}` : null;
  }
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${p2(m[2]!)}-${p2(m[3]!)}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${p2(m[2]!)}-${p2(m[1]!)}`;
  return null;
}

/** "1.500.000,50", "1,500", "USD 300000" → número */
export function aNumero(v: unknown): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes('.') && s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  else if ((s.match(/,/g) || []).length > 1) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

export function aEstado(v: unknown, equivalencias: EquivalenciasEstado): Estado | null {
  const t = norm(v);
  if (!t) return 'Abierta';
  return equivalencias[t] ?? null;
}

export function encabezados(ws: XLSX.WorkSheet): string[] {
  const fila = (XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false })[0] ?? []) as unknown[];
  return fila.map(h => String(h ?? '').trim()).filter(Boolean);
}

/** Prefiere la hoja "Oportunidades"; si no, la primera con una columna de monto. */
export function elegirHoja(wb: XLSX.WorkBook): string {
  if (!wb.SheetNames.length) throw new Error('El archivo no tiene hojas.');
  const exacta = wb.SheetNames.find(n => norm(n) === 'oportunidades');
  if (exacta) return exacta;
  const conMonto = wb.SheetNames.find(n => {
    const ws = wb.Sheets[n];
    return ws ? encabezados(ws).some(h => norm(h).startsWith('monto') || norm(h) === 'amount') : false;
  });
  return conMonto ?? wb.SheetNames[0]!;
}

/** Decide qué columna del Excel corresponde a cada campo. El mapeo manual tiene prioridad. */
export function resolverColumnas(headers: string[], mapping: ColumnMapping = {}): ColumnMapping {
  const usados = new Set<string>();
  const res: ColumnMapping = {};
  const tieneFaena = headers.some(h => norm(h) === 'faena');
  const alias: Record<CampoExcel, string[]> = tieneFaena
    ? { ...ALIAS, empresa: ['cliente', ...ALIAS.empresa], cliente: ['faena'] }
    : ALIAS;

  for (const [campo, col] of Object.entries(mapping) as [CampoExcel, string][]) {
    if (col && headers.includes(col)) {
      res[campo] = col;
      usados.add(col);
    }
  }
  for (const { campo } of CAMPOS) {
    if (res[campo]) continue;
    for (const a of alias[campo]) {
      const col = headers.find(h => !usados.has(h) && norm(h) === a);
      if (col) {
        res[campo] = col;
        usados.add(col);
        break;
      }
    }
  }
  return res;
}

export interface FilaDescartada {
  fila: number;
  motivo: string;
}

export interface ResultadoLectura {
  hoja: string;
  hojas: string[];
  headers: string[];
  columnas: ColumnMapping;
  faltantes: CampoExcel[];
  filas: Oportunidad[];
  descartadas: FilaDescartada[];
  /** Estados del Excel que no están en las equivalencias (se importan como "Abierta") */
  estadosDesconocidos: { valor: string; filas: number }[];
  montoVacio: number;
  fechaInvalida: number;
}

export interface OpcionesLectura {
  mapping?: ColumnMapping | undefined;
  equivalencias?: EquivalenciasEstado | undefined;
  hoja?: string | undefined;
}

/** .xlsx es un ZIP ("PK") y .xls un contenedor OLE (D0 CF 11 E0); lo demás se trata como texto/CSV. */
function esBinario(bytes: Uint8Array): boolean {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  return zip || ole;
}

/** Separador más frecuente en la primera línea, fuera de comillas: ";", "," o tabulación. */
export function detectarSeparador(texto: string): string {
  const linea = texto.split(/\r?\n/, 1)[0] ?? '';
  const cuenta: Record<string, number> = { ';': 0, ',': 0, '\t': 0 };
  let enComillas = false;
  for (const c of linea) {
    if (c === '"') enComillas = !enComillas;
    else if (!enComillas && c in cuenta) cuenta[c]!++;
  }
  const [separador, veces] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]!;
  return veces > 0 ? separador : ',';
}

/** Abre un libro (Excel o CSV) y traduce los errores típicos a mensajes claros. */
export function abrirLibro(data: ArrayBuffer | Uint8Array): XLSX.WorkBook {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  try {
    if (!esBinario(bytes)) {
      const texto = new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
      // raw: todo como texto, para que las fechas DD-MM-AAAA y los montos no se reinterpreten.
      return XLSX.read(texto, { type: 'string', FS: detectarSeparador(texto), raw: true });
    }
    return XLSX.read(bytes, { type: 'array' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password|encrypt|ecma-376|cfb/i.test(msg)) {
      throw new Error('El archivo está protegido con contraseña. Quita la protección en Excel y vuelve a subirlo.');
    }
    throw new Error('No se pudo leer el archivo: parece dañado o no es un Excel válido.');
  }
}

export function leerLibro(wb: XLSX.WorkBook, opciones: OpcionesLectura = {}): ResultadoLectura {
  const equivalencias = { ...EQUIVALENCIAS_BASE, ...opciones.equivalencias };
  const hoja = opciones.hoja && wb.Sheets[opciones.hoja] ? opciones.hoja : elegirHoja(wb);
  const ws = wb.Sheets[hoja]!;
  const headers = encabezados(ws);
  const columnas = resolverColumnas(headers, opciones.mapping);
  const faltantes = CAMPOS.filter(c => c.obligatorio && !columnas[c.campo]).map(c => c.campo);

  const crudas = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null, raw: true });
  const get = (r: Record<string, unknown>, campo: CampoExcel) => {
    const col = columnas[campo];
    if (!col) return null;
    const v = r[col];
    if (v == null) return null;
    // "–" y "-" son la forma en que los reportes muestran un valor vacío.
    return typeof v === 'string' && VACIOS.has(v.trim()) ? null : v;
  };
  const texto = (r: Record<string, unknown>, campo: CampoExcel) => String(get(r, campo) ?? '').trim();

  const filas: Oportunidad[] = [];
  const descartadas: FilaDescartada[] = [];
  const desconocidos = new Map<string, number>();
  let montoVacio = 0;
  let fechaInvalida = 0;

  crudas.forEach((r, i) => {
    const filaExcel = i + 2; // +1 por el encabezado, +1 porque Excel cuenta desde 1
    const valores = Object.values(r).filter(v => v != null && String(v).trim() !== '');
    if (!valores.length) {
      descartadas.push({ fila: filaExcel, motivo: 'Fila vacía' });
      return;
    }
    if (!texto(r, 'oportunidad') && get(r, 'monto') == null && !texto(r, 'estado')) {
      descartadas.push({ fila: filaExcel, motivo: 'Sin oportunidad, monto ni estado (¿fila de totales?)' });
      return;
    }

    const estadoCrudo = get(r, 'estado');
    let estado = aEstado(estadoCrudo, equivalencias);
    if (!estado) {
      const valor = String(estadoCrudo).trim();
      desconocidos.set(valor, (desconocidos.get(valor) ?? 0) + 1);
      estado = 'Abierta';
    }

    const monto = aNumero(get(r, 'monto'));
    if (monto == null) montoVacio++;

    const fechas = (['fechaCreacion', 'fechaCierre', 'fechaCierreEstimada'] as const).map(c => {
      const v = get(r, c);
      const iso = aISO(v);
      if (v != null && iso == null) fechaInvalida++;
      return iso;
    });

    const idExcel = aNumero(get(r, 'id'));
    filas.push({
      id: idExcel != null && Number.isInteger(idExcel) ? idExcel : filas.length + 1,
      oportunidad: texto(r, 'oportunidad'),
      empresa: texto(r, 'empresa'),
      cliente: texto(r, 'cliente'),
      region: texto(r, 'region'),
      vendedor: texto(r, 'vendedor'),
      tipo: texto(r, 'tipo'),
      etapa: texto(r, 'etapa'),
      estado,
      monto,
      fechaCreacion: fechas[0]!,
      fechaCierre: fechas[1]!,
      fechaCierreEstimada: fechas[2]!,
      dias: aNumero(get(r, 'dias')),
      calidad: texto(r, 'calidad') || null,
    });
  });

  return {
    hoja,
    hojas: wb.SheetNames,
    headers,
    columnas,
    faltantes,
    filas,
    descartadas,
    estadosDesconocidos: [...desconocidos].map(([valor, n]) => ({ valor, filas: n })),
    montoVacio,
    fechaInvalida,
  };
}

/** Atajo para datos binarios (tests y navegador). */
export function leerExcel(data: ArrayBuffer | Uint8Array, opciones?: OpcionesLectura): ResultadoLectura {
  return leerLibro(abrirLibro(data), opciones);
}

export function validarArchivo(file: File): string | null {
  const nombre = file.name.toLowerCase();
  if (!['.xlsx', '.xls', '.csv'].some(ext => nombre.endsWith(ext))) {
    return 'El archivo debe ser .xlsx, .xls o .csv.';
  }
  if (file.size > MAX_BYTES) return 'El archivo no debe superar 10 MB.';
  if (file.size === 0) return 'El archivo está vacío.';
  return null;
}
