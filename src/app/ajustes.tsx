import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import identidad from '../../identidad.json';
import { consultarPermiso, pedirPermiso, type Permiso } from '../datos/notificaciones';
import { useDatos } from '../datos/Proveedor';
import { horaTexto } from '../dominio/fechas';
import type { Ajustes as TipoAjustes, Tema } from '../dominio/tipos';
import { t } from '../idioma';
import { useCuenta } from '../nube/Cuenta';
import { useTema } from '../tema/useTema';
import { confirmar, intentar } from '../ui/avisar';
import { Boton, BotonIcono, Interruptor, Opciones, Seccion } from '../ui/controles';
import { Texto } from '../ui/Texto';

export default function Ajustes() {
  const { ajustes, cambiarAjustes, borrarTodo } = useDatos();
  const { disponible, usuario } = useCuenta();
  const { c } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const [permiso, setPermiso] = useState<Permiso | null>(null);

  // La persona puede volver de los ajustes del celular con otro permiso.
  useEffect(() => {
    const leer = () => void consultarPermiso().then(setPermiso);
    leer();
    const s = AppState.addEventListener('change', (e) => e === 'active' && leer());
    return () => s.remove();
  }, []);

  const cambiar = (cambios: Partial<TipoAjustes>) => void intentar(() => cambiarAjustes(cambios));

  return (
    <View style={[s.pantalla, { backgroundColor: c.fondo }]}>
      <StatusBar style="light" />
      <View style={[s.cabecera, { backgroundColor: c.cabeceraOscura, paddingTop: margen.top + 6 }]}>
        <View style={s.volver}>
          <BotonIcono
            nombre="volver"
            etiqueta={t('volver')}
            color={c.sobreCabecera}
            onPress={() => router.back()}
          />
        </View>
        <Texto tam={32} peso={800} color={c.sobreCabecera} accessibilityRole="header">
          {t('ajustes')}
        </Texto>
      </View>
      <ScrollView contentContainerStyle={[s.cuerpo, { paddingBottom: margen.bottom + 24 }]}>
        <Seccion titulo={t('apariencia')}>
          <Opciones<Tema>
            opciones={[
              { valor: 'sistema', texto: t('temaSistema') },
              { valor: 'claro', texto: t('temaClaro') },
              { valor: 'oscuro', texto: t('temaOscuro') },
            ]}
            elegida={ajustes.tema}
            alElegir={(tema) => cambiar({ tema })}
          />
        </Seccion>

        <Seccion titulo={t('idioma')}>
          <Texto>{t('espanol')}</Texto>
        </Seccion>

        <Seccion titulo={t('avisos')}>
          <Interruptor
            texto={t('recibirAvisos')}
            activo={ajustes.avisos}
            alCambiar={(avisos) => {
              cambiar({ avisos });
              if (avisos && permiso === 'sin-preguntar') void pedirPermiso().then(setPermiso);
            }}
          />
          {ajustes.avisos && (
            <>
              {permiso === 'no' && (
                <View style={[s.nota, { backgroundColor: c.pendienteSuave }]}>
                  <Texto tam={15}>{t('avisosBloqueados')}</Texto>
                  <Boton
                    tipo="enlace"
                    texto={t('abrirAjustesCelular')}
                    onPress={() => void Linking.openSettings()}
                  />
                </View>
              )}
              <Interruptor
                texto={t('avisarDiaAntes')}
                activo={ajustes.avisarDiaAntes}
                alCambiar={(avisarDiaAntes) => cambiar({ avisarDiaAntes })}
              />
              <View style={s.hora}>
                <Texto peso={600} style={s.crece}>
                  {t('horaAviso')}
                </Texto>
                <BotonIcono
                  nombre="menos"
                  etiqueta={t('masTemprano')}
                  color={c.texto}
                  fondo={c.suave}
                  inactivo={ajustes.horaAviso <= 5}
                  onPress={() => cambiar({ horaAviso: ajustes.horaAviso - 1 })}
                />
                <Texto peso={700} style={s.horaTexto} accessibilityLiveRegion="polite">
                  {horaTexto(ajustes.horaAviso)}
                </Texto>
                <BotonIcono
                  nombre="mas"
                  etiqueta={t('masTarde')}
                  color={c.texto}
                  fondo={c.suave}
                  inactivo={ajustes.horaAviso >= 22}
                  onPress={() => cambiar({ horaAviso: ajustes.horaAviso + 1 })}
                />
              </View>
            </>
          )}
        </Seccion>

        <Seccion titulo={t('tusDatos')}>
          <Texto tam={15}>{t(usuario ? 'datosEnCuenta' : 'datosEnCelular')}</Texto>
          {disponible && (
            <Boton
              tipo="suave"
              texto={t(usuario ? 'verCuenta' : 'guardarCopia')}
              onPress={() => router.push('/cuenta')}
            />
          )}
          <Boton
            tipo="peligro"
            texto={t('borrarTodo')}
            onPress={() =>
              confirmar(t('borrarTodoPregunta'), t(usuario ? 'borrarTodoConCuenta' : 'borrarDetalle'), t('borrarTodo'), () => {
                void intentar(borrarTodo);
              })
            }
          />
        </Seccion>

        <Texto tam={13} color={c.textoSuave}>
          {identidad.nombre}. {t('version', { version: identidad.version })}
        </Texto>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 22 },
  volver: { marginLeft: -12 },
  cuerpo: { padding: 22, gap: 30 },
  nota: { borderRadius: 12, padding: 14 },
  hora: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  horaTexto: { minWidth: 92, textAlign: 'center' },
});
