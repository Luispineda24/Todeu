import Svg, { Path } from 'react-native-svg';

const TRAZOS = {
  volver: 'M15 5l-7 7 7 7',
  siguiente: 'M9 5l7 7-7 7',
  cerrar: 'M6 6l12 12M18 6L6 18',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  listo: 'M5 12.5l5 5 9-11',
  salir: 'M7 17L17 7M8 7h9v9',
  ajustes: 'M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
} as const;

interface Props {
  nombre: keyof typeof TRAZOS;
  color: string;
  tam?: number;
  grueso?: number;
}

/** Siempre acompaña a un texto o a un botón con etiqueta, por eso no se anuncia. */
export function Icono({ nombre, color, tam = 24, grueso = 2.4 }: Props) {
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" fill="none">
      <Path
        d={TRAZOS[nombre]}
        stroke={color}
        strokeWidth={grueso}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
