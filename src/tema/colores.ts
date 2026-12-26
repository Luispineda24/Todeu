/**
 * Cada color tiene un solo significado:
 * accion = tocar para hacer algo · pendiente = falta definir ·
 * pagado = ya está pagado o te deben · seleccion = lo que está elegido.
 */
export interface Colores {
  fondo: string;
  texto: string;
  textoSuave: string;
  linea: string;
  suave: string;
  accion: string;
  sobreAccion: string;
  enlace: string;
  seleccion: string;
  sobreSeleccion: string;
  pendiente: string;
  pendienteSuave: string;
  sobrePendiente: string;
  pagado: string;
  sobrePagado: string;
  vencido: string;
  cabecera: string;
  sobreCabecera: string;
  cabeceraOscura: string;
}

export const claro: Colores = {
  fondo: '#ffffff',
  texto: '#14183a',
  textoSuave: '#4a4e6b',
  linea: '#e3e5f0',
  suave: '#eceef7',
  accion: '#1f3dd6',
  sobreAccion: '#ffffff',
  enlace: '#1f3dd6',
  seleccion: '#14183a',
  sobreSeleccion: '#ffffff',
  pendiente: '#ffe15a',
  pendienteSuave: '#fff4c2',
  sobrePendiente: '#14183a',
  pagado: '#0b7a55',
  sobrePagado: '#ffffff',
  vencido: '#b3261e',
  cabecera: '#1f3dd6',
  sobreCabecera: '#ffffff',
  cabeceraOscura: '#14183a',
};

export const oscuro: Colores = {
  fondo: '#10132b',
  texto: '#f3f4fb',
  textoSuave: '#b4b8d4',
  linea: '#2b3056',
  suave: '#232849',
  accion: '#3f5cf0',
  sobreAccion: '#ffffff',
  enlace: '#a3b2ff',
  seleccion: '#f3f4fb',
  sobreSeleccion: '#14183a',
  pendiente: '#ffe15a',
  pendienteSuave: '#3b3515',
  sobrePendiente: '#14183a',
  pagado: '#5fd6a8',
  sobrePagado: '#0c2b20',
  vencido: '#ffb0a8',
  cabecera: '#1c2f9e',
  sobreCabecera: '#ffffff',
  cabeceraOscura: '#1b2047',
};
