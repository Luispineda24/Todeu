import type { ExpoConfig } from 'expo/config';

import identidad from './identidad.json';

// El nombre, el identificador y la versión se cambian en identidad.json.
const config: ExpoConfig = {
  name: identidad.nombre,
  slug: identidad.slug,
  scheme: identidad.esquema,
  version: identidad.version,
  // Solo celular: la base de datos y los avisos no están preparados para web.
  platforms: ['ios', 'android'],
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icono.png',
  ios: {
    bundleIdentifier: identidad.idApp,
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'es',
      CFBundleLocalizations: ['es'],
    },
  },
  android: {
    package: identidad.idApp,
    adaptiveIcon: {
      foregroundImage: './assets/icono-frente.png',
      monochromeImage: './assets/icono-mono.png',
      backgroundColor: '#1f3dd6',
    },
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    [
      'expo-splash-screen',
      { image: './assets/inicio.png', imageWidth: 140, backgroundColor: '#1f3dd6' },
    ],
    ['expo-notifications', { icon: './assets/aviso.png', color: '#1f3dd6' }],
  ],
  experiments: { typedRoutes: true },
};

export default config;
