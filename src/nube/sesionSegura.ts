import * as SecureStore from 'expo-secure-store';

// Keychain en iPhone y Keystore en Android. Cada valor admite unos 2 KB y la
// sesión pesa más, así que se guarda en partes.
const TAMANO = 1800;
const parte = (clave: string, i: number) => `${clave}.${i}`;

async function cuantas(clave: string): Promise<number> {
  return Number(await SecureStore.getItemAsync(clave)) || 0;
}

export const sesionSegura = {
  async getItem(clave: string): Promise<string | null> {
    const total = await cuantas(clave);
    if (!total) return null;
    const partes = await Promise.all(
      Array.from({ length: total }, (_, i) => SecureStore.getItemAsync(parte(clave, i))),
    );
    // Si falta una parte la sesión no sirve: se pide entrar de nuevo.
    return partes.some((p) => p === null) ? null : partes.join('');
  },

  async setItem(clave: string, valor: string): Promise<void> {
    const antes = await cuantas(clave);
    const total = Math.ceil(valor.length / TAMANO);
    // Mientras se escribe no hay sesión válida, en vez de una mezcla de dos.
    await SecureStore.deleteItemAsync(clave);
    for (let i = 0; i < total; i++) {
      await SecureStore.setItemAsync(parte(clave, i), valor.slice(i * TAMANO, (i + 1) * TAMANO));
    }
    for (let i = total; i < antes; i++) await SecureStore.deleteItemAsync(parte(clave, i));
    await SecureStore.setItemAsync(clave, String(total));
  },

  async removeItem(clave: string): Promise<void> {
    const total = await cuantas(clave);
    await SecureStore.deleteItemAsync(clave);
    for (let i = 0; i < total; i++) await SecureStore.deleteItemAsync(parte(clave, i));
  },
};
