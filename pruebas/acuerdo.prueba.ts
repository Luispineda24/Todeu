import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { crearRepositorio } from '../src/datos/repositorio';
import { FRECUENCIAS, planCuotas, type Acuerdo } from '../src/dominio/acuerdo';
import { leerCopia } from '../src/dominio/copia';
import { planCuotas as planWeb } from '../web/plan.js';

const AHORA = new Date(2026, 11, 25, 12);

async function celular() {
  const db = new DatabaseSync(':memory:');
  let n = 0;
  const repo = crearRepositorio(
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
    () => `p${++n}`,
  );
  await repo.preparar();
  const id = await repo.crear(
    { nombre: 'Mercado', categoria: 'persona', monto: null, moneda: 'COP', vence: null, repite: false, referencia: '', enlace: '' },
    AHORA,
  );
  return { repo, id };
}

const acuerdo = (pagoId: string, cambios: Partial<Acuerdo> = {}): Acuerdo => ({
  id: 'a1', token: 't', pagoId, nombre: 'Mercado', para: 'Laura', monto: 100000, cuotas: 3,
  frecuencia: 'mensual', primera: '2027-01-31', estado: 'aceptado', turno: 'otro', revision: 3, ...cambios,
});

test('las cuotas suman el total y respetan el fin de mes', () => {
  const plan = planCuotas({ monto: 100000, cuotas: 3, frecuencia: 'mensual', primera: '2027-01-31' });
  assert.deepEqual(plan, [
    { fecha: '2027-01-31', monto: 33333 },
    { fecha: '2027-02-28', monto: 33333 },
    { fecha: '2027-03-31', monto: 33334 },
  ]);
});

test('la página web y la app calculan exactamente lo mismo', () => {
  for (const frecuencia of FRECUENCIAS) {
    for (const primera of ['2026-12-31', '2027-01-29', '2028-02-29', '2027-06-15']) {
      for (const cuotas of [1, 2, 7, 24]) {
        const terminos = { monto: 1234567, cuotas, frecuencia, primera };
        assert.deepEqual(planWeb(terminos), planCuotas(terminos));
      }
    }
  }
});

test('un acuerdo se convierte en cuotas una sola vez', async () => {
  const { repo, id } = await celular();
  assert.equal(await repo.aplicarAcuerdo(acuerdo(id), AHORA), true);
  assert.equal(await repo.aplicarAcuerdo(acuerdo(id), AHORA), false);
  const lista = (await repo.pagos()).sort((a, b) => a.vence!.localeCompare(b.vence!));
  assert.deepEqual(lista.map((p) => p.nombre), ['Mercado (1 de 3)', 'Mercado (2 de 3)', 'Mercado (3 de 3)']);
  assert.equal(lista.reduce((s, p) => s + p.monto!, 0), 100000);
});

test('un acuerdo de un pago no cambia el nombre, y no toca lo pagado o borrado', async () => {
  const { repo, id } = await celular();
  await repo.aplicarAcuerdo(acuerdo(id, { cuotas: 1 }), AHORA);
  assert.equal((await repo.pagos())[0].nombre, 'Mercado');

  const otro = await celular();
  await otro.repo.pagar((await otro.repo.pagos())[0], null, AHORA);
  assert.equal(await otro.repo.aplicarAcuerdo(acuerdo(otro.id), AHORA), false);
  await otro.repo.borrar(otro.id);
  assert.equal(await otro.repo.aplicarAcuerdo(acuerdo(otro.id), AHORA), false);
});

test('una copia anterior a los acuerdos se puede recuperar', async () => {
  const { repo } = await celular();
  const vieja = JSON.parse(JSON.stringify(await repo.copia()));
  vieja.version = 1;
  delete vieja.pagos[0].acuerdo;
  await repo.reemplazar(leerCopia(vieja));
  assert.equal((await repo.pagos())[0].acuerdo, null);
});
