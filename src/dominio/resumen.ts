import { enPesos } from './dinero';
import { miParte } from './division';
import { aFecha, finDeMes, mismoMes } from './fechas';
import type { Ajustes, Division, Fecha, Pago, Tasa } from './tipos';

export interface Grupos {
  vencidos: Pago[];
  esteMes: Pago[];
  sinFecha: Pago[];
  despues: Pago[];
  pagados: Pago[];
}

/** Reparte los pagos en las secciones de Inicio, en orden de urgencia. */
export function agrupar(pagos: Pago[], hoy: Fecha): Grupos {
  const g: Grupos = { vencidos: [], esteMes: [], sinFecha: [], despues: [], pagados: [] };
  const fin = finDeMes(hoy);
  for (const p of pagos) {
    if (p.pagadoEn) {
      if (mismoMes(aFecha(new Date(p.pagadoEn)), hoy)) g.pagados.push(p);
    } else if (!p.vence) g.sinFecha.push(p);
    else if (p.vence < hoy) g.vencidos.push(p);
    else if (p.vence <= fin) g.esteMes.push(p);
    else g.despues.push(p);
  }
  const porFecha = (a: Pago, b: Pago) =>
    (a.vence ?? '').localeCompare(b.vence ?? '') || a.creadoEn.localeCompare(b.creadoEn);
  g.vencidos.sort(porFecha);
  g.esteMes.sort(porFecha);
  g.sinFecha.sort(porFecha);
  g.despues.sort(porFecha);
  g.pagados.sort((a, b) => (b.pagadoEn ?? '').localeCompare(a.pagadoEn ?? ''));
  return g;
}

export interface Resumen {
  gastado: number;
  porPagar: number;
  sinValor: number;
  /** null cuando la persona no ha puesto su saldo. */
  libre: number | null;
}

export function resumir(
  pagos: Pago[],
  hoy: Fecha,
  tasa: Tasa | null,
  saldo: Ajustes['saldo'],
  divisiones: Division[] = [],
): Resumen {
  const g = agrupar(pagos, hoy);
  // Lo de los próximos meses no cuenta: aún no le toca a la plata de este mes.
  const pendientes = [...g.vencidos, ...g.esteMes, ...g.sinFecha];
  const valores = pendientes.map((p) => enPesos(p, tasa));
  const porPagar = valores.reduce<number>((s, v) => s + (v ?? 0), 0);
  const sumar = (lista: Pago[]) => lista.reduce((s, p) => s + (p.pagadoCop ?? 0), 0);

  let libre: number | null = null;
  if (saldo) {
    const despues = pagos.filter((p) => p.pagadoEn && p.pagadoEn > saldo.momento);
    // De un gasto dividido salió el total; vuelve a medida que cada uno paga.
    const divididas = divisiones.reduce((s, d) => {
      const salio = d.creadaEn > saldo.momento ? d.total : 0;
      const volvio = d.partes.reduce(
        (v, p) => v + (p.pagadaEn && p.pagadaEn > saldo.momento ? p.monto : 0),
        0,
      );
      return s + salio - volvio;
    }, 0);
    libre = saldo.valor - sumar(despues) - divididas - porPagar;
  }
  // Como gasto propio solo cuenta mi parte, no lo que me van a devolver.
  const misPartes = divisiones
    .filter((d) => mismoMes(aFecha(new Date(d.creadaEn)), hoy))
    .reduce((s, d) => s + miParte(d), 0);
  return {
    gastado: sumar(g.pagados) + misPartes,
    porPagar,
    sinValor: valores.filter((v) => v === null).length,
    libre,
  };
}
