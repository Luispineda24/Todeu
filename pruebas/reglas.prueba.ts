import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { crearRepositorio } from '../src/datos/repositorio';
import { consultarTrm } from '../src/datos/trm';
import { MAXIMO_AVISOS, planearAvisos } from '../src/dominio/avisos';
import { aEntrada, formatoCop, formatoUsd, leerEntrada, limpiarEntrada, usdACop } from '../src/dominio/dinero';
import { normalizarEnlace } from '../src/dominio/enlace';
import { fechaCorta, fechaEnFrase, finDeMes, mesSiguiente, proximoLunes } from '../src/dominio/fechas';
import { agrupar, resumir } from '../src/dominio/resumen';
import { AJUSTES_INICIALES, type DatosPago, type Pago } from '../src/dominio/tipos';
import { claro, oscuro, type Colores } from '../src/tema/colores';

const HOY = '2026-12-24';
const AHORA = new Date(2026, 11, 24, 12);
const TASA = { fecha: HOY, valor: 3450.9 };

function pago(cambios: Partial<Pago>): Pago {
  return {
    id: 'x', nombre: 'Algo', categoria: 'casa', monto: null, moneda: 'COP', vence: null, repite: false,
    diaAncla: null, referencia: '', enlace: '', posponerA: null, pagadoEn: null, pagadoCop: null,
    origen: null, acuerdo: null, creadoEn: '2026-12-01T00:00:00.000Z', ...cambios,
  };
}

function datos(cambios: Partial<DatosPago>): DatosPago {
  return {
    nombre: 'Algo', categoria: 'casa', monto: null, moneda: 'COP', vence: null, repite: false,
    referencia: '', enlace: '', ...cambios,
  };
}

async function repositorio() {
  const db = new DatabaseSync(':memory:');
  let n = 0;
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
    () => `id${++n}`,
  );
  await repo.preparar();
  return repo;
}

test('las fechas de fin de mes no se corren', () => {
  assert.equal(mesSiguiente('2027-01-31', 31), '2027-02-28');
  assert.equal(mesSiguiente('2027-02-28', 31), '2027-03-31');
  assert.equal(mesSiguiente('2026-12-15', 15), '2027-01-15');
  assert.equal(finDeMes('2028-02-10'), '2028-02-29');
  assert.equal(proximoLunes(HOY), '2026-12-28');
  assert.equal(proximoLunes('2026-12-28'), '2027-01-04');
  assert.equal(proximoLunes('2026-12-27'), '2026-12-28');
});

test('las fechas se leen en español', () => {
  assert.equal(fechaCorta(HOY, HOY), 'Hoy');
  assert.equal(fechaCorta('2026-12-26', HOY), 'Sábado 26');
  assert.equal(fechaCorta('2027-01-15', HOY), 'Viernes 15 de enero');
  assert.equal(fechaEnFrase('2026-12-25', HOY), 'mañana');
  assert.equal(fechaEnFrase('2026-12-26', HOY), 'el sábado 26');
});

test('el dinero se escribe y se lee igual', () => {
  assert.equal(formatoCop(1477300), '$1.477.300');
  assert.equal(formatoUsd(4505), 'US$45,05');
  assert.equal(usdACop(4500, 3450.9), 155300);
  assert.equal(limpiarEntrada('1250000', 'COP'), '1.250.000');
  assert.equal(limpiarEntrada('20.5', 'USD'), '20,5');
  assert.equal(limpiarEntrada(',5', 'USD'), '0,5');
  assert.equal(leerEntrada('20,5', 'USD'), 2050);
  assert.equal(leerEntrada('45', 'USD'), 4500);
  assert.equal(leerEntrada('', 'COP'), null);
  for (const [m, moneda] of [[890000, 'COP'], [123456, 'USD'], [4500, 'USD']] as const) {
    assert.equal(leerEntrada(aEntrada(m, moneda), moneda), m);
  }
});

test('solo se aceptan páginas web', () => {
  assert.equal(normalizarEnlace(''), '');
  assert.equal(normalizarEnlace('www.enel.com.co/pagos'), 'https://www.enel.com.co/pagos');
  assert.equal(normalizarEnlace('https://a.co?x=1'), 'https://a.co?x=1');
  for (const malo of ['javascript:alert(1)', 'tel:123', 'hola', 'http://', 'a b.com']) {
    assert.equal(normalizarEnlace(malo), null, malo);
  }
});

