// Conecta la app y la página web con el Supabase de este computador.
// Uso: npm run local   (con `npx supabase start` ya corriendo)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';

const PUERTO_WEB = 8090;
const salir = (mensaje) => {
  console.error(`\n${mensaje}\n`);
  process.exit(1);
};

/** Dirección de este computador en la wifi: el celular no puede usar localhost. */
export function direccionLocal(redes = networkInterfaces()) {
  const todas = Object.entries(redes).flatMap(([nombre, lista]) =>
    (lista ?? []).filter((x) => x.family === 'IPv4' && !x.internal).map((x) => ({ nombre, ip: x.address })),
  );
  const privadas = todas.filter((x) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x.ip));
  // en0 es la wifi en los Mac; las redes de Docker no sirven para el celular.
  return (privadas.find((x) => x.nombre === 'en0') ?? privadas.find((x) => /^(en|eth|wl)/.test(x.nombre)))?.ip;
}

/** Cambia o agrega variables sin tocar el resto del archivo. */
export function actualizarEnv(texto, valores) {
  let salida = texto;
  for (const [clave, valor] of Object.entries(valores)) {
    const linea = `${clave}=${valor}`;
    const buscar = new RegExp(`^${clave}=.*$`, 'm');
    salida = buscar.test(salida) ? salida.replace(buscar, () => linea) : `${salida.replace(/\n*$/, salida ? '\n' : '')}${linea}\n`;
  }
  return salida;
}

if (process.argv[1]?.endsWith('local.mjs')) {
  const env = existsSync('.env') ? readFileSync('.env', 'utf8') : '';
  if (/^EXPO_PUBLIC_SUPABASE_URL=https:/m.test(env) && !process.argv.includes('--cambiar')) {
    salir('Tu .env apunta a un proyecto en la nube. Para pasar al local corre: npm run local -- --cambiar');
  }

  let estado;
  try {
    estado = execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    salir('Supabase no está corriendo. Abre OrbStack o Docker y corre: npx supabase start');
  }
  const clave = estado.match(/sb_publishable_[\w-]+/)?.[0] ?? estado.match(/^ANON_KEY="?([^"\n]+)/m)?.[1];
  if (!clave) salir('No encontré la clave publishable. Actualiza Supabase: npx supabase@latest start');
  const ip = direccionLocal();
  if (!ip) salir('No encontré la dirección de este computador. ¿Está conectado a la wifi?');

  const url = `http://${ip}:54321`;
  const entradas = env.match(/^EXPO_PUBLIC_ENTRADAS=(.+)$/m)?.[1] ?? 'correo';
  writeFileSync('.env', actualizarEnv(env, {
    EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: clave,
    EXPO_PUBLIC_ENTRADAS: entradas,
    EXPO_PUBLIC_ENLACE_WEB: `http://${ip}:${PUERTO_WEB}`,
  }));
  writeFileSync('web/config.js', `export const URL_SUPABASE = '${url}';\nexport const CLAVE = '${clave}';\n`);

  console.log(`
Listo. Quedaron configurados .env y web/config.js con la dirección ${ip}.

Ahora, en dos terminales:
  npm run pagina               página de los acuerdos
  npx expo start --clear       la app

Correos con los códigos:  http://127.0.0.1:54324
Base de datos:            http://127.0.0.1:54323

Si cambias de wifi, corre de nuevo: npm run local`);
}
