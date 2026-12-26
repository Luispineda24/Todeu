import type { Repositorio } from '../datos/repositorio';
import { estaVacia, juntar, leerCopia } from '../dominio/copia';

export interface Remoto {
  leer(): Promise<{ datos: unknown; revision: number } | null>;
  /** Revisión nueva, o null si otro celular guardó antes. */
  guardar(datos: unknown, revision: number): Promise<number | null>;
}

/** Ejecuta un cambio local sin que otro se cruce en la mitad. */
export type EnFila = <T>(tarea: (repo: Repositorio) => Promise<T>) => Promise<T>;

export type Resultado = 'listo' | 'otra-cuenta';

/**
 * Deja este celular y la nube con lo mismo.
 * `conOtraCuenta` responde qué hacer si aquí hay pagos que venían de otra cuenta.
 */
export async function respaldar(
  cuenta: string,
  remoto: Remoto,
  enFila: EnFila,
  conOtraCuenta?: 'sumar' | 'reemplazar',
): Promise<Resultado> {
  for (let intento = 0; intento < 4; intento++) {
    const { copia, nube } = await enFila(async (r) => ({ copia: await r.copia(), nube: await r.nube() }));
    const esOtra = nube !== null && nube.cuenta !== cuenta;
    if (esOtra && !estaVacia(copia) && !conOtraCuenta) return 'otra-cuenta';

    if (nube?.cuenta === cuenta) {
      const revision = await remoto.guardar(copia, nube.revision);
      if (revision !== null) {
        await enFila((r) => r.guardarNube({ cuenta, revision }));
        return 'listo';
      }
    }

    // Primera vez con esta cuenta, o alguien guardó desde otro celular.
    const guardada = await remoto.leer();
    const remota = guardada && leerCopia(guardada.datos);
    await enFila(async (r) => {
      // Se lee otra vez: pudo cambiar mientras respondía la red.
      const local = await r.copia();
      if (esOtra && conOtraCuenta === 'reemplazar') {
        if (remota) await r.reemplazar(remota);
        else await r.borrarTodo();
      } else if (remota) await r.reemplazar(juntar(local, remota));
      await r.guardarNube({ cuenta, revision: guardada?.revision ?? 0 });
    });
  }
  throw new Error('No se pudo guardar la copia: otro celular está guardando a la vez');
}
