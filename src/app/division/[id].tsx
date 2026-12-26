import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../../datos/Proveedor';
import { formatoCop } from '../../dominio/dinero';
import { faltaPorCobrar, miParte } from '../../dominio/division';
import { aFecha, fechaCorta } from '../../dominio/fechas';
import type { Division, Parte } from '../../dominio/tipos';
import { t } from '../../idioma';
import { useTema } from '../../tema/useTema';
import { confirmar, intentar } from '../../ui/avisar';
import { Boton, BotonIcono } from '../../ui/controles';
import { Texto } from '../../ui/Texto';
import { abrirWhatsApp } from '../../ui/whatsapp';

export default function DetalleDivision() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { divisiones, hoy, marcarParte, marcarAvisada, borrarDivision } = useDatos();
  const { c, esOscuro } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const division = divisiones.find((d) => d.id === id);
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const falta = division ? faltaPorCobrar(division) : 0;

  const avisar = async (d: Division, p: Parte) => {
    const mensaje = t('mensajeWhatsApp', { persona: p.persona, nombre: d.nombre, valor: formatoCop(p.monto) });
    if (await abrirWhatsApp(mensaje)) await intentar(() => marcarAvisada(p.id));
  };

  const estado = (p: Parte) => {
    if (p.pagadaEn) return t('tePago', { fecha: fechaCorta(aFecha(new Date(p.pagadaEn)), hoy) });
    if (p.avisadaEn) return t('leAvisaste', { fecha: fechaCorta(aFecha(new Date(p.avisadaEn)), hoy) });
    return t('sinAvisar');
  };

  return (
    <View style={[s.pantalla, { backgroundColor: c.fondo }]}>
      <StatusBar style={esOscuro ? 'dark' : 'light'} />
      <View style={[s.cabecera, { backgroundColor: c.pagado, paddingTop: margen.top + 6 }]}>
        <View style={s.volver}>
          <BotonIcono nombre="volver" etiqueta={t('volver')} color={c.sobrePagado} onPress={salir} />
        </View>
        <Texto tam={20} peso={700} color={c.sobrePagado} accessibilityRole="header">
          {division ? division.nombre : t('divisionNoExiste')}
        </Texto>
        {division && (
          <>
            <Texto tam={36} peso={800} color={c.sobrePagado} numberOfLines={1} adjustsFontSizeToFit>
              {falta ? formatoCop(falta) : t('todosPagaron')}
            </Texto>
            <Texto tam={15} color={c.sobrePagado}>
              {falta ? `${t('teDeben')}. ` : ''}
              {t('totalYParte', { total: formatoCop(division.total), mia: formatoCop(miParte(division)) })}
            </Texto>
          </>
        )}
      </View>
      {division && (
        <ScrollView contentContainerStyle={[s.cuerpo, { paddingBottom: margen.bottom + 24 }]}>
          {division.partes.map((p) => (
            <View key={p.id} style={[s.persona, { borderColor: c.linea }]}>
              <View style={s.linea}>
                <View style={s.crece}>
                  <Texto tam={18} peso={700}>
                    {p.persona}
                  </Texto>
                  <Texto tam={14} color={p.pagadaEn ? c.pagado : c.textoSuave}>
                    {estado(p)}
                  </Texto>
                </View>
                <Texto tam={18} peso={700} color={p.pagadaEn ? c.textoSuave : c.texto}>
                  {formatoCop(p.monto)}
                </Texto>
              </View>
              {p.pagadaEn ? (
                <Boton
                  tipo="enlace"
                  texto={t('noMeHaPagado')}
                  onPress={() => void intentar(() => marcarParte(p.id, false))}
                />
              ) : (
                <View style={s.linea}>
                  <View style={s.crece}>
                    <Boton
                      tipo="suave"
                      texto={t(p.avisadaEn ? 'avisarDeNuevo' : 'avisarle')}
                      onPress={() => void avisar(division, p)}
                    />
                  </View>
                  <View style={s.crece}>
                    <Boton
                      tipo="pagado"
                      texto={t('yaMePago')}
                      onPress={() => void intentar(() => marcarParte(p.id, true))}
                    />
                  </View>
                </View>
              )}
            </View>
          ))}
          {falta > 0 && (
            <Texto tam={14} color={c.textoSuave}>
              {t('tuEliges')}
            </Texto>
          )}
          <Boton
            tipo="peligro"
            texto={t('borrarDivision')}
            onPress={() =>
              confirmar(t('borrarPregunta', { nombre: division.nombre }), t('borrarDetalle'), t('borrarDivision'), () => {
                void intentar(() => borrarDivision(division.id)).then((bien) => bien && salir());
              })
            }
          />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 20, gap: 2 },
  volver: { marginLeft: -12 },
  cuerpo: { padding: 22, gap: 18 },
  persona: { gap: 12, paddingBottom: 18, borderBottomWidth: 1 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
