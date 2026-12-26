import { es, type Clave, type Textos } from './es';

export type Idioma = 'es';

const idiomas: Record<Idioma, Textos> = { es };

let actual: Idioma = 'es';

export function usarIdioma(idioma: Idioma) {
  actual = idioma;
}

/** t('variosPagos', { n: 3 }) → "3 pagos" */
export function t(clave: Clave, datos: Record<string, string | number> = {}): string {
  return idiomas[actual][clave].replace(/\{(\w+)\}/g, (todo, nombre: string) =>
    nombre in datos ? String(datos[nombre]) : todo,
  );
}

export type { Clave };
