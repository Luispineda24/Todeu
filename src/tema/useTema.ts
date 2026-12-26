import { useColorScheme } from 'react-native';

import { useDatos } from '../datos/Proveedor';
import { claro, oscuro, type Colores } from './colores';

export function useTema(): { c: Colores; esOscuro: boolean } {
  const delCelular = useColorScheme();
  const { tema } = useDatos().ajustes;
  const esOscuro = tema === 'sistema' ? delCelular === 'dark' : tema === 'oscuro';
  return { c: esOscuro ? oscuro : claro, esOscuro };
}
