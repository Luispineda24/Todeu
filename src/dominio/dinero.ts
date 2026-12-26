import type { Moneda, Pago, Tasa } from './tipos';

const puntos = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function formatoCop(pesos: number): string {
  return `${pesos < 0 ? '−' : ''}$${puntos(Math.abs(Math.round(pesos)))}`;
}

export function formatoUsd(centavos: number): string {
  return `US$${puntos(Math.floor(centavos / 100))},${String(centavos % 100).padStart(2, '0')}`;
}

export function formatoTasa(valor: number): string {
  const [entero, decimales] = valor.toFixed(2).split('.');
  return `$${puntos(Number(entero))},${decimales}`;
}

export function formatoMonto(monto: number, moneda: Moneda): string {
  return moneda === 'USD' ? formatoUsd(monto) : formatoCop(monto);
}

/** Aproximado a la centena: mostrar pesos exactos daría una precisión falsa. */
export function usdACop(centavos: number, trm: number): number {
  return Math.round((centavos * trm) / 10000) * 100;
}

/** Valor en pesos para sumar, o null si no se conoce. */
export function enPesos(pago: Pick<Pago, 'monto' | 'moneda'>, tasa: Tasa | null): number | null {
  if (pago.monto === null) return null;
  if (pago.moneda === 'COP') return pago.monto;
  return tasa ? usdACop(pago.monto, tasa.valor) : null;
}

/** Lo que se ve en el campo mientras la persona escribe. */
export function limpiarEntrada(texto: string, moneda: Moneda): string {
  if (moneda === 'COP') {
    const cifras = texto.replace(/\D/g, '').slice(0, 11);
    return cifras ? puntos(Number(cifras)) : '';
  }
  const [entero = '', ...resto] = texto.replace(/\./g, ',').replace(/[^\d,]/g, '').split(',');
  const base = entero.slice(0, 7);
  return resto.length ? `${base || '0'},${resto.join('').slice(0, 2)}` : base;
}

/** Texto del campo → pesos o centavos. Vacío o cero = null. */
export function leerEntrada(texto: string, moneda: Moneda): number | null {
  if (moneda === 'COP') return Number(texto.replace(/\D/g, '')) || null;
  const [entero = '', decimales = ''] = texto.split(',');
  return Number(entero || 0) * 100 + Number(decimales.padEnd(2, '0').slice(0, 2)) || null;
}

/** Monto guardado → texto para editarlo. */
export function aEntrada(monto: number | null, moneda: Moneda): string {
  if (monto === null) return '';
  return formatoMonto(monto, moneda).replace(/^US\$|^\$/, '').replace(/\.(?=\d{3})/g, moneda === 'USD' ? '' : '.');
}
