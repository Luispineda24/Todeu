import { StyleSheet, Text, View } from 'react-native';

import { t } from '../idioma';

/**
 * Se muestra si una pantalla falla. No usa el tema ni la base de datos: el error
 * pudo venir de ahí.
 */
export function ErrorPantalla({ error, retry }: { error: Error; retry(): Promise<void> }) {
  console.error(error);
  return (
    <View style={s.pantalla}>
      <Text style={s.titulo}>{t('errorPantalla')}</Text>
      <Text style={s.texto}>{t('errorAbrirDetalle')}</Text>
      <Text accessibilityRole="button" onPress={() => void retry()} style={s.boton}>
        {t('reintentar')}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: '#ffffff' },
  titulo: { fontSize: 24, fontWeight: '800', color: '#14183a' },
  texto: { fontSize: 16, lineHeight: 22, color: '#14183a' },
  boton: {
    padding: 16,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1f3dd6',
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
});
