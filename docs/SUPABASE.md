# Configurar Supabase

Empieza solo con el correo. Google, Apple y celular se suman después, uno por uno.

Mientras no exista el archivo `.env`, Todeu funciona igual que antes, sin la opción de cuenta.

Hay dos caminos. Para desarrollar basta el primero; el segundo hace falta cuando otras personas vayan a usar la app.

# A. En tu Mac (para desarrollar)

No cuenta para el límite de proyectos de Supabase y no tiene el tope de correos de la nube.

1. Instala y abre **OrbStack** o **Docker Desktop**.
2. En la carpeta `todeu` corre `npx supabase start`. La primera vez descarga varios componentes y puede tardar. La tabla y las plantillas de correo se crean solas; no corras `supabase init`.
3. Al terminar muestra una clave que empieza por `sb_publishable_`. Cópiala.
4. Averigua la dirección de tu Mac en la red wifi: `ipconfig getifaddr en0`
5. Corre `cp .env.ejemplo .env` y complétalo así, con tu dirección y tu clave:

```
EXPO_PUBLIC_SUPABASE_URL=http://192.168.1.20:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_ENTRADAS=correo
```

6. Reinicia con `npx expo start --clear`.
7. Entra en la app con cualquier correo, aunque sea inventado. El mensaje no sale a internet: abre `http://127.0.0.1:54324` en el Mac y copia el código.

| Para | Comando o dirección |
| --- | --- |
| Ver la base de datos | `http://127.0.0.1:54323` |
| Detener y conservar los datos | `npx supabase stop` |
| Borrar todo y empezar de cero | `npx supabase db reset` |

**Si algo falla**

- *No hay conexión en el celular:* el celular y el Mac deben estar en la misma wifi. No uses `localhost` ni `127.0.0.1` en `.env`: en el celular eso apunta al propio celular.
- *Dejó de conectar otro día:* la dirección del Mac pudo cambiar. Repite los pasos 4 a 6.
- *Un puerto está ocupado:* tienes otro proyecto local abierto. Detenlo con `npx supabase stop` desde su carpeta.

Úsalo solo en una wifi de confianza y con datos de prueba: las claves locales son conocidas.

# B. En la nube (para otras personas)

El plan gratis permite dos proyectos activos y los pausados no cuentan. Si llegaste al límite, pausa uno que no uses. Los datos de tu Mac no pasan solos a la nube.

## 1. Crear el proyecto

1. Entra a [supabase.com](https://supabase.com), crea un proyecto y guarda la contraseña de la base en un lugar seguro.
2. Abre **SQL Editor**, pega todo el contenido de `supabase/migrations/20261225000000_respaldos.sql` y ejecútalo una sola vez.

## 2. Conectar la app

1. En la carpeta `todeu` corre `cp .env.ejemplo .env`.
2. Completa `.env` con la **Project URL** y la **Publishable key** de tu proyecto.
3. Reinicia con `npx expo start --clear`.

La clave **secret** (o `service_role`) nunca va en la app ni en un chat: permite leer los datos de todos.

## 3. Entrar con correo

En **Authentication**, abre las plantillas de correo. En estas tres, reemplaza el enlace por el código `{{ .Token }}`:

- **Magic link or OTP**: personas que ya entraron antes.
- **Confirm sign up**: personas nuevas.
- **Change email address**: agregar un correo a una cuenta existente.

Ejemplo de texto:

```html
<p>Tu código para entrar a Todeu es:</p>
<h1>{{ .Token }}</h1>
<p>Si no lo pediste, ignora este mensaje.</p>
```

**Límite importante:** el correo incluido en Supabase envía 2 mensajes por hora y solo a los miembros de tu organización. Para probar, usa el correo con el que creaste Supabase. Antes de que entren otras personas, configura un servicio de correo propio en **SMTP Settings**.

## 4. Entrar con Google

1. En Google Cloud, crea un cliente OAuth de tipo **Web** con esta dirección de retorno: `https://TU-PROYECTO.supabase.co/auth/v1/callback`
2. En Supabase, activa **Google** y pega el Client ID y el Client Secret.
3. En **URL Configuration**, agrega `todeu://**` a las Redirect URLs. Para probar con Expo Go agrega también `exp://**`, y quítala antes de publicar.
4. En `.env`: `EXPO_PUBLIC_ENTRADAS=correo,google`

## 5. Entrar con Apple

Necesita la cuenta de desarrollador de Apple de pago. Si publicas en iPhone con Google activo, planea tener también Apple.

1. En Apple Developer, crea un **Services ID** con la misma dirección de retorno del paso 4.
2. En Supabase, activa **Apple** y sigue su [guía oficial](https://supabase.com/docs/guides/auth/social-login/auth-apple).
3. En `.env`, agrega `apple` a `EXPO_PUBLIC_ENTRADAS`.

La clave que se genera para Apple vence cada seis meses: pon un recordatorio para renovarla.

## 6. Entrar con celular

Cada mensaje de texto cuesta, así que déjalo para el final.

1. Crea una cuenta con un proveedor de mensajes compatible, como Twilio.
2. En Supabase, activa **Phone** y completa sus datos.
3. Pon límites de envío y activa un captcha antes de abrirlo al público: hay ataques que piden códigos en masa para generar cobros.
4. En `.env`, agrega `celular` a `EXPO_PUBLIC_ENTRADAS`.

## Bueno saber

- El plan gratis pausa el proyecto tras una semana sin uso.
- La base está protegida para que un usuario no lea ni cambie la copia de otro. Quien administra el proyecto de Supabase sí puede ver los datos: eso debe quedar claro en la política de privacidad.
