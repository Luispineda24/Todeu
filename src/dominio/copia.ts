import type { Ajustes, Division, Pago } from './tipos';

export const VERSION_COPIA = 2;

export interface Copia {
  version: number;
  pagos: Pago[];
  divisiones: Division[];
  ajustes: Ajustes;
}

/** La copia la hizo una versión más nueva de la app: no se toca para no dañarla. */
export class CopiaMasNueva extends Error {}

export function leerCopia(datos: unknown): Copia {
  const c = datos as Partial<Copia> | null;
  if (!c || typeof c.version !== 'number' || !Array.isArray(c.pagos) || !Array.isArray(c.divisiones) || !c.ajustes) {
    throw new Error('La copia no se puede leer');
  }
  if (c.version > VERSION_COPIA) throw new CopiaMasNueva();
  // Las copias de la versión 1 no tenían acuerdos.
  return { ...c, pagos: c.pagos.map((p) => ({ ...p, acuerdo: p.acuerdo ?? null })) } as Copia;
}

export function estaVacia(c: Copia): boolean {
  return c.pagos.length === 0 && c.divisiones.length === 0;
}

/**
 * Une lo de este celular con lo de la nube sin perder nada. Si el mismo pago
 * está en los dos, gana el que ya se pagó; si no, el de este celular.
 */
export function juntar(local: Copia, remota: Copia): Copia {
  const pagos = new Map(local.pagos.map((p) => [p.id, p]));
  // Dos celulares pudieron crear cada uno el mes siguiente del mismo pago.
  const origenes = new Set(local.pagos.map((p) => p.origen).filter(Boolean));
  for (const p of remota.pagos) {
    const mio = pagos.get(p.id);
    if (mio ? !mio.pagadoEn && p.pagadoEn : !p.origen || !origenes.has(p.origen)) pagos.set(p.id, p);
  }

  const divisiones = new Map(local.divisiones.map((d) => [d.id, d]));
  for (const d of remota.divisiones) {
    const mia = divisiones.get(d.id);
    divisiones.set(d.id, mia ? {
      ...mia,
      partes: mia.partes.map((p) => {
        const otra = d.partes.find((q) => q.id === p.id);
        return {
          ...p,
          pagadaEn: p.pagadaEn ?? otra?.pagadaEn ?? null,
          avisadaEn: p.avisadaEn ?? otra?.avisadaEn ?? null,
        };
      }),
    } : d);
  }

  return {
    version: VERSION_COPIA,
    pagos: [...pagos.values()],
    divisiones: [...divisiones.values()],
    ajustes: estaVacia(local) ? remota.ajustes : local.ajustes,
  };
}
