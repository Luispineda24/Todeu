import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../datos/Proveedor';
import { aEntrada, formatoCop, leerEntrada, limpiarEntrada, usdACop } from '../dominio/dinero';
import { normalizarEnlace } from '../dominio/enlace';
import { fechaCorta, fechaLarga, finDeMes, proximoLunes, sumarDias } from '../dominio/fechas';
import { CATEGORIAS, type Categoria, type Fecha, type Moneda } from '../dominio/tipos';
import { t } from '../idioma';
import { useTema } from '../tema/useTema';
import { intentar } from '../ui/avisar';
import { Calendario } from '../ui/Calendario';
import { Boton, BotonIcono, Campo, Interruptor, Opciones, Seccion } from '../ui/controles';
import { FUENTES, Texto } from '../ui/Texto';

export default function Anotar() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { pagos, hoy, tasa, crear, editar } = useDatos();
  const { c, esOscuro } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const pago = pagos.find((p) => p.id === id);

  const [nombre, setNombre] = useState(pago?.nombre ?? '');
  const [sabeValor, setSabeValor] = useState(pago ? pago.monto !== null : false);
  const [moneda, setMoneda] = useState<Moneda>(pago?.moneda ?? 'COP');
  const [entrada, setEntrada] = useState(pago ? aEntrada(pago.monto, pago.moneda) : '');
  const [vence, setVence] = useState<Fecha | null>(pago?.vence ?? null);
  const [verCalendario, setVerCalendario] = useState(false);
  const [categoria, setCategoria] = useState<Categoria>(pago?.categoria ?? 'persona');
  const [repite, setRepite] = useState(pago?.repite ?? false);
  const [referencia, setReferencia] = useState(pago?.referencia ?? '');
  const [enlace, setEnlace] = useState(pago?.enlace ?? '');
  const [masDatos, setMasDatos] = useState(!!pago);
  const [error, setError] = useState<'faltaNombre' | 'paginaInvalida' | 'repetirNecesitaFecha' | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const monto = sabeValor ? leerEntrada(entrada, moneda) : null;
  const atajos = [
    { valor: 'manana', texto: t('manana'), fecha: sumarDias(hoy, 1) },
    { valor: 'lunes', texto: t('elLunes'), fecha: proximoLunes(hoy) },
    { valor: 'fin', texto: t('finDeMes'), fecha: finDeMes(hoy) },
  ].filter((a, i, todos) => a.fecha > hoy && todos.findIndex((b) => b.fecha === a.fecha) === i);
  const atajo = atajos.find((a) => a.fecha === vence);
  const elegida = verCalendario ? 'otra' : vence === null ? 'ninguna' : (atajo?.valor ?? 'otra');

  const elegirFecha = (valor: string) => {
    setError(null);
    setVerCalendario(valor === 'otra');
    if (valor === 'ninguna') {
      setVence(null);
      setRepite(false);
    } else if (valor !== 'otra') setVence(atajos.find((a) => a.valor === valor)!.fecha);
  };

  const guardar = async () => {
    const pagina = normalizarEnlace(enlace);
    if (!nombre.trim()) return setError('faltaNombre');
    if (pagina === null) return setError('paginaInvalida');
    const datos = {
      nombre: nombre.trim(), categoria, monto, moneda, vence, repite,
      referencia: referencia.trim(), enlace: pagina,
    };
    setOcupado(true);
    if (await intentar(() => (pago ? editar(pago, datos) : crear(datos)))) router.back();
    else setOcupado(false);
  };

  // Amarillo mientras falte el valor: el mismo código de color de toda la app.
  const fondo = monto === null ? c.pendiente : c.cabecera;
  const tinta = monto === null ? c.sobrePendiente : c.sobreCabecera;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.pantalla, { backgroundColor: c.fondo }]}
    >
      <StatusBar style={monto === null ? 'dark' : 'light'} />
      <View style={[s.cabecera, { backgroundColor: fondo, paddingTop: margen.top + 6 }]}>
        <View style={s.cerrar}>
          <BotonIcono nombre="cerrar" etiqueta={t('cerrar')} color={tinta} onPress={() => router.back()} />
        </View>
        <Texto tam={17} peso={600} color={tinta} accessibilityRole="header">
          {t(pago ? 'editarPago' : 'queTienes')}
        </Texto>
        <TextInput
          accessibilityLabel={t('queTienes')}
          placeholder={t('ejemploNombre')}
          placeholderTextColor={monto === null ? '#5e5520' : '#ccd4ff'}
          keyboardAppearance={esOscuro ? 'dark' : 'light'}
          autoFocus={!pago}
          maxLength={80}
          returnKeyType="done"
          value={nombre}
          onChangeText={(x) => {
            setNombre(x);
            setError(null);
          }}
          style={[s.nombre, { color: tinta, borderColor: tinta, fontFamily: FUENTES[800] }]}
        />
        <Texto tam={14} color={tinta} accessibilityLiveRegion="polite" peso={error === 'faltaNombre' ? 700 : 400}>
          {t(error === 'faltaNombre' ? error : 'loDemasOpcional')}
        </Texto>
      </View>

      <ScrollView style={s.crece} contentContainerStyle={s.cuerpo} keyboardShouldPersistTaps="handled">
        <Seccion titulo={t('cuantoEs')}>
          <Opciones
            parejas
            opciones={[
              { valor: 'no', texto: t('todaviaNoSe') },
              { valor: 'si', texto: t('seElValor') },
            ]}
            elegida={sabeValor ? 'si' : 'no'}
            alElegir={(v) => setSabeValor(v === 'si')}
          />
          {sabeValor && (
            <>
              <Campo
                etiqueta={t('valor')}
                placeholder="0"
                keyboardType={moneda === 'USD' ? 'decimal-pad' : 'number-pad'}
                value={entrada}
                onChangeText={(x) => setEntrada(limpiarEntrada(x, moneda))}
                style={s.monto}
              />
              <Opciones
                parejas
                opciones={[
                  { valor: 'COP', texto: t('pesos') },
                  { valor: 'USD', texto: t('dolares') },
                ]}
                elegida={moneda}
                alElegir={(v) => {
                  if (v !== moneda) setEntrada('');
                  setMoneda(v);
                }}
              />
              {moneda === 'USD' && (
                <View>
                  {tasa ? (
                    <Texto tam={18} peso={700} accessibilityLiveRegion="polite">
                      {t(tasa.fecha === hoy ? 'alCambioDeHoy' : 'alCambioDel', {
                        valor: formatoCop(usdACop(monto ?? 0, tasa.valor)),
                        fecha: fechaLarga(tasa.fecha, hoy),
                      })}
                    </Texto>
                  ) : (
                    <Texto>{t('sinCambio')}</Texto>
                  )}
                  <Texto tam={13} color={c.textoSuave}>
                    {t('aproximado')}
                  </Texto>
                </View>
              )}
            </>
          )}
        </Seccion>

        <Seccion titulo={t('cuandoRecordar')}>
          <Opciones
            opciones={[
              { valor: 'ninguna', texto: t('sinFecha') },
              ...atajos,
              { valor: 'otra', texto: vence && !atajo ? fechaCorta(vence, hoy) : t('elegirFecha') },
            ]}
            elegida={elegida}
            alElegir={elegirFecha}
          />
          {verCalendario && (
            <Calendario
              hoy={hoy}
              elegida={vence}
              alElegir={(f) => {
                setVence(f);
                setVerCalendario(false);
                setError(null);
              }}
            />
          )}
        </Seccion>

        <Seccion titulo={t('esDeQue')}>
          <Opciones<Categoria>
            opciones={CATEGORIAS.map((k) => ({ valor: k, texto: t(k) }))}
            elegida={categoria}
            alElegir={setCategoria}
          />
        </Seccion>

        <View>
          <Interruptor
            texto={t('seRepite')}
            activo={repite}
            alCambiar={(v) => {
              if (v && !vence) return setError('repetirNecesitaFecha');
              setError(null);
              setRepite(v);
            }}
          />
          {error === 'repetirNecesitaFecha' && (
            <Texto tam={14} peso={600} color={c.vencido} accessibilityLiveRegion="polite">
              {t(error)}
            </Texto>
          )}
        </View>

        {masDatos ? (
          <>
            <Seccion titulo={t('referencia')}>
              <Campo etiqueta={t('referencia')} value={referencia} onChangeText={setReferencia} maxLength={60} />
            </Seccion>
            <Seccion titulo={t('paginaPago')}>
              <Campo
                etiqueta={t('paginaPago')}
                placeholder={t('ejemploPagina')}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                value={enlace}
                onChangeText={(x) => {
                  setEnlace(x);
                  setError(null);
                }}
              />
              {error === 'paginaInvalida' && (
                <Texto tam={14} peso={600} color={c.vencido} accessibilityLiveRegion="polite">
                  {t(error)}
                </Texto>
              )}
            </Seccion>
          </>
        ) : (
          <Boton tipo="enlace" texto={t('masDatos')} onPress={() => setMasDatos(true)} />
        )}
      </ScrollView>

      <View style={[s.pie, { borderColor: c.linea, paddingBottom: Math.max(margen.bottom, 16) }]}>
        <Boton texto={t('guardar')} ocupado={ocupado} onPress={() => void guardar()} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 18, gap: 4 },
  cerrar: { marginLeft: -12 },
  nombre: { fontSize: 27, minHeight: 54, borderBottomWidth: 2, padding: 0, marginBottom: 4 },
  cuerpo: { padding: 22, gap: 24 },
  monto: { fontSize: 22 },
  pie: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10 },
});
