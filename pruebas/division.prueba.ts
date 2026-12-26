import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { crearRepositorio } from '../src/datos/repositorio';
import { agruparDivisiones, faltaPorCobrar, miParte, partesIguales } from '../src/dominio/division';
import { resumir } from '../src/dominio/resumen';
import type { Division } from '../src/dominio/tipos';

const HOY = '2026-12-24';
const AHORA = new Date(2026, 11, 24, 12);
const LUEGO = new Date(2026, 11, 24, 13);

function abrir(db = new DatabaseSync(':memory:')) {
  let n = 0;
  return crearRepositorio(
    {
      ejecutar: async (sql) => db.exec(sql),
      correr: async (sql, v) => void db.prepare(sql).run(...v),
      leer: async <T,>(sql: string, v: (string | number | null)[] = []) => db.prepare(sql).all(...v) as T[],
      enTransaccion: async (tarea) => {
        db.exec('BEGIN');
        await tarea();
        db.exec('COMMIT');
      },
    },
    () => `d${++n}`,
  );
}

const cena = {
  nombre: 'Cena', total: 135000,
  partes: [{ persona: 'Laura', monto: 45000 }, { persona: 'Mateo', monto: 45000 }],
};

test('las partes iguales siempre suman el total', () => {
  for (const [total, personas] of [[135000, 2], [100000, 2], [1, 3], [99999, 6]]) {
    const { mia, cada } = partesIguales(total, personas);
    assert.equal(mia + cada * personas, total);
    assert.ok(mia >= cada && Number.isInteger(cada));
  }
});

test('una división se guarda, se cobra por partes y se borra completa', async () => {
  const repo = abrir();
  await repo.preparar();
  const id = await repo.crearDivision(cena, AHORA);
  let [d] = await repo.divisiones();
  assert.deepEqual(d.partes.map((p) => p.persona), ['Laura', 'Mateo']);
  assert.equal(miParte(d), 45000);
  assert.equal(faltaPorCobrar(d), 90000);

  await repo.marcarAvisada(d.partes[0].id, AHORA);
  await repo.marcarParte(d.partes[0].id, LUEGO);
  [d] = await repo.divisiones();
  assert.equal(faltaPorCobrar(d), 45000);
  assert.ok(d.partes[0].avisadaEn);
  await repo.marcarParte(d.partes[0].id, null);
  assert.equal(faltaPorCobrar((await repo.divisiones())[0]), 90000);

  await repo.borrarDivision(id);
  assert.equal((await repo.divisiones()).length, 0);
});

test('quien ya tenía la app conserva sus pagos al actualizar', async () => {
  const db = new DatabaseSync(':memory:');
  const repo = abrir(db);
  await repo.preparar();
  await repo.crear(
    { nombre: 'Luz', categoria: 'casa', monto: null, moneda: 'COP', vence: null, repite: false, referencia: '', enlace: '' },
    AHORA,
  );
  // Deja la base como estaba en la versión anterior.
  db.exec('DROP TABLE partes; DROP TABLE divisiones; ALTER TABLE pagos DROP COLUMN acuerdo; PRAGMA user_version = 1');
  await abrir(db).preparar();
  assert.equal((await repo.pagos())[0].nombre, 'Luz');
  await repo.crearDivision(cena, AHORA);
  assert.equal((await repo.divisiones()).length, 1);
});

test('solo mi parte cuenta como gasto y el saldo sigue la plata real', () => {
  const d: Division = {
    id: 'd', nombre: 'Cena', total: 135000, creadaEn: LUEGO.toISOString(),
    partes: [{ id: 'p', persona: 'Laura', monto: 90000, avisadaEn: null, pagadaEn: null }],
  };
  const saldo = { valor: 500000, momento: AHORA.toISOString() };
  let r = resumir([], HOY, null, saldo, [d]);
  assert.equal(r.gastado, 45000);
  assert.equal(r.libre, 365000);

  const pagada = { ...d, partes: [{ ...d.partes[0], pagadaEn: new Date(2026, 11, 24, 14).toISOString() }] };
  r = resumir([], HOY, null, saldo, [pagada]);
  assert.equal(r.gastado, 45000);
  assert.equal(r.libre, 455000);
});

test('lo que te deben sigue visible aunque cambie el mes', () => {
  const vieja: Division = {
    id: 'v', nombre: 'Viaje', total: 10, creadaEn: new Date(2026, 9, 1).toISOString(),
    partes: [{ id: 'p', persona: 'Laura', monto: 5, avisadaEn: null, pagadaEn: null }],
  };
  assert.equal(agruparDivisiones([vieja], HOY).teDeben.length, 1);
  const pagada = { ...vieja, partes: [{ ...vieja.partes[0], pagadaEn: 'x' }] };
  assert.deepEqual(agruparDivisiones([pagada], HOY), { teDeben: [], saldadas: [] });
});
