import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Remoto } from './respaldo';
import { sesionSegura } from './sesionSegura';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export type Entrada = 'correo' | 'celular' | 'google' | 'apple';
const pedidas = (process.env.EXPO_PUBLIC_ENTRADAS ?? 'correo').split(',').map((x) => x.trim());

/** Solo se muestran las formas de entrar que ya están configuradas en Supabase. */
export const ENTRADAS = (['google', 'apple', 'correo', 'celular'] as const).filter((e) => pedidas.includes(e));

/** null si falta el archivo .env: la app funciona igual, sin cuentas. */
export const supabase: SupabaseClient | null =
  url && clave
    ? createClient(url, clave, {
        auth: {
          storage: sesionSegura,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      })
    : null;

AppState.addEventListener('change', (estado) => {
  if (estado === 'active') void supabase?.auth.startAutoRefresh();
  else void supabase?.auth.stopAutoRefresh();
});

export function remotoDe(cliente: SupabaseClient): Remoto {
  return {
    async leer() {
      const { data, error } = await cliente.from('respaldos').select('datos, revision').maybeSingle();
      if (error) throw error;
      return data;
    },
    async guardar(datos, revision) {
      const { data, error } = await cliente.rpc('guardar_respaldo', { p_datos: datos, p_revision: revision });
      if (error) throw error;
      return data;
    },
  };
}
