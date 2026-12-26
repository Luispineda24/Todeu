import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { useTema } from '../tema/useTema';
import { Icono } from './Icono';
import { FUENTES, Texto } from './Texto';

const opacidad = ({ pressed }: { pressed: boolean }) => (pressed ? 0.75 : 1);

interface BotonProps {
  texto: string;
  onPress(): void;
  tipo?: 'accion' | 'pagado' | 'suave' | 'enlace' | 'peligro';
  icono?: 'mas' | 'salir';
  ocupado?: boolean;
}

export function Boton({ texto, onPress, tipo = 'accion', icono, ocupado }: BotonProps) {
  const { c } = useTema();
  const [fondo, tinta] = {
    accion: [c.accion, c.sobreAccion],
    pagado: [c.pagado, c.sobrePagado],
    suave: [c.suave, c.texto],
    enlace: ['transparent', c.enlace],
    peligro: ['transparent', c.vencido],
  }[tipo];
  const plano = fondo === 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!ocupado }}
      disabled={ocupado}
      onPress={onPress}
      style={(e) => [
        s.boton,
        { backgroundColor: fondo, minHeight: plano ? 48 : 56, opacity: ocupado ? 0.6 : opacidad(e) },
      ]}
    >
      {icono === 'mas' && <Icono nombre="mas" color={tinta} tam={20} grueso={3} />}
      <Texto tam={plano ? 16 : 17} peso={700} color={tinta} style={s.centrado}>
        {texto}
      </Texto>
      {icono === 'salir' && <Icono nombre="salir" color={tinta} tam={20} />}
    </Pressable>
  );
}

interface BotonIconoProps {
  nombre: 'volver' | 'cerrar' | 'ajustes' | 'menos' | 'mas' | 'siguiente';
  etiqueta: string;
  color: string;
  onPress(): void;
  fondo?: string;
  inactivo?: boolean;
}

export function BotonIcono({ nombre, etiqueta, color, onPress, fondo, inactivo }: BotonIconoProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: !!inactivo }}
      disabled={inactivo}
      onPress={onPress}
      style={(e) => [s.icono, { backgroundColor: fondo, opacity: inactivo ? 0.35 : opacidad(e) }]}
    >
      <Icono nombre={nombre} color={color} />
    </Pressable>
  );
}

interface OpcionesProps<T extends string> {
  opciones: readonly { valor: T; texto: string }[];
  elegida: T | null;
  alElegir(valor: T): void;
  /** Reparte el ancho en partes iguales. */
  parejas?: boolean;
}

export function Opciones<T extends string>({ opciones, elegida, alElegir, parejas }: OpcionesProps<T>) {
  const { c } = useTema();
  return (
    <View style={s.opciones} accessibilityRole="radiogroup">
      {opciones.map((o) => {
        const activa = o.valor === elegida;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityState={{ checked: activa }}
            onPress={() => alElegir(o.valor)}
            style={(e) => [
              s.opcion,
              parejas && s.pareja,
              { backgroundColor: activa ? c.seleccion : c.suave, opacity: opacidad(e) },
            ]}
          >
            <Texto tam={15} peso={600} color={activa ? c.sobreSeleccion : c.texto} style={s.centrado}>
              {o.texto}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Campo({ etiqueta, style, ...resto }: TextInputProps & { etiqueta: string }) {
  const { c, esOscuro } = useTema();
  return (
    <TextInput
      accessibilityLabel={etiqueta}
      placeholderTextColor={c.textoSuave}
      keyboardAppearance={esOscuro ? 'dark' : 'light'}
      {...resto}
      style={[
        s.campo,
        { borderColor: c.texto, color: c.texto, backgroundColor: c.fondo, fontFamily: FUENTES[600] },
        style,
      ]}
    />
  );
}

export function Interruptor(props: { texto: string; activo: boolean; alCambiar(v: boolean): void }) {
  const { c } = useTema();
  return (
    <View style={s.interruptor}>
      <Texto peso={600} style={s.crece}>
        {props.texto}
      </Texto>
      <Switch
        accessibilityLabel={props.texto}
        value={props.activo}
        onValueChange={props.alCambiar}
        trackColor={{ true: c.accion, false: '#7a7f9c' }}
        thumbColor="#ffffff"
      />
    </View>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={s.seccion}>
      <Texto tam={15} peso={700} accessibilityRole="header">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  centrado: { textAlign: 'center' },
  icono: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
  pareja: { flex: 1 },
  campo: { minHeight: 52, borderWidth: 2, borderRadius: 12, paddingHorizontal: 14, fontSize: 17 },
  interruptor: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 12 },
  crece: { flex: 1 },
  seccion: { gap: 10 },
});
