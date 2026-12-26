import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { normalizarCelular, normalizarCorreo } from '../dominio/contacto';
import { t, type Clave } from '../idioma';
import { ENTRADAS } from '../nube/cliente';
import { useCuenta, type EstadoCopia, type Via } from '../nube/Cuenta';
import { textoDeError } from '../nube/errores';
import { useTema } from '../tema/useTema';
import { confirmar } from '../ui/avisar';
import { Boton, BotonIcono, Campo, Opciones, Seccion } from '../ui/controles';
import { Texto } from '../ui/Texto';

const TEXTO_COPIA: Record<EstadoCopia, Clave> = {
  esperando: 'copiaGuardando',
  guardando: 'copiaGuardando',
  listo: 'copiaLista',
  pendiente: 'copiaPendiente',
  'otra-cuenta': 'copiaOtraCuenta',
  'app-vieja': 'copiaAppVieja',
};

export default function Cuenta() {
  const { usuario, disponible } = useCuenta();
  const { c } = useTema();
  const router = useRouter();
  const margen = useSafeAreaInsets();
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
          {t(usuario ? 'tuCuenta' : 'guardaCopia')}
        </Texto>
        <Texto tam={15} color={c.sobreCabecera}>
          {usuario ? [usuario.email, usuario.phone && `+${usuario.phone.replace(/^\+/, '')}`].filter(Boolean).join('\n') : t('paraQueCuenta')}
        </Texto>
      </View>
      <ScrollView
        contentContainerStyle={[s.cuerpo, { paddingBottom: margen.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {!disponible ? <Texto>{t('cuentaNoDisponible')}</Texto> : usuario ? <ConCuenta /> : <Entrar />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Ejecuta una acción de la cuenta mostrando espera y error en un solo lugar. */
function useAccion() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<Clave | null>(null);
  const hacer = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      return true;
    } catch (e) {
      console.warn(e);
      setError(textoDeError(e));
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { ocupado, error, setError, hacer };
}

function MensajeError({ error }: { error: Clave | null }) {
  const { c } = useTema();
  return error ? (
    <Texto tam={15} peso={600} color={c.vencido} accessibilityLiveRegion="polite">
      {t(error)}
    </Texto>
  ) : null;
}

function Entrar() {
  const { entrarCon } = useCuenta();
  const { c } = useTema();
  const { ocupado, error, hacer } = useAccion();
  const vias = ENTRADAS.filter((e): e is Via => e === 'correo' || e === 'celular');
  const [via, setVia] = useState<Via>(vias[0] ?? 'correo');

  return (
    <>
      {ENTRADAS.includes('google') && (
        <Boton tipo="suave" texto={t('entrarGoogle')} ocupado={ocupado} onPress={() => void hacer(() => entrarCon('google'))} />
      )}
      {ENTRADAS.includes('apple') && (
        <Boton tipo="suave" texto={t('entrarApple')} ocupado={ocupado} onPress={() => void hacer(() => entrarCon('apple'))} />
      )}
      <MensajeError error={error} />
      {vias.length > 1 && (
        <Opciones<Via>
          parejas
          opciones={vias.map((v) => ({ valor: v, texto: t(v) }))}
          elegida={via}
          alElegir={setVia}
        />
      )}
      {vias.length > 0 && <ConCodigo key={via} via={via} />}
      <Texto tam={14} color={c.textoSuave}>
        {t('alEntrar')}
      </Texto>
    </>
  );
}

function ConCodigo({ via, alTerminar }: { via: Via; alTerminar?(): void }) {
  const { pedirCodigo, verificarCodigo } = useCuenta();
  const { c } = useTema();
  const { ocupado, error, setError, hacer } = useAccion();
  const [entrada, setEntrada] = useState('');
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    if (espera <= 0) return;
    const reloj = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(reloj);
  }, [espera]);

  const pedir = async (destino: string | null) => {
    if (!destino) return setError(via === 'correo' ? 'revisaCorreo' : 'revisaCelular');
    if (await hacer(() => pedirCodigo(via, destino))) {
      setEnviadoA(destino);
      setEspera(60);
    }
  };

  const verificar = async () => {
    if (codigo.length < 6) return setError('errorCodigo');
    if (await hacer(() => verificarCodigo(via, enviadoA!, codigo))) alTerminar?.();
  };

  if (enviadoA) {
    return (
      <Seccion titulo={t('escribeCodigo')}>
        <Texto tam={15}>{t('enviamosA', { destino: enviadoA })}</Texto>
        <Campo
          etiqueta={t('escribeCodigo')}
          placeholder="000000"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoFocus
          value={codigo}
          onChangeText={(x) => {
            setCodigo(x.replace(/\D/g, '').slice(0, 10));
            setError(null);
          }}
          style={s.codigo}
        />
        <MensajeError error={error} />
        <Boton texto={t('entrar')} ocupado={ocupado} onPress={() => void verificar()} />
        <Boton
          tipo="enlace"
          texto={espera > 0 ? t('otroCodigoEn', { n: espera }) : t('otroCodigo')}
          ocupado={ocupado || espera > 0}
          onPress={() => void pedir(enviadoA)}
        />
        <Boton
          tipo="enlace"
          texto={t('cambiarDestino')}
          onPress={() => {
            setEnviadoA(null);
            setCodigo('');
            setError(null);
          }}
        />
      </Seccion>
    );
  }

  return (
    <Seccion titulo={t(via === 'correo' ? 'tuCorreo' : 'tuCelular')}>
      <Campo
        etiqueta={t(via === 'correo' ? 'tuCorreo' : 'tuCelular')}
        placeholder={via === 'correo' ? 'nombre@correo.com' : '300 555 0123'}
        keyboardType={via === 'correo' ? 'email-address' : 'phone-pad'}
        autoComplete={via === 'correo' ? 'email' : 'tel'}
        autoCapitalize="none"
        autoCorrect={false}
        value={entrada}
        onChangeText={(x) => {
          setEntrada(x);
          setError(null);
        }}
      />
      <MensajeError error={error} />
      <Boton
        texto={t('enviarCodigo')}
        ocupado={ocupado}
        onPress={() => void pedir(via === 'correo' ? normalizarCorreo(entrada) : normalizarCelular(entrada))}
      />
      {via === 'celular' && (
        <Texto tam={13} color={c.textoSuave}>
          {t('otroPais')}
        </Texto>
      )}
    </Seccion>
  );
}

function ConCuenta() {
  const { usuario, copia, respaldarAhora, salir, borrarCuenta } = useCuenta();
  const { c } = useTema();
  const { ocupado, error, hacer } = useAccion();
  const [agregando, setAgregando] = useState<Via | null>(null);
  const faltan = ENTRADAS.filter(
    (e): e is Via => (e === 'correo' && !usuario?.email) || (e === 'celular' && !usuario?.phone),
  );

  return (
    <>
      <Seccion titulo={t('copiaSeguridad')}>
        <Texto color={copia === 'listo' ? c.pagado : c.texto} accessibilityLiveRegion="polite">
          {t(TEXTO_COPIA[copia])}
        </Texto>
        {copia === 'pendiente' && (
          <Boton tipo="suave" texto={t('reintentar')} onPress={() => void respaldarAhora()} />
        )}
        {copia === 'otra-cuenta' && (
          <>
            <Boton texto={t('sumarPagos')} onPress={() => void respaldarAhora('sumar')} />
            <Boton
              tipo="peligro"
              texto={t('soloCuenta')}
              onPress={() =>
                confirmar(t('soloCuentaPregunta'), t('borrarDetalle'), t('soloCuenta'), () => {
                  void respaldarAhora('reemplazar');
                })
              }
            />
          </>
        )}
        <Texto tam={14} color={c.textoSuave}>
          {t('unCelular')}
        </Texto>
      </Seccion>

      {faltan.length > 0 && (
        <Seccion titulo={t('otrasEntradas')}>
          <Texto tam={15}>{t('otrasEntradasTexto')}</Texto>
          {agregando ? (
            <ConCodigo key={agregando} via={agregando} alTerminar={() => setAgregando(null)} />
          ) : (
            faltan.map((v) => (
              <Boton
                key={v}
                tipo="suave"
                texto={t(v === 'correo' ? 'agregarCorreo' : 'agregarCelular')}
                onPress={() => setAgregando(v)}
              />
            ))
          )}
        </Seccion>
      )}

      <View>
        <MensajeError error={error} />
        <Boton tipo="enlace" texto={t('salirCuenta')} ocupado={ocupado} onPress={() => void hacer(salir)} />
        <Boton
          tipo="peligro"
          texto={t('borrarCuenta')}
          ocupado={ocupado}
          onPress={() =>
            confirmar(t('borrarCuentaPregunta'), t('borrarCuentaDetalle'), t('borrarCuenta'), () => {
              void hacer(borrarCuenta);
            })
          }
        />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  cabecera: { paddingHorizontal: 22, paddingBottom: 22, gap: 4 },
  volver: { marginLeft: -12 },
  cuerpo: { padding: 22, gap: 22 },
  codigo: { fontSize: 26, textAlign: 'center' },
});
