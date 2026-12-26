import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { escucharAvisos } from '../datos/notificaciones';
import { Proveedor, useDatos } from '../datos/Proveedor';
import { t } from '../idioma';
import { ProveedorAcuerdos } from '../nube/Acuerdos';
import { ProveedorCuenta } from '../nube/Cuenta';
import { useTema } from '../tema/useTema';
import { Boton } from '../ui/controles';
import { ErrorPantalla } from '../ui/ErrorPantalla';
import { Texto } from '../ui/Texto';

export { ErrorPantalla as ErrorBoundary };

void SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  // Si la tipografía falla se usa la del celular: no vale la pena bloquear la app.
  const [fuentes, fallo] = useFonts({
    Onest_400Regular,
    Onest_600SemiBold,
    Onest_700Bold,
    Onest_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <Proveedor>
        <ProveedorCuenta>
          <ProveedorAcuerdos>
            <Navegacion fuentesListas={fuentes || fallo !== null} />
          </ProveedorAcuerdos>
        </ProveedorCuenta>
      </Proveedor>
    </SafeAreaProvider>
  );
}

function Navegacion({ fuentesListas }: { fuentesListas: boolean }) {
  const { estado, reintentar } = useDatos();
  const { c } = useTema();
  const router = useRouter();
  const listo = fuentesListas && estado !== 'cargando';

  useEffect(() => {
    if (listo) void SplashScreen.hideAsync();
  }, [listo]);

  useEffect(() => {
    if (!listo || estado !== 'listo') return;
    return escucharAvisos((id) => {
      if (id) router.navigate({ pathname: '/pago/[id]', params: { id } });
    });
  }, [listo, estado, router]);

  if (!listo) return null;
  if (estado === 'error') {
    return (
      <View style={[s.error, { backgroundColor: c.fondo }]}>
        <Texto tam={24} peso={800}>
          {t('errorAbrir')}
        </Texto>
        <Texto>{t('errorAbrirDetalle')}</Texto>
        <Boton texto={t('reintentar')} onPress={reintentar} />
      </View>
    );
  }
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fondo } }} />;
}

const s = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
});
