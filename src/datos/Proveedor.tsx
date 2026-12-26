import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import { planearAvisos } from '../dominio/avisos';
import { enPesos } from '../dominio/dinero';
import { aFecha } from '../dominio/fechas';
import {
  AJUSTES_INICIALES,
  type Ajustes,
  type DatosDivision,
  type DatosPago,
  type Division,
  type Fecha,
  type Pago,
  type Tasa,
} from '../dominio/tipos';
import { abrirRepositorio } from './base';
import { consultarPermiso, pedirPermiso, programarAvisos } from './notificaciones';
import type { Repositorio } from './repositorio';
import { consultarTrm } from './trm';

interface Datos {
  estado: 'cargando' | 'listo' | 'error';
  reintentar(): void;
  hoy: Fecha;
  pagos: Pago[];
  divisiones: Division[];
  ajustes: Ajustes;
  tasa: Tasa | null;
  crear(datos: DatosPago): Promise<void>;
  editar(pago: Pago, datos: DatosPago): Promise<void>;
  pagar(pago: Pago): Promise<void>;
  deshacer(id: string): Promise<void>;
  corregir(id: string, pesos: number | null): Promise<void>;
  posponer(id: string, fecha: Fecha | null): Promise<void>;
  borrar(id: string): Promise<void>;
  crearDivision(datos: DatosDivision): Promise<string>;
  marcarParte(id: string, pagada: boolean): Promise<void>;
  marcarAvisada(id: string): Promise<void>;
  borrarDivision(id: string): Promise<void>;
  borrarTodo(): Promise<void>;
  cambiarAjustes(cambios: Partial<Ajustes>): Promise<void>;
  /** Trabaja con la base sin que otro cambio se cruce en la mitad. */
  enFila<T>(tarea: (repo: Repositorio) => Promise<T>): Promise<T>;
  recargar(): Promise<void>;
}

const Contexto = createContext<Datos | null>(null);

export function useDatos(): Datos {
  const datos = useContext(Contexto);
  if (!datos) throw new Error('useDatos necesita estar dentro de Proveedor');
  return datos;
}

export function Proveedor({ children }: { children: ReactNode }) {
  const repo = useRef<Repositorio | null>(null);
  const [estado, setEstado] = useState<Datos['estado']>('cargando');
  const [hoy, setHoy] = useState(() => aFecha(new Date()));
  const [regresos, setRegresos] = useState(0);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [divisiones, setDivisiones] = useState<Division[]>([]);
  const [ajustes, setAjustes] = useState(AJUSTES_INICIALES);
  const [tasa, setTasa] = useState<Tasa | null>(null);

  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const enFila = useCallback(<T,>(tarea: (r: Repositorio) => Promise<T>): Promise<T> => {
    const turno = fila.current.then(() => {
      if (!repo.current) throw new Error('La base aún no está lista');
      return tarea(repo.current);
    });
    fila.current = turno.catch(() => {});
    return turno;
  }, []);

  /** Muestra lo que haya en la base. Si nada cambió no se vuelve a dibujar. */
  const recargar = useCallback(async () => {
    const nuevo = await enFila((r) => r.copia());
    const siCambio = <T,>(valor: T) => (antes: T) =>
      JSON.stringify(antes) === JSON.stringify(valor) ? antes : valor;
    setPagos(siCambio(nuevo.pagos));
    setDivisiones(siCambio(nuevo.divisiones));
    setAjustes(siCambio(nuevo.ajustes));
  }, [enFila]);

  const cargar = useCallback(async () => {
    setEstado('cargando');
    try {
      repo.current ??= await abrirRepositorio();
      const [lista, divididas, guardado] = await Promise.all([
        repo.current.pagos(),
        repo.current.divisiones(),
        repo.current.ajustes(),
      ]);
      setPagos(lista);
      setDivisiones(divididas);
      setAjustes(guardado.ajustes);
      setTasa(guardado.tasa);
      setEstado('listo');
    } catch (error) {
      console.error(error);
      setEstado('error');
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Al volver a la app puede ser otro día o haber cambiado el permiso de avisos.
  useEffect(() => {
    const s = AppState.addEventListener('change', (nuevo) => {
      if (nuevo !== 'active') return;
      setHoy(aFecha(new Date()));
      setRegresos((n) => n + 1);
    });
    return () => s.remove();
  }, []);

  useEffect(() => {
    if (estado !== 'listo') return;
    let vigente = true;
    void consultarTrm(hoy).then((nueva) => {
      if (!nueva || !vigente) return;
      setTasa(nueva);
      enFila((r) => r.guardarTasa(nueva)).catch(console.warn);
    });
    return () => {
      vigente = false;
    };
  }, [estado, hoy, enFila]);

  useEffect(() => {
    if (estado === 'listo') void programarAvisos(planearAvisos(pagos, ajustes, new Date()));
  }, [estado, hoy, regresos, pagos, ajustes]);

  const valor = useMemo<Datos>(() => {
    const cambiar = async (tarea: (r: Repositorio) => Promise<unknown>) => {
      setPagos(
        await enFila(async (r) => {
          await tarea(r);
          return r.pagos();
        }),
      );
    };
    const cambiarDivision = async <T,>(tarea: (r: Repositorio) => Promise<T>): Promise<T> => {
      const [resultado, lista] = await enFila(async (r) => [await tarea(r), await r.divisiones()] as const);
      setDivisiones(lista);
      return resultado;
    };
    return {
      estado, hoy, pagos, divisiones, ajustes, tasa, enFila, recargar,
      reintentar: () => void cargar(),
      crear: async (datos) => {
        // Se pide permiso al anotar algo, cuando ya se entiende para qué sirve.
        if (ajustes.avisos && (await consultarPermiso()) === 'sin-preguntar') await pedirPermiso();
        await cambiar((r) => r.crear(datos, new Date()));
      },
      editar: (pago, datos) => cambiar((r) => r.editar(pago, datos)),
      pagar: (pago) => cambiar((r) => r.pagar(pago, enPesos(pago, tasa), new Date())),
      deshacer: (id) => cambiar((r) => r.deshacerPago(id)),
      corregir: (id, pesos) => cambiar((r) => r.corregirPagado(id, pesos)),
      posponer: (id, fecha) => cambiar((r) => r.posponer(id, fecha)),
      borrar: (id) => cambiar((r) => r.borrar(id)),
      crearDivision: (datos) => cambiarDivision((r) => r.crearDivision(datos, new Date())),
      marcarParte: (id, pagada) => cambiarDivision((r) => r.marcarParte(id, pagada ? new Date() : null)),
      marcarAvisada: (id) => cambiarDivision((r) => r.marcarAvisada(id, new Date())),
      borrarDivision: (id) => cambiarDivision((r) => r.borrarDivision(id)),
      borrarTodo: async () => {
        await cambiar((r) => r.borrarTodo());
        setDivisiones([]);
        setAjustes((a) => ({ ...a, saldo: null }));
      },
      cambiarAjustes: async (cambios) => {
        await enFila((r) => r.guardarAjustes(cambios));
        setAjustes((a) => ({ ...a, ...cambios }));
      },
    };
  }, [estado, hoy, pagos, divisiones, ajustes, tasa, cargar, enFila, recargar]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
