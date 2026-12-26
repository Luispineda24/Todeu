import { Platform } from 'react-native';

import type { Aviso } from '../dominio/avisos';
import { t } from '../idioma';

const CANAL = 'recordatorios';

// Se carga al usarlo: si el entorno no admite avisos, la app sigue funcionando.
const modulo = () => import('expo-notifications');

export type Permiso = 'si' | 'no' | 'sin-preguntar';

export async function consultarPermiso(): Promise<Permiso> {
  try {
    const N = await modulo();
    const p = await N.getPermissionsAsync();
    return p.granted ? 'si' : p.canAskAgain ? 'sin-preguntar' : 'no';
  } catch {
    return 'no';
  }
}

export async function pedirPermiso(): Promise<Permiso> {
  try {
    const N = await modulo();
    await crearCanal();
    const p = await N.requestPermissionsAsync();
    return p.granted ? 'si' : p.canAskAgain ? 'sin-preguntar' : 'no';
  } catch {
    return 'no';
  }
}

async function crearCanal() {
  if (Platform.OS !== 'android') return;
  const N = await modulo();
  await N.setNotificationChannelAsync(CANAL, {
    name: t('canalAvisos'),
    importance: N.AndroidImportance.HIGH,
  });
}

let enCurso: Promise<void> = Promise.resolve();

/** Reemplaza todos los avisos programados. Las llamadas van en fila, nunca a la vez. */
export function programarAvisos(avisos: Aviso[]): Promise<void> {
  enCurso = enCurso.then(async () => {
    try {
      if ((await consultarPermiso()) !== 'si') return;
      const N = await modulo();
      await crearCanal();
      await N.cancelAllScheduledNotificationsAsync();
      for (const a of avisos) {
        await N.scheduleNotificationAsync({
          content: { title: a.titulo, body: a.texto, data: { pagoId: a.pagoId } },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: a.cuando,
            channelId: CANAL,
          },
        });
      }
    } catch (error) {
      console.warn('No se programaron los avisos', error);
    }
  });
  return enCurso;
}

/** Llama a `abrir` cuando la persona toca un aviso, también si la app estaba cerrada. */
export function escucharAvisos(abrir: (pagoId: string | null) => void): () => void {
  let quitar = () => {};
  let activo = true;
  modulo()
    .then(async (N) => {
      const leer = (r: Awaited<ReturnType<typeof N.getLastNotificationResponseAsync>>) => {
        if (!r) return;
        const id = r.notification.request.content.data?.pagoId;
        abrir(typeof id === 'string' ? id : null);
      };
      const inicial = await N.getLastNotificationResponseAsync();
      if (!activo) return;
      if (inicial) {
        leer(inicial);
        await N.clearLastNotificationResponseAsync();
      }
      if (!activo) return;
      const s = N.addNotificationResponseReceivedListener(leer);
      quitar = () => s.remove();
    })
    .catch(() => {});
  return () => {
    activo = false;
    quitar();
  };
}
