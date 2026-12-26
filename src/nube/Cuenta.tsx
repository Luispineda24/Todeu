import type { User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import { useDatos } from '../datos/Proveedor';
import { CopiaMasNueva } from '../dominio/copia';
import { remotoDe, supabase } from './cliente';
import { respaldar } from './respaldo';

export type EstadoCopia = 'esperando' | 'guardando' | 'listo' | 'pendiente' | 'otra-cuenta' | 'app-vieja';
export type Via = 'correo' | 'celular';

interface DatosCuenta {
  /** false si el proyecto no tiene Supabase configurado. */
  disponible: boolean;
  usuario: User | null;
  copia: EstadoCopia;
  pedirCodigo(via: Via, destino: string): Promise<void>;
  verificarCodigo(via: Via, destino: string, codigo: string): Promise<void>;
  /** Devuelve false si la persona cerró el navegador. */
  entrarCon(proveedor: 'google' | 'apple'): Promise<boolean>;
  respaldarAhora(conOtraCuenta?: 'sumar' | 'reemplazar'): Promise<void>;
  salir(): Promise<void>;
  borrarCuenta(): Promise<void>;
}

const Contexto = createContext<DatosCuenta | null>(null);

export function useCuenta(): DatosCuenta {
  const cuenta = useContext(Contexto);
  if (!cuenta) throw new Error('useCuenta necesita estar dentro de ProveedorCuenta');
  return cuenta;
}

function cliente() {
  if (!supabase) throw new Error('Falta configurar Supabase');
  return supabase;
}

export function ProveedorCuenta({ children }: { children: ReactNode }) {
  const { estado, pagos, divisiones, ajustes, enFila, recargar } = useDatos();
  const [usuario, setUsuario] = useState<User | null>(null);
  const [copia, setCopia] = useState<EstadoCopia>('esperando');
  const actual = useRef<string | null>(null);
  const enCurso = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    // Aquí no se puede llamar a Supabase: solo se anota quién entró.
    const s = supabase?.auth.onAuthStateChange((_evento, sesion) => {
      actual.current = sesion?.user.id ?? null;
      setUsuario(sesion?.user ?? null);
    });
    return () => s?.data.subscription.unsubscribe();
  }, []);

  const respaldarAhora = useCallback(
    (conOtraCuenta?: 'sumar' | 'reemplazar') => {
      const tarea = async () => {
        const cuenta = actual.current;
        if (!cuenta || !supabase) return;
        setCopia('guardando');
        try {
          const resultado = await respaldar(cuenta, remotoDe(supabase), enFila, conOtraCuenta);
          // Pudo salir de la cuenta mientras se guardaba.
          if (actual.current === cuenta) setCopia(resultado);
          await recargar();
        } catch (error) {
          console.warn('Copia pendiente', error);
          setCopia(error instanceof CopiaMasNueva ? 'app-vieja' : 'pendiente');
        }
      };
      enCurso.current = enCurso.current.then(tarea);
      return enCurso.current;
    },
    [enFila, recargar],
  );

  const id = usuario?.id;
  // Espera un momento después de cada cambio para guardar una sola vez.
  useEffect(() => {
    if (!id || estado !== 'listo') return;
    const reloj = setTimeout(() => void respaldarAhora(), 2000);
    return () => clearTimeout(reloj);
  }, [id, estado, pagos, divisiones, ajustes, respaldarAhora]);

  useEffect(() => {
    if (!id || estado !== 'listo') return;
    const s = AppState.addEventListener('change', (e) => e === 'active' && void respaldarAhora());
    return () => s.remove();
  }, [id, estado, respaldarAhora]);

  const valor = useMemo<DatosCuenta>(() => {
    const cerrarSesion = async () => {
      actual.current = null;
      const { error } = await cliente().auth.signOut({ scope: 'local' });
      if (error) throw error;
      setUsuario(null);
      setCopia('esperando');
    };
    return {
      disponible: supabase !== null,
      usuario,
      copia,
      respaldarAhora,
      pedirCodigo: async (via, destino) => {
        const { auth } = cliente();
        // Con sesión abierta se suma a la misma cuenta en vez de crear otra.
        const { error } = usuario
          ? await auth.updateUser(via === 'correo' ? { email: destino } : { phone: destino })
          : await auth.signInWithOtp(via === 'correo' ? { email: destino } : { phone: destino });
        if (error) throw error;
      },
      verificarCodigo: async (via, destino, codigo) => {
        const { data, error } = await cliente().auth.verifyOtp(
          via === 'correo'
            ? { email: destino, token: codigo, type: usuario ? 'email_change' : 'email' }
            : { phone: destino, token: codigo, type: usuario ? 'phone_change' : 'sms' },
        );
        if (error) throw error;
        if (data.user) setUsuario(data.user);
      },
      entrarCon: async (proveedor) => {
        const { auth } = cliente();
        const regreso = Linking.createURL('cuenta');
        const { data, error } = await auth.signInWithOAuth({
          provider: proveedor,
          options: { redirectTo: regreso, skipBrowserRedirect: true },
        });
        if (error) throw error;
        const vuelta = await WebBrowser.openAuthSessionAsync(data.url, regreso);
        if (vuelta.type !== 'success') return false;
        const codigo = Linking.parse(vuelta.url).queryParams?.code;
        if (typeof codigo !== 'string') throw new Error('El proveedor no devolvió un código');
        const sesion = await auth.exchangeCodeForSession(codigo);
        if (sesion.error) throw sesion.error;
        return true;
      },
      salir: async () => {
        // Último intento de guardar; si no hay red, los pagos siguen en el celular.
        if (copia !== 'otra-cuenta') await respaldarAhora();
        await cerrarSesion();
      },
      borrarCuenta: async () => {
        await enCurso.current;
        const { error } = await cliente().rpc('borrar_mi_cuenta');
        if (error) throw error;
        await enFila((r) => r.guardarNube(null));
        await cerrarSesion();
      },
    };
  }, [usuario, copia, respaldarAhora, enFila]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
