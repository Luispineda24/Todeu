import { aFecha, mismoMes } from './fechas';
import type { Division, Fecha } from './tipos';

/** Partes iguales en pesos enteros. Lo que sobra al redondear lo asume quien pagó. */
export function partesIguales(total: number, personas: number): { mia: number; cada: number } {
  const cada = Math.floor(total / (personas + 1));
  return { mia: total - cada * personas, cada };
}

export function miParte(d: Division): number {
  return d.total - d.partes.reduce((s, p) => s + p.monto, 0);
}

export function faltaPorCobrar(d: Division): number {
  return d.partes.reduce((s, p) => s + (p.pagadaEn ? 0 : p.monto), 0);
}

export interface GruposDivision {
  teDeben: Division[];
  /** Ya pagadas por todos, pero de este mes: explican parte de lo gastado. */
  saldadas: Division[];
}

export function agruparDivisiones(divisiones: Division[], hoy: Fecha): GruposDivision {
  const recientes = [...divisiones].sort((a, b) => b.creadaEn.localeCompare(a.creadaEn));
  return {
    teDeben: recientes.filter((d) => faltaPorCobrar(d) > 0),
    saldadas: recientes.filter(
      (d) => faltaPorCobrar(d) === 0 && mismoMes(aFecha(new Date(d.creadaEn)), hoy),
    ),
  };
}
