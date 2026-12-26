import type { Fecha } from './tipos';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const dos = (n: number) => String(n).padStart(2, '0');

export function aFecha(d: Date): Fecha {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Medianoche local; con hora, ese momento del día. */
export function aDate(fecha: Fecha, hora = 0): Date {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d, hora);
}

export function sumarDias(fecha: Fecha, dias: number): Fecha {
  const d = aDate(fecha);
  d.setDate(d.getDate() + dias);
  return aFecha(d);
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(anio, mes + 1, 0).getDate();
}

/** El mismo día del mes siguiente, o el último si ese mes es más corto. */
export function mesSiguiente(fecha: Fecha, diaAncla: number): Fecha {
  const d = aDate(fecha);
  const anio = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
  const mes = (d.getMonth() + 1) % 12;
  return aFecha(new Date(anio, mes, Math.min(diaAncla, diasDelMes(anio, mes))));
}

export function finDeMes(fecha: Fecha): Fecha {
  const d = aDate(fecha);
  return aFecha(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function proximoLunes(fecha: Fecha): Fecha {
  const dia = aDate(fecha).getDay();
  return sumarDias(fecha, ((8 - dia) % 7) || 7);
}

export function mismoMes(a: Fecha, b: Fecha): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function nombreMes(mes: number): string {
  return MESES[mes];
}

/** "sábado 26", o "sábado 2 de enero" si no es el mes actual. */
export function fechaLarga(fecha: Fecha, hoy: Fecha): string {
  const d = aDate(fecha);
  const base = `${DIAS[d.getDay()]} ${d.getDate()}`;
  if (mismoMes(fecha, hoy)) return base;
  const anio = fecha.slice(0, 4) === hoy.slice(0, 4) || fecha > hoy ? '' : ` de ${d.getFullYear()}`;
  return `${base} de ${MESES[d.getMonth()]}${anio}`;
}

/** Para las filas: "Hoy", "Mañana", "Ayer", "Sábado 26". */
export function fechaCorta(fecha: Fecha, hoy: Fecha): string {
  if (fecha === hoy) return 'Hoy';
  if (fecha === sumarDias(hoy, 1)) return 'Mañana';
  if (fecha === sumarDias(hoy, -1)) return 'Ayer';
  return mayuscula(fechaLarga(fecha, hoy));
}

/** Para frases: "vence hoy", "vence mañana", "vence el sábado 26". */
export function fechaEnFrase(fecha: Fecha, hoy: Fecha): string {
  const corta = fechaCorta(fecha, hoy);
  return ['Hoy', 'Mañana', 'Ayer'].includes(corta)
    ? corta.toLowerCase()
    : `el ${fechaLarga(fecha, hoy)}`;
}

export function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function horaTexto(hora: number): string {
  const doce = hora % 12 || 12;
  return `${doce}:00 ${hora < 12 ? 'a. m.' : 'p. m.'}`;
}
