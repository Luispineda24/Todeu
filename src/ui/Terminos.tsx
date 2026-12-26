import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FRECUENCIAS, MAXIMO_CUOTAS, planCuotas, type Frecuencia, type Terminos } from '../dominio/acuerdo';
import { aEntrada, formatoCop, leerEntrada, limpiarEntrada } from '../dominio/dinero';
import { fechaCorta, mayuscula, fechaLarga } from '../dominio/fechas';
import type { Fecha } from '../dominio/tipos';
import { t } from '../idioma';
import { useTema } from '../tema/useTema';
import { Calendario } from './Calendario';
import { BotonIcono, Boton, Campo, Opciones, Seccion } from './controles';
import { Texto } from './Texto';

/** Lista de cuotas con su fecha y su valor. */
export function PlanCuotas({ terminos, hoy }: { terminos: Terminos; hoy: Fecha }) {
  const { c } = useTema();
  return (
    <View>
      {planCuotas(terminos).map((q) => (
        <View key={q.fecha} style={[s.cuota, { borderColor: c.linea }]}>
          <Texto style={s.crece}>{mayuscula(fechaLarga(q.fecha, hoy))}</Texto>
          <Texto peso={700}>{formatoCop(q.monto)}</Texto>
        </View>
      ))}
    </View>
  );
}

interface Props {
  hoy: Fecha;
  inicial: Partial<Terminos>;
  /** Permite dejar el valor y la fecha para que los proponga la otra persona. */
  puedeFaltar: boolean;
  alCambiar(terminos: Terminos | null, incompleto: boolean): void;
}

export function FormularioTerminos({ hoy, inicial, puedeFaltar, alCambiar }: Props) {
  const [entrada, setEntrada] = useState(aEntrada(inicial.monto ?? null, 'COP'));
  const [cuotas, setCuotas] = useState(inicial.cuotas ?? 1);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(inicial.frecuencia ?? 'mensual');
  const [primera, setPrimera] = useState<Fecha | null>(inicial.primera ?? null);
  const [verCalendario, setVerCalendario] = useState(false);

  const armar = (x: { entrada: string; cuotas: number; frecuencia: Frecuencia; primera: Fecha | null }) => {
    const monto = leerEntrada(x.entrada, 'COP');
    return monto !== null && x.primera !== null && monto >= x.cuotas
      ? { monto, cuotas: x.cuotas, frecuencia: x.frecuencia, primera: x.primera }
      : null;
  };
  const cambiar = (nuevo: Partial<{ entrada: string; cuotas: number; frecuencia: Frecuencia; primera: Fecha | null }>) => {
    const x = { entrada, cuotas, frecuencia, primera, ...nuevo };
    setEntrada(x.entrada);
    setCuotas(x.cuotas);
    setFrecuencia(x.frecuencia);
    setPrimera(x.primera);
    const terminos = armar(x);
    // Una sola de las dos cosas no alcanza para armar un plan.
    alCambiar(terminos, terminos === null && (!puedeFaltar || x.entrada !== '' || x.primera !== null));
  };
  const terminos = armar({ entrada, cuotas, frecuencia, primera });

  return (
    <>
      <Seccion titulo={t(puedeFaltar ? 'cuantoOpcional' : 'cuantoEs')}>
        <Campo
          etiqueta={t('cuantoEs')}
          placeholder="$ 0"
          keyboardType="number-pad"
          value={entrada}
          onChangeText={(x) => cambiar({ entrada: limpiarEntrada(x, 'COP') })}
          style={s.monto}
        />
      </Seccion>
      <Seccion titulo={t('enCuantosPagos')}>
        <View style={s.pasos}>
          <Paso nombre="menos" etiqueta={t('menosPagos')} inactivo={cuotas <= 1} onPress={() => cambiar({ cuotas: cuotas - 1 })} />
          <Texto tam={22} peso={800} style={s.numero} accessibilityLiveRegion="polite">
            {cuotas}
          </Texto>
          <Paso nombre="mas" etiqueta={t('masPagos')} inactivo={cuotas >= MAXIMO_CUOTAS} onPress={() => cambiar({ cuotas: cuotas + 1 })} />
        </View>
        {cuotas > 1 && (
          <Opciones<Frecuencia>
            parejas
            opciones={FRECUENCIAS.map((f) => ({ valor: f, texto: t(f) }))}
            elegida={frecuencia}
            alElegir={(f) => cambiar({ frecuencia: f })}
          />
        )}
      </Seccion>
      <Seccion titulo={t(cuotas > 1 ? 'primerPago' : 'cuandoSePaga')}>
        <Boton
          tipo="suave"
          texto={primera ? fechaCorta(primera, hoy) : t('elegirFecha')}
          onPress={() => setVerCalendario(!verCalendario)}
        />
        {verCalendario && (
          <Calendario
            hoy={hoy}
            elegida={primera}
            alElegir={(f) => {
              setVerCalendario(false);
              cambiar({ primera: f < hoy ? hoy : f });
            }}
          />
        )}
      </Seccion>
      {terminos && <PlanCuotas terminos={terminos} hoy={hoy} />}
    </>
  );
}

function Paso(props: { nombre: 'mas' | 'menos'; etiqueta: string; inactivo: boolean; onPress(): void }) {
  const { c } = useTema();
  return <BotonIcono {...props} color={c.texto} fondo={c.suave} />;
}

const s = StyleSheet.create({
  crece: { flex: 1 },
  cuota: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderBottomWidth: 1 },
  monto: { fontSize: 22 },
  pasos: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  numero: { minWidth: 48, textAlign: 'center' },
});
