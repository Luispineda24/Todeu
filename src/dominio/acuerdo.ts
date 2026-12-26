import { mesSiguiente, sumarDias } from './fechas';
import type { Fecha } from './tipos';

export const FRECUENCIAS = ['semanal', 'quincenal', 'mensual'] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];
export const MAXIMO_CUOTAS = 24;

export interface Terminos {
  monto: number;
  cuotas: number;
  frecuencia: Frecuencia;
  primera: Fecha;
}

export interface Acuerdo {
  id: string;
  token: string;
  pagoId: string;
  nombre: string;
  para: string;
  monto: number | null;
  cuotas: number;
  frecuencia: Frecuencia;
  primera: Fecha | null;
  estado: 'abierto' | 'aceptado' | 'cancelado';
  turno: 'creador' | 'otro';
  revision: number;
}

export function terminosDe(a: Acuerdo): Terminos | null {
  if (a.monto === null || a.primera === null) return null;
  return { monto: a.monto, cuotas: a.cuotas, frecuencia: a.frecuencia, primera: a.primera };
}

/** Fecha y valor de cada cuota. Lo que sobra al dividir va en la última. */
export function planCuotas({ monto, cuotas, primera, frecuencia }: Terminos): { fecha: Fecha; monto: number }[] {
  const ancla = Number(primera.slice(8));
  const cada = Math.floor(monto / cuotas);
  const plan: { fecha: Fecha; monto: number }[] = [];
  let fecha = primera;
  for (let i = 0; i < cuotas; i++) {
    plan.push({ fecha, monto: i === cuotas - 1 ? monto - cada * (cuotas - 1) : cada });
    fecha = frecuencia === 'mensual' ? mesSiguiente(fecha, ancla) : sumarDias(fecha, frecuencia === 'semanal' ? 7 : 15);
  }
  return plan;
}
