import { Alert, Linking } from 'react-native';

import { t } from '../idioma';

/** Abre WhatsApp con el mensaje escrito. La persona elige el contacto y lo envía. */
export async function abrirWhatsApp(mensaje: string): Promise<boolean> {
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(mensaje)}`);
    return true;
  } catch {
    Alert.alert(t('noAbrioWhatsApp'));
    return false;
  }
}
