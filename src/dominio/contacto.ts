/** Celular en formato internacional. Diez cifras que empiezan por 3 son de Colombia. */
export function normalizarCelular(texto: string): string | null {
  const limpio = texto.replace(/[\s().-]/g, '');
  if (/^3\d{9}$/.test(limpio)) return `+57${limpio}`;
  if (/^573\d{9}$/.test(limpio)) return `+${limpio}`;
  return /^\+[1-9]\d{7,14}$/.test(limpio) ? limpio : null;
}

export function normalizarCorreo(texto: string): string | null {
  const limpio = texto.trim().toLowerCase();
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(limpio) ? limpio : null;
}
