import { Pressable, StyleSheet, View } from 'react-native';

import { enPesos, formatoCop, formatoUsd } from '../dominio/dinero';
import { aFecha, fechaCorta } from '../dominio/fechas';
import type { Fecha, Pago, Tasa } from '../dominio/tipos';
import { t } from '../idioma';
import { useTema } from '../tema/useTema';
import { Icono } from './Icono';
import { Texto } from './Texto';

interface Props {
  pago: Pago;
  hoy: Fecha;
  tasa: Tasa | null;
  /** Algo que pide atención, como una propuesta por responder. */
  nota?: string;
  alMarcar(): void;
  alAbrir(): void;
}

export function FilaPago({ pago, hoy, tasa, nota, alMarcar, alAbrir }: Props) {
  const { c } = useTema();
  const pagado = pago.pagadoEn !== null;
  const pesos = pagado ? pago.pagadoCop : enPesos(pago, tasa);
  const falta = pago.monto === null && !pagado;
  const vencido = !pagado && pago.vence !== null && pago.vence < hoy;

  const cuando = pagado
    ? fechaCorta(aFecha(new Date(pago.pagadoEn!)), hoy)
    : pago.vence
      ? fechaCorta(pago.vence, hoy)
      : t('sinFecha');
  const dolares = pago.moneda === 'USD' && pago.monto !== null ? formatoUsd(pago.monto) : null;
  const valor =
    pesos !== null
      ? `${dolares && !pagado ? '≈ ' : ''}${formatoCop(pesos)}`
      : falta || pagado
        ? t('sinValor')
        : dolares!;
  const detalle = dolares && valor !== dolares ? `${cuando}, ${dolares}` : cuando;

  return (
    <View style={[s.fila, falta && { backgroundColor: c.pendienteSuave }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: pagado }}
        accessibilityLabel={t(pagado ? 'marcarNoPagado' : 'marcarPagado', { nombre: pago.nombre })}
        onPress={alMarcar}
        style={s.toque}
      >
        <View
          style={[
            s.circulo,
            { borderColor: pagado ? c.pagado : c.texto, backgroundColor: pagado ? c.pagado : 'transparent' },
          ]}
        >
          {pagado && <Icono nombre="listo" color={c.sobrePagado} tam={16} grueso={3.4} />}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={alAbrir} style={s.cuerpo}>
        <View style={s.textos}>
          <Texto peso={600} numberOfLines={2}>
            {pago.nombre}
          </Texto>
          <Texto tam={13} color={vencido ? c.vencido : c.textoSuave}>
            {detalle}
          </Texto>
          {nota && !pagado && (
            <Texto tam={13} peso={700} color={c.enlace}>
              {nota}
            </Texto>
          )}
        </View>
        <View style={falta && [s.etiqueta, { backgroundColor: c.pendiente }]}>
          <Texto
            tam={falta || valor === t('sinValor') ? 13 : 15}
            peso={700}
            color={falta ? c.sobrePendiente : pagado ? c.textoSuave : c.texto}
          >
            {valor}
          </Texto>
        </View>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingRight: 10 },
  toque: { width: 48, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  circulo: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cuerpo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 6 },
  textos: { flex: 1 },
  etiqueta: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
});
