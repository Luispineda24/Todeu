import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatos } from '../../datos/Proveedor';
import { terminosDe, type Acuerdo, type Terminos } from '../../dominio/acuerdo';
import { formatoCop } from '../../dominio/dinero';
import type { Pago } from '../../dominio/tipos';
import { t, type Clave } from '../../idioma';
import { useAcuerdos } from '../../nube/Acuerdos';
import { useCuenta } from '../../nube/Cuenta';
import { textoDeError } from '../../nube/errores';
import { useTema } from '../../tema/useTema';
import { confirmar } from '../../ui/avisar';
import { Boton, BotonIcono, Campo, Seccion } from '../../ui/controles';
import { FormularioTerminos, PlanCuotas } from '../../ui/Terminos';
import { Texto } from '../../ui/Texto';
import { abrirWhatsApp } from '../../ui/whatsapp';

export default function PantallaAcuerdo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pagos } = useDatos();
  const { usuario } = useCuenta();
  const { acuerdos, actualizar } = useAcuerdos();
  const { c } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const pago = pagos.find((p) => p.id === id);
  const acuerdo = acuerdos.find((a) => a.pagoId === id);

  useEffect(() => {
    actualizar().catch(console.warn);
  }, [actualizar]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.pantalla, { backgroundColor: c.fondo }]}
    >
      <StatusBar style="light" />
      <View style={[s.cabecera, { backgroundColor: c.cabecera, paddingTop: margen.top + 6 }]}>
        <View style={s.volver}>
          <BotonIcono nombre="volver" etiqueta={t('volver')} color={c.sobreCabecera} onPress={() => router.back()} />
        </View>
        <Texto tam={28} peso={800} color={c.sobreCabecera} accessibilityRole="header">
          {pago ? pago.nombre : t('noExiste')}
        </Texto>
        {pago && (
          <Texto tam={15} color={c.sobreCabecera}>
            {titulo(acuerdo)}
          </Texto>
        )}
      </View>
      <ScrollView
        contentContainerStyle={[s.cuerpo, { paddingBottom: margen.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {!pago ? null : !usuario ? (
          <>
            <Texto>{t('acuerdoNecesitaCuenta')}</Texto>
            <Boton texto={t('entrar')} onPress={() => router.push('/cuenta')} />
          </>
        ) : acuerdo ? (
          // Al cambiar la revisión se empieza con lo que hay ahora, no con lo que se estaba editando.
          <EnCurso key={`${acuerdo.id}-${acuerdo.revision}`} acuerdo={acuerdo} />
        ) : (
          <Nuevo pago={pago} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function titulo(a: Acuerdo | undefined): string {
  if (!a) return t('acuerdoSubtitulo');
  if (a.estado === 'aceptado') return t('acordadoCon', { persona: a.para });
  return t(a.turno === 'creador' ? 'personaPropone' : 'esperandoA', { persona: a.para });
}

function useEnvio() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<Clave | null>(null);
  const enviar = async (tarea: () => Promise<unknown>) => {
    setOcupado(true);
    setError(null);
    try {
      await tarea();
    } catch (e) {
      console.warn(e);
      setError(textoDeError(e));
    }
    setOcupado(false);
  };
  return { ocupado, error, setError, enviar };
}

function MensajeError({ error }: { error: Clave | null }) {
  const { c } = useTema();
  return error ? (
    <Texto tam={15} peso={600} color={c.vencido} accessibilityLiveRegion="polite">
      {t(error)}
    </Texto>
  ) : null;
}

function Nuevo({ pago }: { pago: Pago }) {
  const { ajustes, cambiarAjustes, hoy } = useDatos();
  const { crear, enlace } = useAcuerdos();
  const { c } = useTema();
  const { ocupado, error, setError, enviar } = useEnvio();
  const [de, setDe] = useState(ajustes.miNombre);
  const [para, setPara] = useState('');
  const inicial = {
    monto: pago.moneda === 'COP' ? (pago.monto ?? undefined) : undefined,
    primera: pago.vence && pago.vence >= hoy ? pago.vence : undefined,
  };
  const completo = inicial.monto !== undefined && inicial.primera !== undefined;
  const [terminos, setTerminos] = useState<Terminos | null>(
    completo ? { monto: inicial.monto!, primera: inicial.primera!, cuotas: 1, frecuencia: 'mensual' } : null,
  );
  const [incompleto, setIncompleto] = useState(
    !completo && (inicial.monto !== undefined || inicial.primera !== undefined),
  );

  const guardar = () => {
    if (!de.trim() || !para.trim()) return setError('faltanNombres');
    if (incompleto) return setError('terminosIncompletos');
    void enviar(async () => {
      const a = await crear({ pagoId: pago.id, nombre: pago.nombre, de: de.trim(), para: para.trim(), terminos });
      if (de.trim() !== ajustes.miNombre) await cambiarAjustes({ miNombre: de.trim() });
      await abrirWhatsApp(t('mensajeAcuerdo', { persona: a.para, nombre: a.nombre, enlace: enlace(a) }));
    });
  };

  return (
    <>
      <Seccion titulo={t('conQuienAcuerdas')}>
        <Campo etiqueta={t('conQuienAcuerdas')} placeholder={t('nombrePersona')} maxLength={40} autoCapitalize="words" value={para} onChangeText={(x) => { setPara(x); setError(null); }} />
      </Seccion>
      <Seccion titulo={t('comoTeConoce')}>
        <Campo etiqueta={t('comoTeConoce')} placeholder={t('tuNombre')} maxLength={40} autoCapitalize="words" value={de} onChangeText={(x) => { setDe(x); setError(null); }} />
      </Seccion>
      <FormularioTerminos
        hoy={hoy}
        inicial={inicial}
        puedeFaltar
        alCambiar={(x, falta) => {
          setTerminos(x);
          setIncompleto(falta);
          setError(null);
        }}
      />
      <MensajeError error={error} />
      <Boton texto={t('enviarWhatsApp')} ocupado={ocupado} onPress={guardar} />
      <Texto tam={14} color={c.textoSuave}>
        {t('queVeraLaPersona')}
      </Texto>
    </>
  );
}

function EnCurso({ acuerdo }: { acuerdo: Acuerdo }) {
  const { hoy } = useDatos();
  const { responder, cancelar, enlace } = useAcuerdos();
  const { c } = useTema();
  const router = useRouter();
  const { ocupado, error, setError, enviar } = useEnvio();
  const actuales = terminosDe(acuerdo);
  const [editando, setEditando] = useState(false);
  const [nuevos, setNuevos] = useState<Terminos | null>(actuales);
  const datos = { persona: acuerdo.para, nombre: acuerdo.nombre, enlace: enlace(acuerdo) };

  if (acuerdo.estado === 'aceptado') {
    return (
      <>
        <Texto tam={24} peso={800} color={c.pagado}>
          {t('quedoAcordado')}
        </Texto>
        {actuales && <PlanCuotas terminos={actuales} hoy={hoy} />}
        <Texto tam={15}>{t('yaEnInicio')}</Texto>
        <Boton tipo="suave" texto={t('compartirAcuerdo')} onPress={() => void abrirWhatsApp(t('mensajeAcordado', datos))} />
        <Boton texto={t('volverInicio')} onPress={() => router.dismissTo('/')} />
      </>
    );
  }

  const miTurno = acuerdo.turno === 'creador';
  if (miTurno && editando) {
    return (
      <>
        <FormularioTerminos hoy={hoy} inicial={actuales ?? {}} puedeFaltar={false} alCambiar={(x) => { setNuevos(x); setError(null); }} />
        <MensajeError error={error} />
        <Boton
          texto={t('proponerAsi')}
          ocupado={ocupado}
          onPress={() => {
            if (!nuevos) return setError('terminosIncompletos');
            void enviar(async () => {
              await responder(acuerdo, nuevos);
              await abrirWhatsApp(t('mensajePropuesta', datos));
            });
          }}
        />
        <Boton tipo="enlace" texto={t('cancelar')} onPress={() => setEditando(false)} />
      </>
    );
  }

  return (
    <>
      {actuales ? (
        <View>
          <Texto tam={32} peso={800}>
            {formatoCop(actuales.monto)}
          </Texto>
          <PlanCuotas terminos={actuales} hoy={hoy} />
        </View>
      ) : (
        <Texto>{t('sinPropuesta', { persona: acuerdo.para })}</Texto>
      )}
      <MensajeError error={error} />
      {miTurno ? (
        <View style={s.grupo}>
          <Boton texto={t('aceptarAcuerdo')} ocupado={ocupado} onPress={() => void enviar(() => responder(acuerdo, null))} />
          <Boton tipo="suave" texto={t('proponerOtra')} ocupado={ocupado} onPress={() => setEditando(true)} />
        </View>
      ) : (
        <Boton tipo="suave" texto={t('enviarDeNuevo')} onPress={() => void abrirWhatsApp(t('mensajeAcuerdo', datos))} />
      )}
      <Boton
        tipo="peligro"
        texto={t('cancelarAcuerdo')}
        ocupado={ocupado}
        onPress={() =>
          confirmar(t('cancelarAcuerdoPregunta'), t('cancelarAcuerdoDetalle'), t('cancelarAcuerdo'), () => {
            void enviar(() => cancelar(acuerdo));
          })
        }
      />
    </>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 20, gap: 4 },
  volver: { marginLeft: -12 },
  cuerpo: { padding: 22, gap: 22 },
  grupo: { gap: 10 },
});
