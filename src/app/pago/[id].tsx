import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../../datos/Proveedor';
import {
  aEntrada,
  enPesos,
  formatoCop,
  formatoMonto,
  formatoTasa,
  leerEntrada,
  limpiarEntrada,
} from '../../dominio/dinero';
import { fechaEnFrase, fechaLarga, sumarDias } from '../../dominio/fechas';
import type { Pago } from '../../dominio/tipos';
import { t } from '../../idioma';
import { useAcuerdos } from '../../nube/Acuerdos';
import { useTema } from '../../tema/useTema';
import { confirmar, intentar } from '../../ui/avisar';
import { Boton, BotonIcono, Campo, Seccion } from '../../ui/controles';
import { Texto } from '../../ui/Texto';

export default function DetallePago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pagos, hoy, borrar } = useDatos();
  const { acuerdos, cancelar } = useAcuerdos();
  const { c } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const pago = pagos.find((p) => p.id === id);

  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.pantalla, { backgroundColor: c.fondo }]}
    >
      <StatusBar style="light" />
      <View style={[s.cabecera, { backgroundColor: c.cabeceraOscura, paddingTop: margen.top + 6 }]}>
        <View style={s.volver}>
          <BotonIcono nombre="volver" etiqueta={t('volver')} color={c.sobreCabecera} onPress={salir} />
        </View>
        <Texto tam={32} peso={800} color={c.sobreCabecera} accessibilityRole="header">
          {pago ? pago.nombre : t('noExiste')}
        </Texto>
        {pago && !pago.pagadoEn && (
          <Texto tam={16} color={c.sobreCabecera}>
            {pago.vence ? t('venceEl', { fecha: fechaEnFrase(pago.vence, hoy) }) : t('sinFechaDefinida')}
          </Texto>
        )}
        {pago && !pago.pagadoEn && (
          <Texto tam={22} peso={700} color={pago.monto === null ? c.pendiente : c.sobreCabecera}>
            {pago.monto === null ? t('sinValor') : formatoMonto(pago.monto, pago.moneda)}
          </Texto>
        )}
        {pago && pago.pagadoCop !== null && (
          <Texto tam={22} peso={700} color={c.sobreCabecera}>
            {formatoCop(pago.pagadoCop)}
          </Texto>
        )}
      </View>
      <ScrollView
        contentContainerStyle={[s.cuerpo, { paddingBottom: margen.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {pago && (pago.pagadoEn ? <Pagado pago={pago} salir={salir} /> : <PorPagar pago={pago} />)}
        {pago && (
          <View>
            {!pago.pagadoEn && (
              <Boton
                tipo="enlace"
                texto={t('editar')}
                onPress={() => router.push({ pathname: '/anotar', params: { id: pago.id } })}
              />
            )}
            <Boton
              tipo="peligro"
              texto={t('borrar')}
              onPress={() =>
                confirmar(t('borrarPregunta', { nombre: pago.nombre }), t('borrarDetalle'), t('borrar'), () => {
                  // El enlace deja de servir; si no hay red, vence solo.
                  const abierto = acuerdos.find((a) => a.pagoId === pago.id && a.estado === 'abierto');
                  if (abierto) cancelar(abierto).catch(console.warn);
                  void intentar(() => borrar(pago.id)).then((bien) => bien && salir());
                })
              }
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PorPagar({ pago }: { pago: Pago }) {
  const { hoy, tasa, pagar, posponer } = useDatos();
  const { disponible, acuerdos } = useAcuerdos();
  const acuerdo = acuerdos.find((a) => a.pagoId === pago.id);
  const { c } = useTema();
  const router = useRouter();
  const [copiada, setCopiada] = useState(false);
  const manana = sumarDias(hoy, 1);
  const pospuesto = pago.posponerA === manana;

  const irAPagar = async () => {
    try {
      if (pago.referencia) {
        await Clipboard.setStringAsync(pago.referencia);
        setCopiada(true);
      }
      await Linking.openURL(pago.enlace);
    } catch {
      Alert.alert(t('noAbrio'));
    }
  };

  return (
    <>
      {pago.moneda === 'USD' && pago.monto !== null && tasa && (
        <View>
          <Texto tam={15}>{t('enPesosHoy')}</Texto>
          <Texto tam={32} peso={800}>
            ≈ {formatoCop(enPesos(pago, tasa)!)}
          </Texto>
          <Texto tam={14} color={c.textoSuave}>
            {t('aproximado')}
          </Texto>
          <Texto tam={13} color={c.textoSuave}>
            {t('tasaTrm', { fecha: fechaLarga(tasa.fecha, hoy), valor: formatoTasa(tasa.valor) })}
          </Texto>
        </View>
      )}
      {pago.referencia !== '' && (
        <View style={s.referencia}>
          <View style={s.crece}>
            <Texto tam={14} color={c.textoSuave}>
              {t('referencia')}
            </Texto>
            <Texto tam={20} peso={700} selectable>
              {pago.referencia}
            </Texto>
          </View>
          <Boton
            tipo="suave"
            texto={t(copiada ? 'copiada' : 'copiar')}
            onPress={() => void Clipboard.setStringAsync(pago.referencia).then(() => setCopiada(true))}
          />
        </View>
      )}
      {disponible && (acuerdo || (!pago.repite && pago.moneda === 'COP')) && (
        <Boton
          tipo={acuerdo?.estado === 'abierto' && acuerdo.turno === 'creador' ? 'accion' : 'suave'}
          texto={
            !acuerdo
              ? t('acordarConPersona')
              : acuerdo.estado === 'abierto' && acuerdo.turno === 'creador'
                ? t('verPropuesta', { persona: acuerdo.para })
                : t('verAcuerdo')
          }
          onPress={() => router.push({ pathname: '/acuerdo/[id]', params: { id: pago.id } })}
        />
      )}
      <View style={s.grupo}>
        {pago.enlace ? (
          <Boton texto={t('irAPagar')} icono="salir" onPress={() => void irAPagar()} />
        ) : (
          <Boton
            tipo="suave"
            texto={t('agregarPagina')}
            onPress={() => router.push({ pathname: '/anotar', params: { id: pago.id } })}
          />
        )}
        <Texto tam={14} color={c.textoSuave}>
          {t('pagasAfuera')}
        </Texto>
      </View>
      <View style={s.grupo}>
        <Texto tam={24} peso={800} accessibilityRole="header">
          {t('yaPagasteEsto')}
        </Texto>
        <Boton tipo="pagado" texto={t('siPague')} onPress={() => void intentar(() => pagar(pago))} />
        <Boton
          tipo="enlace"
          texto={t(pospuesto ? 'teAvisoManana' : 'recordarManana')}
          onPress={() => void intentar(() => posponer(pago.id, pospuesto ? null : manana))}
        />
      </View>
    </>
  );
}

function Pagado({ pago, salir }: { pago: Pago; salir(): void }) {
  const { pagos, hoy, corregir, deshacer } = useDatos();
  const { c } = useTema();
  const [entrada, setEntrada] = useState(aEntrada(pago.pagadoCop, 'COP'));
  const siguiente = pagos.find((p) => p.origen === pago.id && !p.pagadoEn);
  const valor = leerEntrada(entrada, 'COP');
  const guardado = valor === pago.pagadoCop;

  return (
    <>
      <View>
        <Texto tam={28} peso={800} color={c.pagado}>
          {t('unaMenos')}
        </Texto>
        {siguiente?.vence && (
          <Texto>{t('vuelvoAAvisar', { fecha: fechaLarga(siguiente.vence, hoy) })}</Texto>
        )}
      </View>
      <Seccion titulo={t('cuantoFue')}>
        <Campo
          etiqueta={t('cuantoFue')}
          placeholder="$ 0"
          keyboardType="number-pad"
          value={entrada}
          onChangeText={(x) => setEntrada(limpiarEntrada(x, 'COP'))}
          style={s.monto}
        />
        {(!guardado || valor !== null) && (
          <Boton
            tipo="suave"
            texto={t(guardado ? 'valorGuardado' : 'guardarValor')}
            ocupado={guardado}
            onPress={() => void intentar(() => corregir(pago.id, valor))}
          />
        )}
      </Seccion>
      <View>
        <Boton texto={t('volverInicio')} onPress={salir} />
        <Boton tipo="enlace" texto={t('deshacer')} onPress={() => void intentar(() => deshacer(pago.id))} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 24, gap: 4 },
  volver: { marginLeft: -12 },
  cuerpo: { flexGrow: 1, padding: 22, gap: 24 },
  referencia: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grupo: { gap: 10 },
  monto: { fontSize: 22 },
});
