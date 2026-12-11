/**
 * Datos de ejemplo para la demo pública: empresas, faenas y vendedores inventados.
 * Determinista (misma semilla → mismos datos) para que la demo se vea siempre igual.
 */
import type { Estado, Oportunidad } from '@/shared/types/oportunidad';
import { diasEntre } from './fechas';

export interface CorteDemo {
  nombre: string;
  fechaCorte: string;
  filas: Oportunidad[];
}

const EMPRESAS: { empresa: string; faenas: string[] }[] = [
  { empresa: 'Minera Altiplano', faenas: ['Altiplano - Faena Cóndor', 'Altiplano - Faena Vicuña'] },
  { empresa: 'Cobre del Desierto', faenas: ['Cobre del Desierto - Mina Sol', 'Cobre del Desierto - Planta Luna'] },
  { empresa: 'Andes Litio', faenas: ['Andes Litio - Salar Blanco'] },
  { empresa: 'Pacífico Sur Minerales', faenas: ['Pacífico Sur - Puerto Norte', 'Pacífico Sur - Faena Roca Azul'] },
  { empresa: 'Quebrada Alta', faenas: ['Quebrada Alta - Mina Esperanza'] },
];
const REGIONES = ['Antofagasta', 'Atacama', 'Tarapacá', 'Coquimbo', "O'Higgins"];
const VENDEDORES = ['Camila Rojas', 'Diego Fuentes', 'Valentina Soto', 'Matías Herrera', 'Fernanda Lagos'];
const TIPOS = ['Repuestos', 'Servicio técnico', 'Equipos', 'Mantención'];
const PRODUCTOS = ['Bombas', 'Correas', 'Válvulas', 'Revestimientos', 'Chancadores', 'Filtros', 'Motores'];

const PRIMER_CORTE = '2026-10-31';
const SEGUNDO_CORTE = '2026-11-30';
const INICIO = '2024-01-01';
const CANTIDAD = 240;

/** PRNG mulberry32: rápido y suficiente para datos de ejemplo. */
function azar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function minimo(a: string, b: string): string {
  return a < b ? a : b;
}

export function generarDemo(semilla = 2026): CorteDemo[] {
  const r = azar(semilla);
  const elegir = <T,>(lista: readonly T[]): T => lista[Math.floor(r() * lista.length)]!;
  const diasDisponibles = diasEntre(INICIO, PRIMER_CORTE) ?? 0;

  const base = Array.from({ length: CANTIDAD }, (_, i) => {
    const { empresa, faenas } = elegir(EMPRESAS);
    const creacion = sumarDias(INICIO, Math.floor(r() * diasDisponibles));
    const ciclo = 20 + Math.floor(r() * 160);
    const cierre = sumarDias(creacion, ciclo);
    // Monto con cola larga: muchos negocios chicos y pocos grandes (USD)
    const monto = Math.round((8_000 + r() ** 2.4 * 900_000) / 100) * 100;
    return { id: i + 1, empresa, cliente: elegir(faenas), creacion, cierre, monto, ganaria: r() < 0.5, r2: r() };
  });

  const corte = (fechaCorte: string, nombre: string): CorteDemo => ({
    nombre,
    fechaCorte,
    filas: base.map((b, i): Oportunidad => {
      const cerrada = b.cierre <= fechaCorte;
      const estado: Estado = cerrada ? (b.ganaria ? 'Ganada' : 'Perdida') : 'Abierta';
      const fechaCierre = cerrada ? minimo(b.cierre, fechaCorte) : null;
      const rr = azar(semilla + i);
      return {
        id: b.id,
        oportunidad: `${PRODUCTOS[i % PRODUCTOS.length]} ${b.cliente.split(' - ')[1]} ${b.creacion.slice(0, 4)}`,
        empresa: b.empresa,
        cliente: b.cliente,
        region: REGIONES[Math.floor(rr() * REGIONES.length)]!,
        vendedor: VENDEDORES[Math.floor(rr() * VENDEDORES.length)]!,
        tipo: TIPOS[Math.floor(rr() * TIPOS.length)]!,
        etapa: cerrada ? '' : b.r2 < 0.5 ? 'Propuesta' : 'Negociación',
        estado,
        monto: b.monto,
        fechaCreacion: b.creacion,
        fechaCierre,
        fechaCierreEstimada: cerrada ? null : sumarDias(fechaCorte, 15 + Math.floor(b.r2 * 90)),
        dias: fechaCierre ? diasEntre(b.creacion, fechaCierre) : null,
        calidad: null,
      };
    }),
  });

  return [corte(PRIMER_CORTE, 'Ejemplo · octubre 2026'), corte(SEGUNDO_CORTE, 'Ejemplo · noviembre 2026')];
}
