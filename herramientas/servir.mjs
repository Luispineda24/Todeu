// Muestra la carpeta web en la red local. Solo para desarrollar.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const raiz = join(import.meta.dirname, '..', 'web');

createServer(async (pedido, respuesta) => {
  try {
    const ruta = normalize(decodeURIComponent(new URL(pedido.url, 'http://x').pathname));
    const archivo = join(raiz, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    const tipo = TIPOS[extname(archivo)];
    if (!archivo.startsWith(raiz) || !tipo) throw new Error('No existe');
    const contenido = await readFile(archivo);
    respuesta.writeHead(200, { 'content-type': `${tipo}; charset=utf-8`, 'cache-control': 'no-store' });
    respuesta.end(contenido);
  } catch {
    respuesta.writeHead(404).end('No existe');
  }
})
  .on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? 'El puerto 8090 está ocupado: quizá la página ya está abierta en otra terminal.' : e);
    process.exit(1);
  })
  .listen(8090, () => console.log('Página de los acuerdos en http://127.0.0.1:8090'));
