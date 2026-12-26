/**
 * Deja la dirección lista para abrir. Solo acepta páginas web: un enlace con
 * otro esquema (javascript:, tel:…) devuelve null. Vacío devuelve ''.
 */
export function normalizarEnlace(texto: string): string | null {
  const limpio = texto.trim();
  if (!limpio) return '';
  const conEsquema = /^[a-z][a-z\d+.-]*:/i.test(limpio) && !/^[^/:]+:\d/.test(limpio)
    ? limpio
    : `https://${limpio}`;
  return /^https?:\/\/[^\s/?#.]+(\.[^\s/?#.]+)+([/?#]\S*)?$/i.test(conEsquema) ? conEsquema : null;
}
