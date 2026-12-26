import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { crearRepositorio, type Repositorio } from '../src/datos/repositorio';
import { CopiaMasNueva } from '../src/dominio/copia';
import { normalizarCelular, normalizarCorreo } from '../src/dominio/contacto';
import type { DatosPago } from '../src/dominio/tipos';
import { respaldar, type EnFila, type Remoto } from '../src/nube/respaldo';

const AHORA = new Date(2026, 11, 25, 12);
let ids = 0;

async function celular() {
  const db = new DatabaseSync(':memory:');
  const repo = crearRepositorio(
    {
      ejecutar: async (sql) => db.exec(sql),
      correr: async (sql, v) => void db.prepare(sql).run(...v),
      leer: async <T,>(sql: string, v: (string | number | null)[] = []) => db.prepare(sql).all(...v) as T[],
      enTransaccion: async (tarea) => {
        db.exec('BEGIN');
        try {
          await tarea();
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    },
    () => `n${++ids}`,
  );
  await repo.preparar();
  const enFila: EnFila = (tarea) => tarea(repo);
  return { repo, enFila };
}

/** Se comporta como guardar_respaldo en Supabase. */
function nube(): Remoto & { fila: { datos: string; revision: number } | null } {
  return {
    fila: null,
    async leer() {
      return this.fila && { datos: JSON.parse(this.fila.datos), revision: this.fila.revision };
    },
    async guardar(datos, revision) {
      if ((this.fila?.revision ?? 0) !== revision) return null;
      this.fila = { datos: JSON.stringify(datos), revision: revision + 1 };
      return revision + 1;
    },
  };
}

const pago = (nombre: string, cambios: Partial<DatosPago> = {}): DatosPago => ({
  nombre, categoria: 'casa', monto: null, moneda: 'COP', vence: null, repite: false,
  referencia: '', enlace: '', ...cambios,
});
const nombres = async (r: Repositorio) => (await r.pagos()).map((p) => p.nombre).sort();

test('un celular nuevo recupera todo al entrar', async () => {
  const viejo = await celular();
  const nuevo = await celular();
  const n = nube();
  await viejo.repo.crear(pago('Luz', { monto: 80000, vence: '2026-12-31', repite: true }), AHORA);
  await viejo.repo.crearDivision({ nombre: 'Cena', total: 90, partes: [{ persona: 'Laura', monto: 30 }] }, AHORA);
  await viejo.repo.guardarAjustes({ tema: 'oscuro' });
  await respaldar('yo', n, viejo.enFila);
  await respaldar('yo', n, nuevo.enFila);
  assert.deepEqual(await nuevo.repo.copia(), await viejo.repo.copia());
});

test('entrar con pagos en los dos lados los junta y no repite', async () => {
  const a = await celular();
  const b = await celular();
  const n = nube();
  await a.repo.crear(pago('Luz'), AHORA);
  await respaldar('yo', n, a.enFila);
  await b.repo.crear(pago('Gas'), AHORA);
  await respaldar('yo', n, b.enFila);
  await respaldar('yo', n, a.enFila);
  await respaldar('yo', n, a.enFila);
  assert.deepEqual(await nombres(a.repo), ['Gas', 'Luz']);
  assert.deepEqual(await nombres(b.repo), ['Gas', 'Luz']);
});

test('dos celulares que pagan lo mismo no crean dos meses siguientes', async () => {
  const a = await celular();
  const b = await celular();
  const n = nube();
  await a.repo.crear(pago('Luz', { vence: '2026-12-26', repite: true }), AHORA);
  await respaldar('yo', n, a.enFila);
  await respaldar('yo', n, b.enFila);
  for (const x of [a, b]) await x.repo.pagar((await x.repo.pagos())[0], 100, AHORA);
  await respaldar('yo', n, a.enFila);
  await respaldar('yo', n, b.enFila);
  const lista = await b.repo.pagos();
  assert.equal(lista.length, 2);
  assert.equal(lista.filter((p) => p.pagadoEn).length, 1);
});

test('lo pagado en un celular gana sobre lo pendiente en el otro', async () => {
  const a = await celular();
  const b = await celular();
  const n = nube();
  await a.repo.crear(pago('Agua'), AHORA);
  await respaldar('yo', n, a.enFila);
  await respaldar('yo', n, b.enFila);
  await b.repo.pagar((await b.repo.pagos())[0], 50, AHORA);
  await respaldar('yo', n, b.enFila);
  await a.repo.crear(pago('Otro'), AHORA);
  await respaldar('yo', n, a.enFila);
  assert.equal((await a.repo.pagos()).find((p) => p.nombre === 'Agua')!.pagadoCop, 50);
});

test('los pagos de otra cuenta no se mezclan sin preguntar', async () => {
  const x = await celular();
  const deAna = nube();
  const deLuis = nube();
  await x.repo.crear(pago('De Ana'), AHORA);
  await respaldar('ana', deAna, x.enFila);
  assert.equal(await respaldar('luis', deLuis, x.enFila), 'otra-cuenta');
  assert.equal(deLuis.fila, null);

  assert.equal(await respaldar('luis', deLuis, x.enFila, 'reemplazar'), 'listo');
  assert.deepEqual(await nombres(x.repo), []);
  assert.ok(deAna.fila!.datos.includes('De Ana'));
});

test('lo que se anota mientras responde la red no se pierde', async () => {
  const a = await celular();
  const b = await celular();
  const n = nube();
  await a.repo.crear(pago('Luz'), AHORA);
  await respaldar('yo', n, a.enFila);
  const leer = n.leer.bind(n);
  n.leer = async () => {
    const r = await leer();
    await b.repo.crear(pago('Justo ahora'), AHORA);
    n.leer = leer;
    return r;
  };
  await respaldar('yo', n, b.enFila);
  assert.deepEqual(await nombres(b.repo), ['Justo ahora', 'Luz']);
  assert.ok(n.fila!.datos.includes('Justo ahora'));
});

test('una copia de una app más nueva no se toca', async () => {
  const a = await celular();
  const n = nube();
  await a.repo.crear(pago('Luz'), AHORA);
  n.fila = { datos: JSON.stringify({ version: 99, pagos: [], divisiones: [], ajustes: {} }), revision: 7 };
  await assert.rejects(respaldar('yo', n, a.enFila), CopiaMasNueva);
  assert.equal(n.fila.revision, 7);
  assert.deepEqual(await nombres(a.repo), ['Luz']);
});

test('los datos de contacto se normalizan', () => {
  assert.equal(normalizarCelular('300 555 0123'), '+573005550123');
  assert.equal(normalizarCelular('57 300-555-0123'), '+573005550123');
  assert.equal(normalizarCelular('+1 202 555 0123'), '+12025550123');
  assert.equal(normalizarCelular('555 0123'), null);
  assert.equal(normalizarCorreo(' Ana@Correo.CO '), 'ana@correo.co');
  assert.equal(normalizarCorreo('ana@correo'), null);
});
