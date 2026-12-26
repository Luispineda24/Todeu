import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../datos/Proveedor';
import { formatoCop, leerEntrada, limpiarEntrada } from '../dominio/dinero';
import { partesIguales } from '../dominio/division';
import { t } from '../idioma';
import { useTema } from '../tema/useTema';
import { intentar } from '../ui/avisar';
import { Boton, BotonIcono, Campo, Opciones, Seccion } from '../ui/controles';
import { Texto } from '../ui/Texto';

interface Invitado {
  nombre: string;
  /** Lo que se escribió en "cada uno lo suyo". */
  entrada: string;
}

const YO = '';
const igual = (a: string, b: string) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

export default function Dividir() {
  const { divisiones, crear, crearDivision } = useDatos();
  const { c, esOscuro } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();

  const [nombre, setNombre] = useState('');
  const [total, setTotal] = useState('');
  const [gente, setGente] = useState<Invitado[]>([]);
  const [nuevo, setNuevo] = useState('');
  const [modo, setModo] = useState<'iguales' | 'propio'>('iguales');
  const [pagador, setPagador] = useState(YO);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const valor = leerEntrada(total, 'COP') ?? 0;
  const iguales = partesIguales(valor, gente.length);
  const montoDe = (g: Invitado) =>
    modo === 'iguales' ? iguales.cada : (leerEntrada(g.entrada, 'COP') ?? 0);
  const mia = valor - gente.reduce((s, g) => s + montoDe(g), 0);
  const pagueYo = pagador === YO;

  // Las personas con las que ya dividió quedan a un toque.
  const conocidas = [...new Set(divisiones.flatMap((d) => d.partes.map((p) => p.persona)))]
    .filter((p) => !gente.some((g) => igual(g.nombre, p)))
    .slice(0, 6);

  const agregar = (texto: string) => {
    const limpio = texto.trim();
    if (!limpio) return;
    if (gente.some((g) => igual(g.nombre, limpio))) return setError(t('personaRepetida'));
    setGente([...gente, { nombre: limpio, entrada: '' }]);
    setNuevo('');
    setError(null);
  };

  const quitar = (persona: string) => {
    setGente(gente.filter((g) => g.nombre !== persona));
    if (pagador === persona) setPagador(YO);
  };

  const guardar = async () => {
    // Si dejó un nombre escrito sin agregar, no se pierde en silencio.
    if (nuevo.trim()) return setError(t('agregaPersona', { nombre: nuevo.trim() }));
    if (!nombre.trim()) return setError(t('faltaQueDividir'));
    if (!valor) return setError(t('faltaTotal'));
    if (!gente.length) return setError(t('faltaGente'));
    if (mia < 0) return setError(t('teExcediste', { valor: formatoCop(-mia) }));
    if (pagueYo && gente.some((g) => montoDe(g) === 0)) return setError(t('faltaParte'));
    if (!pagueYo && mia === 0) return setError(t('noDebesNada'));

    setOcupado(true);
    const bien = await intentar(async () => {
      if (pagueYo) {
        const id = await crearDivision({
          nombre: nombre.trim(),
          total: valor,
          partes: gente.map((g) => ({ persona: g.nombre, monto: montoDe(g) })),
        });
        router.replace({ pathname: '/division/[id]', params: { id } });
      } else {
        // Pagó otra persona: a mí solo me queda una deuda con ella.
        await crear({
          nombre: t('pagarleA', { persona: pagador, nombre: nombre.trim() }),
          categoria: 'persona', monto: mia, moneda: 'COP', vence: null, repite: false,
          referencia: '', enlace: '',
        });
        router.back();
      }
    });
    if (!bien) setOcupado(false);
  };

  // Verde si me deben, azul si debo yo: el mismo código de color de toda la app.
  const fondo = pagueYo ? c.pagado : c.cabecera;
  const tinta = pagueYo ? c.sobrePagado : c.sobreCabecera;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.pantalla, { backgroundColor: c.fondo }]}
    >
      <StatusBar style={pagueYo && esOscuro ? 'dark' : 'light'} />
      <View style={[s.cabecera, { backgroundColor: fondo, paddingTop: margen.top + 6 }]}>
        <View style={s.cerrar}>
          <BotonIcono nombre="cerrar" etiqueta={t('cerrar')} color={tinta} onPress={() => router.back()} />
        </View>
        <Texto tam={17} peso={600} color={tinta} accessibilityRole="header">
          {t('dividirGasto')}
        </Texto>
        <Texto tam={36} peso={800} color={tinta} numberOfLines={1} adjustsFontSizeToFit>
          {formatoCop(pagueYo ? Math.max(valor - mia, 0) : Math.max(mia, 0))}
        </Texto>
        <Texto tam={15} color={tinta} accessibilityLiveRegion="polite">
          {pagueYo ? t('teVanADeber') : t('leDebesA', { persona: pagador })}
        </Texto>
      </View>

      <ScrollView style={s.crece} contentContainerStyle={s.cuerpo} keyboardShouldPersistTaps="handled">
        <Seccion titulo={t('queDividen')}>
          <Campo
            etiqueta={t('queDividen')}
            placeholder={t('ejemploDividir')}
            maxLength={60}
            value={nombre}
            onChangeText={(x) => {
              setNombre(x);
              setError(null);
            }}
          />
        </Seccion>

        <Seccion titulo={t('cuantoEnTotal')}>
          <Campo
            etiqueta={t('cuantoEnTotal')}
            placeholder="$ 0"
            keyboardType="number-pad"
            value={total}
            onChangeText={(x) => {
              setTotal(limpiarEntrada(x, 'COP'));
              setError(null);
            }}
            style={s.monto}
          />
        </Seccion>

        <Seccion titulo={t('conQuien')}>
          <View style={s.agregar}>
            <Campo
              etiqueta={t('nombrePersona')}
              placeholder={t('nombrePersona')}
              maxLength={40}
              autoCapitalize="words"
              value={nuevo}
              onChangeText={(x) => {
                setNuevo(x);
                setError(null);
              }}
              onSubmitEditing={() => agregar(nuevo)}
              submitBehavior="submit"
              style={s.crece}
            />
            <Boton tipo="suave" texto={t('agregar')} onPress={() => agregar(nuevo)} />
          </View>
          {conocidas.length > 0 && (
            <View style={s.conocidas}>
              {conocidas.map((p) => (
                <Pressable
                  key={p}
                  accessibilityRole="button"
                  accessibilityLabel={t('agregarA', { nombre: p })}
                  onPress={() => agregar(p)}
                  style={[s.conocida, { backgroundColor: c.suave }]}
                >
                  <Texto tam={15} peso={600}>
                    + {p}
                  </Texto>
                </Pressable>
              ))}
            </View>
          )}
        </Seccion>

        {gente.length > 0 && (
          <>
            <Seccion titulo={t('comoSeReparte')}>
              <Opciones
                parejas
                opciones={[
                  { valor: 'iguales', texto: t('partesIguales') },
                  { valor: 'propio', texto: t('cadaUnoLoSuyo') },
                ]}
                elegida={modo}
                alElegir={(v) => {
                  setModo(v);
                  setError(null);
                }}
              />
              <View>
                <View style={[s.persona, { borderColor: c.linea }]}>
                  <Texto peso={600} style={s.crece}>
                    {t('tu')}
                  </Texto>
                  <Texto peso={700} color={mia < 0 ? c.vencido : c.texto} style={s.miMonto}>
                    {formatoCop(mia)}
                  </Texto>
                </View>
                {gente.map((g) => (
                  <View key={g.nombre} style={[s.persona, { borderColor: c.linea }]}>
                    <Texto peso={600} style={s.crece} numberOfLines={2}>
                      {g.nombre}
                    </Texto>
                    {modo === 'iguales' ? (
                      <Texto peso={700}>{formatoCop(iguales.cada)}</Texto>
                    ) : (
                      <Campo
                        etiqueta={t('parteDe', { nombre: g.nombre })}
                        placeholder="$ 0"
                        keyboardType="number-pad"
                        value={g.entrada}
                        onChangeText={(x) => {
                          const entrada = limpiarEntrada(x, 'COP');
                          setGente(gente.map((q) => (q.nombre === g.nombre ? { ...q, entrada } : q)));
                          setError(null);
                        }}
                        style={s.parte}
                      />
                    )}
                    <BotonIcono
                      nombre="cerrar"
                      etiqueta={t('quitarA', { nombre: g.nombre })}
                      color={c.textoSuave}
                      onPress={() => quitar(g.nombre)}
                    />
                  </View>
                ))}
              </View>
            </Seccion>

            <Seccion titulo={t('quienPago')}>
              <Opciones
                opciones={[
                  { valor: YO, texto: t('yo') },
                  ...gente.map((g) => ({ valor: g.nombre, texto: g.nombre })),
                ]}
                elegida={pagador}
                alElegir={(v) => {
                  setPagador(v);
                  setError(null);
                }}
              />
              {!pagueYo && (
                <Texto tam={14} color={c.textoSuave}>
                  {t('quedaComoPago')}
                </Texto>
              )}
            </Seccion>
          </>
        )}
      </ScrollView>

      <View style={[s.pie, { borderColor: c.linea, paddingBottom: Math.max(margen.bottom, 16) }]}>
        {error && (
          <Texto tam={14} peso={600} color={c.vencido} accessibilityLiveRegion="polite">
            {error}
          </Texto>
        )}
        <Boton texto={t('guardar')} ocupado={ocupado} onPress={() => void guardar()} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 18, gap: 2 },
  cerrar: { marginLeft: -12 },
  cuerpo: { padding: 22, gap: 24 },
  monto: { fontSize: 22 },
  agregar: { flexDirection: 'row', gap: 8 },
  conocidas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  conocida: { minHeight: 44, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 14 },
  persona: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, borderBottomWidth: 1 },
  miMonto: { marginRight: 56 },
  parte: { width: 130, textAlign: 'right' },
  pie: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
});
