import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { aDate, aFecha, diasDelMes, fechaLarga, mayuscula, nombreMes } from '../dominio/fechas';
import type { Fecha } from '../dominio/tipos';
import { useTema } from '../tema/useTema';
import { BotonIcono } from './controles';
import { Texto } from './Texto';

interface Props {
  hoy: Fecha;
  elegida: Fecha | null;
  alElegir(fecha: Fecha): void;
}

export function Calendario({ hoy, elegida, alElegir }: Props) {
  const { c } = useTema();
  const [mes, setMes] = useState(() => {
    const d = aDate(elegida ?? hoy);
    return { anio: d.getFullYear(), mes: d.getMonth() };
  });
  const mover = (n: number) => {
    const d = new Date(mes.anio, mes.mes + n, 1);
    setMes({ anio: d.getFullYear(), mes: d.getMonth() });
  };
  // La semana empieza el lunes.
  const vacios = (new Date(mes.anio, mes.mes, 1).getDay() + 6) % 7;
  const total = diasDelMes(mes.anio, mes.mes);
  const semanas = Array.from({ length: Math.ceil((vacios + total) / 7) }, (_, fila) =>
    Array.from({ length: 7 }, (_, col) => {
      const dia = fila * 7 + col - vacios + 1;
      return dia >= 1 && dia <= total ? dia : null;
    }),
  );
  const titulo = `${mayuscula(nombreMes(mes.mes))} ${mes.anio}`;

  return (
    <View style={[s.caja, { backgroundColor: c.suave }]}>
      <View style={s.fila}>
        <BotonIcono nombre="volver" etiqueta="Mes anterior" color={c.texto} onPress={() => mover(-1)} />
        <Texto peso={700} style={s.titulo} accessibilityLiveRegion="polite">
          {titulo}
        </Texto>
        <BotonIcono nombre="siguiente" etiqueta="Mes siguiente" color={c.texto} onPress={() => mover(1)} />
      </View>
      <View style={s.fila} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
          <Texto key={i} tam={13} color={c.textoSuave} style={s.letra}>
            {d}
          </Texto>
        ))}
      </View>
      {semanas.map((semana, i) => (
        <View key={i} style={s.fila}>
          {semana.map((dia, j) => {
            if (!dia) return <View key={j} style={s.dia} />;
            const fecha = aFecha(new Date(mes.anio, mes.mes, dia));
            const activa = fecha === elegida;
            return (
              <Pressable
                key={j}
                accessibilityRole="button"
                accessibilityLabel={fechaLarga(fecha, hoy)}
                accessibilityState={{ selected: activa }}
                onPress={() => alElegir(fecha)}
                style={[s.dia, activa && { backgroundColor: c.seleccion }]}
              >
                <Texto
                  tam={15}
                  peso={fecha === hoy || activa ? 800 : 400}
                  color={activa ? c.sobreSeleccion : fecha === hoy ? c.enlace : c.texto}
                >
                  {dia}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  caja: { borderRadius: 16, padding: 8 },
  fila: { flexDirection: 'row', alignItems: 'center' },
  titulo: { flex: 1, textAlign: 'center' },
  letra: { flex: 1, textAlign: 'center' },
  dia: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