test('el resumen separa lo gastado, lo pendiente y lo que no tiene valor', () => {
  const lista = [
    pago({ id: 'a', vence: '2026-12-28', monto: 890000 }),
    pago({ id: 'b', vence: '2026-12-28', monto: 4500, moneda: 'USD' }),
    pago({ id: 'c', nombre: 'Pagarle a mi hermana' }),
    pago({ id: 'd', vence: '2027-01-05', monto: 999999 }),
    pago({ id: 'e', vence: '2026-12-20', monto: 10000 }),
    pago({ id: 'f', pagadoEn: new Date(2026, 11, 5).toISOString(), pagadoCop: 640000 }),
    pago({ id: 'g', pagadoEn: new Date(2026, 10, 5).toISOString(), pagadoCop: 5000 }),
  ];
  const g = agrupar(lista, HOY);
  assert.deepEqual(
    [g.vencidos, g.esteMes, g.sinFecha, g.despues, g.pagados].map((l) => l.map((p) => p.id).join('')),
    ['e', 'ab', 'c', 'd', 'f'],
  );
  assert.deepEqual(resumir(lista, HOY, TASA, null), {
    gastado: 640000, porPagar: 1055300, sinValor: 1, libre: null,
  });
  // Sin TRM, lo que está en dólares cuenta como "sin valor" y no como cero.
  assert.equal(resumir(lista, HOY, null, null).sinValor, 2);
});

test('pagar algo que ya estaba contado no cambia lo que queda libre', () => {
  const saldo = { valor: 2000000, momento: AHORA.toISOString() };
  const antes = pago({ vence: '2026-12-28', monto: 74000 });
  const despues = { ...antes, pagadoEn: new Date(2026, 11, 24, 13).toISOString(), pagadoCop: 74000 };
  assert.equal(resumir([antes], HOY, TASA, saldo).libre, 1926000);
  assert.equal(resumir([despues], HOY, TASA, saldo).libre, 1926000);
});

test('un pago solo necesita nombre', async () => {
  const repo = await repositorio();
  await repo.crear(datos({ nombre: 'Pagarle a mi hermana', categoria: 'persona' }), AHORA);
  const [p] = await repo.pagos();
  assert.equal(p.nombre, 'Pagarle a mi hermana');
  assert.equal(p.monto, null);
  assert.equal(p.vence, null);
});

test('un pago mensual crea el siguiente una sola vez y se puede deshacer', async () => {
  const repo = await repositorio();
  const id = await repo.crear(datos({ nombre: 'Luz', vence: '2027-01-31', repite: true }), AHORA);
  const buscar = async () => (await repo.pagos()).find((p) => p.id === id)!;
  await repo.pagar(await buscar(), 80000, AHORA);
  await repo.pagar(await buscar(), 80000, AHORA);
  let lista = await repo.pagos();
  assert.equal(lista.length, 2);
  const feb = lista.find((p) => p.origen === id)!;
  assert.equal(feb.vence, '2027-02-28');
  await repo.pagar(feb, null, AHORA);
  assert.ok((await repo.pagos()).some((p) => p.vence === '2027-03-31'));

  await repo.deshacerPago(feb.id);
  lista = await repo.pagos();
  assert.equal(lista.length, 2);
  assert.equal(lista.find((p) => p.id === feb.id)!.pagadoEn, null);
});

test('los ajustes y la tasa se guardan y la base se puede volver a preparar', async () => {
  const repo = await repositorio();
  await repo.preparar();
  assert.deepEqual((await repo.ajustes()).ajustes, AJUSTES_INICIALES);
  await repo.guardarAjustes({ tema: 'oscuro', saldo: { valor: 5, momento: 'm' } });
  await repo.guardarTasa(TASA);
  await repo.borrarTodo();
  const { ajustes, tasa } = await repo.ajustes();
  assert.equal(ajustes.tema, 'oscuro');
  assert.equal(ajustes.saldo, null);
  assert.deepEqual(tasa, TASA);
});

