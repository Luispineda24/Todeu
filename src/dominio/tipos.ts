export const CATEGORIAS = ['persona', 'casa', 'carro', 'compras', 'estudio'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export type Moneda = 'COP' | 'USD';

/** Fecha del calendario local, "2026-12-24". Nunca se convierte a UTC. */
export type Fecha = string;

export interface Pago {
  id: string;
  nombre: string;
  categoria: Categoria;
  /** Pesos enteros si es COP, centavos si es USD. null = todavía no se sabe. */
  monto: number | null;
  moneda: Moneda;
  vence: Fecha | null;
  repite: boolean;
  /** Día original del mes: un pago del 31 vuelve al 31 después de febrero. */
  diaAncla: number | null;
  referencia: string;
  enlace: string;
  posponerA: Fecha | null;
  /** Momento exacto del pago en ISO, o null si está pendiente. */
  pagadoEn: string | null;
  /** Lo que costó en pesos. null = pagado sin valor conocido. */
  pagadoCop: number | null;
  /** Pago del mes anterior que creó este. */
  origen: string | null;
  /** Acuerdo que ya definió su valor y su fecha. */
  acuerdo: string | null;
  creadoEn: string;
}

export type DatosPago = Pick<
  Pago,
  'nombre' | 'categoria' | 'monto' | 'moneda' | 'vence' | 'repite' | 'referencia' | 'enlace'
>;

/** Lo que le toca a otra persona en un gasto que pagué yo. */
export interface Parte {
  id: string;
  persona: string;
  monto: number;
  /** Cuándo se abrió WhatsApp para avisarle. */
  avisadaEn: string | null;
  pagadaEn: string | null;
}

/** Gasto que pagué completo y comparto. Mi parte es el total menos las demás. */
export interface Division {
  id: string;
  nombre: string;
  total: number;
  creadaEn: string;
  partes: Parte[];
}

export interface DatosDivision {
  nombre: string;
  total: number;
  partes: { persona: string; monto: number }[];
}

export type Tema = 'sistema' | 'claro' | 'oscuro';

export interface Ajustes {
  tema: Tema;
  idioma: 'es';
  avisos: boolean;
  avisarDiaAntes: boolean;
  horaAviso: number;
  /** Opcional: lo que la persona tenía en ese momento. */
  saldo: { valor: number; momento: string } | null;
  /** Cómo se presenta la persona en los enlaces que envía. */
  miNombre: string;
}

export const AJUSTES_INICIALES: Ajustes = {
  tema: 'sistema',
  idioma: 'es',
  avisos: true,
  avisarDiaAntes: true,
  horaAviso: 8,
  saldo: null,
  miNombre: '',
};

export interface Tasa {
  fecha: Fecha;
  valor: number;
}
