import { Text, type TextProps } from 'react-native';

import { useTema } from '../tema/useTema';

export const FUENTES = {
  400: 'Onest_400Regular',
  600: 'Onest_600SemiBold',
  700: 'Onest_700Bold',
  800: 'Onest_800ExtraBold',
} as const;

interface Props extends TextProps {
  tam?: number;
  peso?: keyof typeof FUENTES;
  color?: string;
}

export function Texto({ tam = 16, peso = 400, color, style, ...resto }: Props) {
  const { c } = useTema();
  return (
    <Text
      {...resto}
      style={[
        {
          fontFamily: FUENTES[peso],
          fontSize: tam,
          lineHeight: Math.round(tam * (tam >= 24 ? 1.18 : 1.4)),
          color: color ?? c.texto,
        },
        style,
      ]}
    />
  );
}