test('los avisos no muestran el monto y respetan los ajustes', () => {
  const luz = pago({ nombre: 'Luz', vence: '2026-12-26', monto: 80000 });
  const avisos = planearAvisos([luz], AJUSTES_INICIALES, AHORA);
  assert.deepEqual(avisos.map((a) => a.titulo), ['Mañana: Luz', 'Hoy: Luz', '¿Ya pagaste? Luz']);
  assert.equal(avisos[1].cuando.getTime(), new Date(2026, 11, 26, 8).getTime());
  assert.ok(!avisos.some((a) => `${a.titulo}${a.texto}`.includes('80')));
  assert.equal(planearAvisos([luz], { ...AJUSTES_INICIALES, avisos: false }, AHORA).length, 0);
  assert.equal(planearAvisos([{ ...luz, pagadoEn: 'x' }], AJUSTES_INICIALES, AHORA).length, 0);
});

test('lo que no tiene fecha se recuerda junto cada lunes', () => {
  const avisos = planearAvisos([pago({ id: 'a' }), pago({ id: 'b' })], AJUSTES_INICIALES, AHORA);
  assert.equal(avisos.length, 4);
  assert.equal(avisos[0].titulo, 'Tienes 2 pagos sin fecha');
  assert.equal(avisos[0].cuando.getDay(), 1);
});

test('nunca se pasa del límite de avisos del celular y quedan los más cercanos', () => {
  const muchos = Array.from({ length: 50 }, (_, i) =>
    pago({ id: String(i), vence: `2027-0${1 + (i % 9)}-10` }));
  const avisos = planearAvisos(muchos, AJUSTES_INICIALES, AHORA);
  assert.equal(avisos.length, MAXIMO_AVISOS);
  assert.ok(avisos.every((a, i) => i === 0 || a.cuando >= avisos[i - 1].cuando));
});

test('posponer agrega un aviso solo si hace falta', () => {
  const contar = (cambios: Partial<Pago>) => planearAvisos([pago(cambios)], AJUSTES_INICIALES, AHORA).length;
  assert.equal(contar({ vence: '2026-12-26', posponerA: '2026-12-25' }), 3);
  assert.equal(contar({ vence: '2026-12-20', posponerA: '2026-12-25' }), 1);
});

test('la TRM falla en silencio y se queda con la guardada', async () => {
  const responder = (cuerpo: unknown, ok = true) =>
    (async () => ({ ok, json: async () => cuerpo })) as unknown as typeof fetch;
  const buena = [{ valor: '3450.90', vigenciadesde: '2026-12-24T00:00:00.000' }];
  assert.deepEqual(await consultarTrm(HOY, responder(buena)), TASA);
  assert.equal(await consultarTrm(HOY, responder([])), null);
  assert.equal(await consultarTrm(HOY, responder(buena, false)), null);
  assert.equal(await consultarTrm(HOY, (async () => { throw new Error('sin red'); }) as typeof fetch), null);
});

test('los textos se leen bien en los dos temas', () => {
  const luz = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const parejas: [keyof Colores, keyof Colores][] = [
    ['texto', 'fondo'], ['textoSuave', 'fondo'], ['texto', 'suave'], ['texto', 'pendienteSuave'],
    ['textoSuave', 'pendienteSuave'], ['sobreAccion', 'accion'], ['enlace', 'fondo'],
    ['sobreSeleccion', 'seleccion'], ['sobrePendiente', 'pendiente'], ['pagado', 'fondo'],
    ['sobrePagado', 'pagado'], ['vencido', 'fondo'], ['sobreCabecera', 'cabecera'],
    ['pendiente', 'cabecera'], ['sobreCabecera', 'cabeceraOscura'], ['pendiente', 'cabeceraOscura'],
  ];
  for (const [nombre, c] of Object.entries({ claro, oscuro })) {
    for (const [a, b] of parejas) {
      const [x, y] = [luz(c[a]), luz(c[b])].sort((m, n) => n - m);
      const contraste = (x + 0.05) / (y + 0.05);
      assert.ok(contraste >= 4.5, `${nombre}: ${a} sobre ${b} = ${contraste.toFixed(2)}`);
    }
  }
});
