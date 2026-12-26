import { Alert } from 'react-native';

import { t } from '../idioma';

/** Ejecuta un cambio y, si falla, lo dice. Devuelve si salió bien. */
export async function intentar(tarea: () => Promise<unknown>): Promise<boolean> {
  try {
    await tarea();
    return true;
  } catch (error) {
    console.error(error);
    Alert.alert(t('errorGuardar'));
    return false;
  }
}

export function confirmar(titulo: string, detalle: string, accion: string, hacer: () => void) {
  Alert.alert(titulo, detalle, [
    { text: t('cancelar'), style: 'cancel' },
    { text: accion, style: 'destructive', onPress: hacer },
  ]);
}
