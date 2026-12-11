import * as XLSX from 'xlsx';
import type { Oportunidad } from '@/shared/types/oportunidad';

/** Filas tal como se verán en el Excel exportado (encabezados en español). */
export function filasParaExportar(filas: Oportunidad[]): Record<string, string | number | null>[] {
  return filas.map(f => ({
    ID: f.id,
    Oportunidad: f.oportunidad,
    Empresa: f.empresa,
    Faena: f.cliente,
    Región: f.region,
    Vendedor: f.vendedor,
    'Tipo de venta': f.tipo,
    Etapa: f.etapa,
    Estado: f.estado,
    'Monto USD': f.monto,
    'Fecha creación': f.fechaCreacion,
    'Fecha cierre': f.fechaCierre,
    'Fecha cierre estimada': f.fechaCierreEstimada,
    'Días ciclo': f.dias,
    'Calidad del dato': f.calidad,
    Editada: f.editada ? 'Sí' : 'No',
    Revisada: f.revisada ? 'Sí' : 'No',
  }));
}

export function exportarExcel(filas: Oportunidad[], nombreArchivo: string): void {
  const ws = XLSX.utils.json_to_sheet(filasParaExportar(filas));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Oportunidades');
  XLSX.writeFile(wb, nombreArchivo.endsWith('.xlsx') ? nombreArchivo : `${nombreArchivo}.xlsx`);
}
