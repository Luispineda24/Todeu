import { t } from '../idioma';
import { aDate, aFecha, proximoLunes, sumarDias } from './fechas';
import type { Ajustes, Fecha, Pago } from './tipos';

export interface Aviso {
  cuando: Date;
  titulo: string;
  texto: string;
  pagoId: string | null;
}

/** iOS guarda como máximo 64 avisos programados por app. */
export const MAXIMO_AVISOS = 60;

/**
 * Calcula todos los avisos futuros. Se vuelve a llamar con cada cambio, así
 * que no hay que rastrear avisos viejos uno por uno.
 */
export function planearAvisos(pagos: Pago[], ajustes: Ajustes, ahora: Date): Aviso[] {
  if (!ajustes.avisos) return [];
  const avisos: Aviso[] = [];
  const agregar = (fecha: Fecha, titulo: string, texto: string, pagoId: string | null) => {
    const cuando = aDate(fecha, ajustes.horaAviso);
    if (cuando > ahora) avisos.push({ cuando, titulo, texto, pagoId });
  };

  const pendientes = pagos.filter((p) => !p.pagadoEn);
  for (const p of pendientes) {
    const datos = { nombre: p.nombre };
    if (p.vence) {
      if (ajustes.avisarDiaAntes) {
        agregar(sumarDias(p.vence, -1), t('avisoManana', datos), t('avisoToca'), p.id);
      }
      agregar(p.vence, t('avisoHoy', datos), t('avisoToca'), p.id);
      agregar(sumarDias(p.vence, 1), t('avisoAyer', datos), t('avisoToca'), p.id);
    }
    const yaCubierto =
      p.vence !== null &&
      p.posponerA !== null &&
      p.posponerA >= sumarDias(p.vence, ajustes.avisarDiaAntes ? -1 : 0) &&
      p.posponerA <= sumarDias(p.vence, 1);
    if (p.posponerA && !yaCubierto) {
      agregar(p.posponerA, t('avisoPospuesto', datos), t('avisoToca'), p.id);
    }
  }

  // Lo que no tiene fecha se recuerda junto, una vez por semana, para no molestar.
  const sinFecha = pendientes.filter((p) => !p.vence);
  if (sinFecha.length) {
    const titulo =
      sinFecha.length === 1 ? t('avisoSinFechaUno') : t('avisoSinFechaVarios', { n: sinFecha.length });
    let lunes = proximoLunes(aFecha(ahora));
    for (let i = 0; i < 4; i++, lunes = sumarDias(lunes, 7)) {
      agregar(lunes, titulo, t('avisoSinFechaTexto'), sinFecha.length === 1 ? sinFecha[0].id : null);
    }
  }

  return avisos.sort((a, b) => a.cuando.getTime() - b.cuando.getTime()).slice(0, MAXIMO_AVISOS);
}
