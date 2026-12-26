import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../datos/Proveedor';
import { aEntrada, formatoCop, leerEntrada, limpiarEntrada } from '../dominio/dinero';
import { agruparDivisiones, faltaPorCobrar } from '../dominio/division';
import { agrupar, resumir } from '../dominio/resumen';
import { CATEGORIAS, type Categoria, type Pago } from '../dominio/tipos';
import { t } from '../idioma';
import { useAcuerdos } from '../nube/Acuerdos';
import { useTema } from '../tema/useTema';
import { intentar } from '../ui/avisar';
import { Boton, BotonIcono, Campo } from '../ui/controles';
import { FilaDivision } from '../ui/FilaDivision';
import { FilaPago } from '../ui/FilaPago';
import { Texto } from '../ui/Texto';

export default function Inicio() {
  const { pagos, divisiones, hoy, tasa, ajustes, pagar, deshacer } = useDatos();
  const { acuerdos } = useAcuerdos();
  const { c } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const [categoria, setCategoria] = useState<Categoria | null>(null);

  const resumen = useMemo(
    () => resumir(pagos, hoy, tasa, ajustes.saldo, divisiones),
    [pagos, hoy, tasa, ajustes.saldo, divisiones],
  );
  const secciones = useMemo(() => {
    const g = agrupar(categoria ? pagos.filter((p) => p.categoria === categoria) : pagos, hoy);
    return [
      { titulo: t('vencidos'), lista: g.vencidos },
      { titulo: t('esteMes'), lista: g.esteMes },
      { titulo: t('sinFecha'), lista: g.sinFecha },
      { titulo: t('despues'), lista: g.despues },
      { titulo: t('yaPagaste'), lista: g.pagados },
    ].filter((x) => x.lista.length > 0);
  }, [pagos, categoria, hoy]);

  // Las divisiones son entre personas: se ven en Todo y en Personas.
  const { teDeben, saldadas } = useMemo(
    () =>
      categoria === null || categoria === 'persona'
        ? agruparDivisiones(divisiones, hoy)
        : { teDeben: [], saldadas: [] },
    [divisiones, categoria, hoy],
  );
  const seccionDivision = (titulo: string, lista: typeof divisiones) =>
    lista.length > 0 && (
      <View style={s.seccion}>
        <Texto tam={14} peso={700} color={c.textoSuave} accessibilityRole="header" style={s.titulo}>
          {titulo}
        </Texto>
        {lista.map((d) => (
          <FilaDivision
            key={d.id}
            division={d}
            alAbrir={() => router.push({ pathname: '/division/[id]', params: { id: d.id } })}
          />
        ))}
      </View>
    );

  const notaDe = (p: Pago) => {
    const a = acuerdos.find((x) => x.pagoId === p.id && x.estado === 'abierto');
    return a && t(a.turno === 'creador' ? 'personaRespondio' : 'esperandoA', { persona: a.para });
  };

  const marcar = (p: Pago) => intentar(() => (p.pagadoEn ? deshacer(p.id) : pagar(p)));
  // Solo se muestran las categorías que la persona usa.
  const usadas = CATEGORIAS.filter((k) => pagos.some((p) => p.categoria === k));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.pantalla, { backgroundColor: c.fondo }]}
    >
      <StatusBar style="light" />
      <View style={[s.cabecera, { backgroundColor: c.cabecera, paddingTop: margen.top + 12 }]}>
        <Resumen {...resumen} />
      </View>

      {usadas.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.filtros}
          contentContainerStyle={s.filtrosInterior}
        >
          {[null, ...usadas].map((k) => {
            const activa = k === categoria;
            return (
              <Pressable
                key={k ?? 'todo'}
                accessibilityRole="button"
                accessibilityState={{ selected: activa }}
                onPress={() => setCategoria(k)}
                style={[s.filtro, { backgroundColor: activa ? c.seleccion : c.suave }]}
              >
                <Texto tam={14} peso={600} color={activa ? c.sobreSeleccion : c.texto}>
                  {t(k ?? 'todo')}
                </Texto>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <ScrollView style={s.crece} contentContainerStyle={s.lista}>
        {seccionDivision(
          t('teDebenValor', { valor: formatoCop(teDeben.reduce((n, d) => n + faltaPorCobrar(d), 0)) }),
          teDeben,
        )}
        {secciones.length + teDeben.length + saldadas.length === 0 && (
          <View style={s.vacio}>
            {categoria ? (
              <Texto color={c.textoSuave}>{t('vacioFiltro')}</Texto>
            ) : (
              <>
                <Texto tam={24} peso={800}>
                  {t('vacioTitulo')}
                </Texto>
                <Texto color={c.textoSuave}>{t('vacioTexto')}</Texto>
              </>
            )}
          </View>
        )}
        {secciones.map((x) => (
          <View key={x.titulo} style={s.seccion}>
            <Texto tam={14} peso={700} color={c.textoSuave} accessibilityRole="header" style={s.titulo}>
              {x.titulo}
            </Texto>
            {x.lista.map((p) => (
              <FilaPago
                key={p.id}
                pago={p}
                hoy={hoy}
                tasa={tasa}
                nota={notaDe(p)}
                alMarcar={() => void marcar(p)}
                alAbrir={() => router.push({ pathname: '/pago/[id]', params: { id: p.id } })}
              />
            ))}
          </View>
        ))}
        {seccionDivision(t('divididosYPagados'), saldadas)}
      </ScrollView>

      <View style={[s.pie, { borderColor: c.linea, paddingBottom: Math.max(margen.bottom, 16) }]}>
        <Boton tipo="suave" texto={t('dividir')} onPress={() => router.push('/dividir')} />
        <View style={s.crece}>
          <Boton texto={t('anotarPago')} icono="mas" onPress={() => router.push('/anotar')} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Resumen({ gastado, porPagar, sinValor, libre }: ReturnType<typeof resumir>) {
  const { ajustes, cambiarAjustes } = useDatos();
  const { c } = useTema();
  const router = useRouter();
  const [entrada, setEntrada] = useState<string | null>(null);

  const guardarSaldo = async () => {
    const valor = leerEntrada(entrada ?? '', 'COP');
    const saldo = valor === null ? null : { valor, momento: new Date().toISOString() };
    if (await intentar(() => cambiarAjustes({ saldo }))) setEntrada(null);
  };

  const cifras = [
    ...(libre === null ? [] : [{ texto: t('hasGastadoCorto'), valor: formatoCop(gastado), color: c.sobreCabecera }]),
    { texto: t('porPagar'), valor: formatoCop(porPagar), color: c.sobreCabecera },
    ...(sinValor === 0
      ? []
      : [{
          texto: t('faltaValor'),
          valor: sinValor === 1 ? t('unPago') : t('variosPagos', { n: sinValor }),
          color: c.pendiente,
        }]),
  ];

  return (
    <>
      <View style={s.arriba}>
        <Texto tam={15} color={c.sobreCabecera} style={s.crece}>
          {t(libre === null ? 'hasGastado' : libre < 0 ? 'teFaltan' : 'teQuedaLibre')}
        </Texto>
        <BotonIcono
          nombre="ajustes"
          etiqueta={t('ajustes')}
          color={c.sobreCabecera}
          onPress={() => router.push('/ajustes')}
        />
      </View>
      <Texto tam={44} peso={800} color={c.sobreCabecera} numberOfLines={1} adjustsFontSizeToFit>
        {formatoCop(libre === null ? gastado : Math.abs(libre))}
      </Texto>
      <View style={s.cifras}>
        {cifras.map((x) => (
          <View key={x.texto}>
            <Texto tam={13} color={c.sobreCabecera}>
              {x.texto}
            </Texto>
            <Texto tam={18} peso={700} color={x.color}>
              {x.valor}
            </Texto>
          </View>
        ))}
      </View>
      {entrada === null ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setEntrada(aEntrada(ajustes.saldo ? Math.max(libre! + porPagar, 0) : null, 'COP'))}
          style={s.saldo}
        >
          <Texto tam={14} peso={600} color={c.sobreCabecera} style={s.subrayado}>
            {t(ajustes.saldo ? 'cambiarSaldo' : 'agregarSaldo')}
          </Texto>
        </Pressable>
      ) : (
        <View style={s.editarSaldo}>
          <Campo
            etiqueta={t('cuantoTienes')}
            placeholder={t('cuantoTienes')}
            keyboardType="number-pad"
            autoFocus
            value={entrada}
            onChangeText={(x) => setEntrada(limpiarEntrada(x, 'COP'))}
            onSubmitEditing={() => void guardarSaldo()}
            style={s.crece}
          />
          <Boton tipo="suave" texto={t('listo')} onPress={() => void guardarSaldo()} />
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  crece: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 6 },
  arriba: { flexDirection: 'row', alignItems: 'center', marginRight: -12 },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 8, marginTop: 10 },
  saldo: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
  editarSaldo: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  filtros: { flexGrow: 0 },
  filtrosInterior: { gap: 6, paddingHorizontal: 16, paddingTop: 12 },
  filtro: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 12 },
  lista: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 24, gap: 14 },
  seccion: { gap: 4 },
  titulo: { paddingHorizontal: 10, paddingBottom: 2 },
  vacio: { padding: 10, paddingTop: 28, gap: 10 },
  pie: { flexDirection: 'row', gap: 8, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10 },
});
