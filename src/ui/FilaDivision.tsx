import { Pressable, StyleSheet, View } from 'react-native';

import { formatoCop } from '../dominio/dinero';
import { faltaPorCobrar, miParte } from '../dominio/division';
import type { Division } from '../dominio/tipos';
import { t } from '../idioma';
import { useTema } from '../tema/useTema';
import { Texto } from './Texto';

export function FilaDivision({ division, alAbrir }: { division: Division; alAbrir(): void }) {
  const { c } = useTema();
  const falta = faltaPorCobrar(division);
  const deben = division.partes.filter((p) => !p.pagadaEn).map((p) => p.persona);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={alAbrir}
      style={[s.fila, { backgroundColor: falta ? c.suave : 'transparent' }]}
    >
      <View style={s.textos}>
        <Texto peso={600} numberOfLines={2}>
          {division.nombre}
        </Texto>
        <Texto tam={13} color={c.textoSuave} numberOfLines={1}>
          {falta ? deben.join(', ') : t('tuParteFue')}
        </Texto>
      </View>
      <Texto tam={15} peso={700} color={falta ? c.texto : c.textoSuave}>
        {falta ? `+${formatoCop(falta)}` : formatoCop(miParte(division))}
      </Texto>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  textos: { flex: 1 },
});
