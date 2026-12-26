# Todeu

Todo lo que debes, en un solo lugar. App para personas en Colombia, hecha con React Native y Expo SDK 58.

## Arrancar

Necesitas Node 22.13 o superior.

```bash
npm install
npx expo install --fix   # ajusta cada paquete a la versión exacta de Expo
npm run probar           # pruebas de fechas, dinero, avisos y base de datos
npm run revisar          # revisión de tipos
npx expo start           # escanea el código con Expo Go
```

Prueba los avisos con una versión de desarrollo, no con Expo Go: `npm run ios` (Xcode 26.4 o superior) o `npm run android` (Android Studio).

## Dónde se cambia cada cosa

| Qué | Dónde |
| --- | --- |
| Nombre, identificador y versión | `identidad.json` |
| Íconos y pantalla de inicio | `assets/` |
| Permisos y configuración de tiendas | `app.config.ts` |
| Colores claro y oscuro | `src/tema/colores.ts` |
| Todos los textos | `src/idioma/es.ts` |
| Avisos: cuándo salen y qué dicen | `src/dominio/avisos.ts` |
| Tablas de la base de datos | `src/datos/repositorio.ts` |

`idApp` no se puede cambiar después de publicar en las tiendas. Decídelo antes.

## Cómo está organizado

- `src/app`: pantallas. Cada archivo es una ruta.
- `src/ui`: botones, campos, calendario y filas.
- `src/dominio`: reglas puras, sin nada del celular. Es lo que cubren las pruebas.
- `src/datos`: base de datos, TRM y avisos del celular.

## Reglas que conviene respetar

- Un pago solo necesita nombre. Monto, fecha y categoría son opcionales.
- La app nunca mueve dinero: abre la página de la empresa o del banco.
- Los avisos no muestran montos, porque se ven con el celular bloqueado.
- Un pago sin valor nunca se suma como cero: se cuenta aparte.
- Cada color tiene un solo significado (ver `colores.ts`).
- Una migración ya publicada no se edita: se agrega otra al final.

El plan completo está en [docs/FASES.md](docs/FASES.md).
