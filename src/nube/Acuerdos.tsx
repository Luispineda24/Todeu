import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import { useDatos } from '../datos/Proveedor';
import type { Acuerdo, Terminos } from '../dominio/acuerdo';
import { acuerdosDe, type NuevoAcuerdo } from './apiAcuerdos';
import { supabase } from './cliente';
import { useCuenta } from './Cuenta';

const pagina = process.env.EXPO_PUBLIC_ENLACE_WEB?.replace(/\/+$/, '');
const api = supabase && pagina ? acuerdosDe(supabase) : null;

interface DatosAcuerdos {
  /** false si falta configurar Supabase o la página web. */
  disponible: boolean;
  acuerdos: Acuerdo[];
  actualizar(): Promise<void>;
  crear(nuevo: NuevoAcuerdo): Promise<Acuerdo>;
  responder(acuerdo: Acuerdo, terminos: Terminos | null): Promise<void>;
  cancelar(acuerdo: Acuerdo): Promise<void>;
  enlace(acuerdo: Acuerdo): string;
}

const Contexto = createContext<DatosAcuerdos | null>(null);

export function useAcuerdos(): DatosAcuerdos {
  const datos = useContext(Contexto);
  if (!datos) throw new Error('useAcuerdos necesita estar dentro de ProveedorAcuerdos');
  return datos;
}

export function ProveedorAcuerdos({ children }: { children: ReactNode }) {
  const { estado, enFila, recargar } = useDatos();
  const { usuario } = useCuenta();
  const [acuerdos, setAcuerdos] = useState<Acuerdo[]>([]);
  const id = usuario?.id;
  const activo = id !== undefined && estado === 'listo';

  /** Lleva al calendario lo que ya se acordó. Repetirlo no cambia nada. */
  const aplicar = useCallback(
    async (lista: Acuerdo[]) => {
      const aceptados = lista.filter((a) => a.estado === 'aceptado');
      const cambios = await enFila(async (r) => {
        let n = 0;
        for (const a of aceptados) if (await r.aplicarAcuerdo(a, new Date())) n++;
        return n;
      });
      if (cambios) await recargar();
    },
    [enFila, recargar],
  );

  const actualizar = useCallback(async () => {
    if (!api || !activo) return;
    const lista = await api.listar();
    setAcuerdos(lista);
    await aplicar(lista);
  }, [activo, aplicar]);

  useEffect(() => {
    if (!activo) {
      setAcuerdos([]);
      return;
    }
    const leer = () => void actualizar().catch((e) => console.warn('Acuerdos sin actualizar', e));
    leer();
    const s = AppState.addEventListener('change', (e) => e === 'active' && leer());
    return () => s.remove();
  }, [activo, actualizar]);

  const valor = useMemo<DatosAcuerdos>(() => {
    const poner = (a: Acuerdo) => setAcuerdos((lista) => [...lista.filter((x) => x.id !== a.id), a]);
    const conApi = () => {
      if (!api) throw new Error('Falta configurar los acuerdos');
      return api;
    };
    return {
      disponible: api !== null,
      acuerdos,
      actualizar,
      crear: async (nuevo) => {
        const a = await conApi().crear(nuevo);
        poner(a);
        return a;
      },
      responder: async (acuerdo, terminos) => {
        try {
          const a = await conApi().responder(acuerdo, terminos);
          poner(a);
          await aplicar([a]);
        } catch (error) {
          // Casi siempre es que la otra persona ya cambió algo: se muestra lo nuevo.
          await actualizar().catch(() => {});
          throw error;
        }
      },
      cancelar: async (acuerdo) => {
        await conApi().cancelar(acuerdo.id);
        await actualizar();
      },
      // Lo que va después de # no llega a los registros del servidor de la página.
      enlace: (a) => `${pagina}/#${a.token}`,
    };
  }, [acuerdos, actualizar, aplicar]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
