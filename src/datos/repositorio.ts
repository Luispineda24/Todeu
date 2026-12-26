import { planCuotas, terminosDe, type Acuerdo } from '../dominio/acuerdo';
import { VERSION_COPIA, type Copia } from '../dominio/copia';
import { aDate, mesSiguiente } from '../dominio/fechas';
import {
  AJUSTES_INICIALES,
  type Ajustes,
  type Categoria,
  type DatosDivision,
  type DatosPago,
  type Division,
  type Fecha,
  type Moneda,
  type Pago,
  type Parte,
  type Tasa,
} from '../dominio/tipos';

/** Lo mínimo que se necesita de la base; permite probar sin un celular. */
export interface Base {
  ejecutar(sql: string): Promise<void>;
  correr(sql: string, valores: (string | number | null)[]): Promise<void>;
  leer<T>(sql: string, valores?: (string | number | null)[]): Promise<T[]>;
  enTransaccion(tarea: () => Promise<void>): Promise<void>;
}

/** Cada versión nueva se agrega al final. Nunca se edita una ya publicada. */
const MIGRACIONES = [
  `CREATE TABLE pagos (
     id TEXT PRIMARY KEY NOT NULL,
     nombre TEXT NOT NULL,
     categoria TEXT NOT NULL,
     monto INTEGER,
     moneda TEXT NOT NULL,
     vence TEXT,
     repite INTEGER NOT NULL DEFAULT 0,
     dia_ancla INTEGER,
     referencia TEXT NOT NULL DEFAULT '',
     enlace TEXT NOT NULL DEFAULT '',
     posponer_a TEXT,
     pagado_en TEXT,
     pagado_cop INTEGER,
     origen TEXT,
     creado_en TEXT NOT NULL
   );
   CREATE UNIQUE INDEX pagos_origen ON pagos (origen) WHERE origen IS NOT NULL;
   CREATE TABLE ajustes (clave TEXT PRIMARY KEY NOT NULL, valor TEXT NOT NULL);`,
  `CREATE TABLE divisiones (
     id TEXT PRIMARY KEY NOT NULL,
     nombre TEXT NOT NULL,
     total INTEGER NOT NULL,
     creada_en TEXT NOT NULL
   );
   CREATE TABLE partes (
     id TEXT PRIMARY KEY NOT NULL,
     division_id TEXT NOT NULL,
     orden INTEGER NOT NULL,
     persona TEXT NOT NULL,
     monto INTEGER NOT NULL,
     avisada_en TEXT,
     pagada_en TEXT
   );
   CREATE INDEX partes_division ON partes (division_id, orden);`,
  'ALTER TABLE pagos ADD COLUMN acuerdo TEXT;',
];

interface Fila {
  id: string;
  nombre: string;
  categoria: string;
  monto: number | null;
  moneda: string;
  vence: string | null;
  repite: number;
  dia_ancla: number | null;
  referencia: string;
  enlace: string;
  posponer_a: string | null;
  pagado_en: string | null;
  pagado_cop: number | null;
  origen: string | null;
  acuerdo: string | null;
  creado_en: string;
}

interface FilaParte {
  id: string;
  division_id: string;
  persona: string;
  monto: number;
  avisada_en: string | null;
  pagada_en: string | null;
}

const aParte = (f: FilaParte): Parte => ({
  id: f.id,
  persona: f.persona,
  monto: f.monto,
  avisadaEn: f.avisada_en,
  pagadaEn: f.pagada_en,
});

const aPago = (f: Fila): Pago => ({
  id: f.id,
  nombre: f.nombre,
  categoria: f.categoria as Categoria,
  monto: f.monto,
  moneda: f.moneda as Moneda,
  vence: f.vence,
  repite: f.repite === 1,
  diaAncla: f.dia_ancla,
  referencia: f.referencia,
  enlace: f.enlace,
  posponerA: f.posponer_a,
  pagadoEn: f.pagado_en,
  pagadoCop: f.pagado_cop,
  origen: f.origen,
  acuerdo: f.acuerdo,
  creadoEn: f.creado_en,
});

/** Con qué cuenta y revisión quedó guardada la última copia. */
export interface Nube {
  cuenta: string;
  revision: number;
}

const dia = (fecha: Fecha) => aDate(fecha).getDate();

export function crearRepositorio(base: Base, nuevoId: () => string) {
  async function insertar(p: Pago) {
    await base.correr(
      `INSERT INTO pagos (id, nombre, categoria, monto, moneda, vence, repite, dia_ancla,
         referencia, enlace, posponer_a, pagado_en, pagado_cop, origen, acuerdo, creado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id, p.nombre, p.categoria, p.monto, p.moneda, p.vence, p.repite ? 1 : 0, p.diaAncla,
        p.referencia, p.enlace, p.posponerA, p.pagadoEn, p.pagadoCop, p.origen, p.acuerdo, p.creadoEn,
      ],
    );
  }

  async function guardarClave(clave: string, valor: unknown) {
    await base.correr(
      'INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor',
      [clave, JSON.stringify(valor)],
    );
  }

  async function leerPagos(): Promise<Pago[]> {
    return (await base.leer<Fila>('SELECT * FROM pagos')).map(aPago);
  }

  async function leerDivisiones(): Promise<Division[]> {
    const partes = await base.leer<FilaParte>('SELECT * FROM partes ORDER BY division_id, orden');
    const filas = await base.leer<{ id: string; nombre: string; total: number; creada_en: string }>(
      'SELECT * FROM divisiones',
    );
    return filas.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      total: d.total,
      creadaEn: d.creada_en,
      partes: partes.filter((p) => p.division_id === d.id).map(aParte),
    }));
  }

  async function insertarDivision(d: Division) {
    await base.correr('INSERT INTO divisiones (id, nombre, total, creada_en) VALUES (?, ?, ?, ?)', [
      d.id, d.nombre, d.total, d.creadaEn,
    ]);
    for (const [orden, p] of d.partes.entries()) {
      await base.correr(
        `INSERT INTO partes (id, division_id, orden, persona, monto, avisada_en, pagada_en)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [p.id, d.id, orden, p.persona, p.monto, p.avisadaEn, p.pagadaEn],
      );
    }
  }

  async function leerAjustes(): Promise<{ ajustes: Ajustes; tasa: Tasa | null; nube: Nube | null }> {
    const filas = await base.leer<{ clave: string; valor: string }>('SELECT * FROM ajustes');
    const { tasa = null, nube = null, ...resto } = Object.fromEntries(
      filas.map((f) => [f.clave, JSON.parse(f.valor)]),
    );
    return { ajustes: { ...AJUSTES_INICIALES, ...resto }, tasa, nube };
  }

  async function vaciar() {
    await base.ejecutar('DELETE FROM pagos');
    await base.ejecutar('DELETE FROM partes');
    await base.ejecutar('DELETE FROM divisiones');
  }

  return {
    async preparar() {
      const [{ user_version: version }] = await base.leer<{ user_version: number }>('PRAGMA user_version');
      for (let i = version; i < MIGRACIONES.length; i++) {
        await base.enTransaccion(async () => {
          await base.ejecutar(MIGRACIONES[i]);
          await base.ejecutar(`PRAGMA user_version = ${i + 1}`);
        });
      }
    },

    pagos: leerPagos,
    divisiones: leerDivisiones,

    async crear(datos: DatosPago, ahora: Date): Promise<string> {
      const id = nuevoId();
      await insertar({
        ...datos,
        id,
        repite: datos.repite && datos.vence !== null,
        diaAncla: datos.vence ? dia(datos.vence) : null,
        posponerA: null,
        pagadoEn: null,
        pagadoCop: null,
        origen: null,
        acuerdo: null,
        creadoEn: ahora.toISOString(),
      });
      return id;
    },

    async editar(pago: Pago, datos: DatosPago) {
      const cambioFecha = datos.vence !== pago.vence;
      await base.correr(
        `UPDATE pagos SET nombre = ?, categoria = ?, monto = ?, moneda = ?, vence = ?, repite = ?,
           dia_ancla = ?, referencia = ?, enlace = ?, posponer_a = ? WHERE id = ?`,
        [
          datos.nombre, datos.categoria, datos.monto, datos.moneda, datos.vence,
          datos.repite && datos.vence ? 1 : 0,
          cambioFecha ? (datos.vence ? dia(datos.vence) : null) : pago.diaAncla,
          datos.referencia, datos.enlace, cambioFecha ? null : pago.posponerA, pago.id,
        ],
      );
    },

    /**
     * Convierte un pago en las cuotas que se acordaron. Devuelve si cambió algo:
     * no toca lo que ya se aplicó, se pagó o se borró.
     */
    async aplicarAcuerdo(a: Acuerdo, ahora: Date): Promise<boolean> {
      const terminos = terminosDe(a);
      const pago = (await leerPagos()).find((p) => p.id === a.pagoId);
      if (!terminos || !pago || pago.pagadoEn || pago.acuerdo === a.id) return false;
      const plan = planCuotas(terminos);
      const nombre = (i: number) => (plan.length > 1 ? `${pago.nombre} (${i + 1} de ${plan.length})` : pago.nombre);
      await base.enTransaccion(async () => {
        await base.correr(
          `UPDATE pagos SET nombre = ?, monto = ?, moneda = 'COP', vence = ?, repite = 0,
             dia_ancla = ?, posponer_a = NULL, acuerdo = ? WHERE id = ?`,
          [nombre(0), plan[0].monto, plan[0].fecha, dia(plan[0].fecha), a.id, pago.id],
        );
        for (const [i, cuota] of plan.entries()) {
          if (i === 0) continue;
          await insertar({
            ...pago,
            // El mismo identificador en cualquier celular: así no se duplican al juntar copias.
            id: `${a.id}-${i + 1}`,
            nombre: nombre(i),
            monto: cuota.monto,
            moneda: 'COP',
            vence: cuota.fecha,
            repite: false,
            diaAncla: dia(cuota.fecha),
            posponerA: null,
            origen: null,
            acuerdo: a.id,
            creadoEn: ahora.toISOString(),
          });
        }
      });
      return true;
    },

    /** Marca el pago y, si se repite, deja listo el del mes siguiente. */
    async pagar(pago: Pago, pesos: number | null, ahora: Date) {
      await base.enTransaccion(async () => {
        await base.correr(
          'UPDATE pagos SET pagado_en = ?, pagado_cop = ?, posponer_a = NULL WHERE id = ?',
          [ahora.toISOString(), pesos, pago.id],
        );
        if (!pago.repite || !pago.vence) return;
        const existe = await base.leer('SELECT id FROM pagos WHERE origen = ?', [pago.id]);
        if (existe.length) return;
        const ancla = pago.diaAncla ?? dia(pago.vence);
        await insertar({
          ...pago,
          id: nuevoId(),
          vence: mesSiguiente(pago.vence, ancla),
          diaAncla: ancla,
          posponerA: null,
          pagadoEn: null,
          pagadoCop: null,
          origen: pago.id,
          creadoEn: ahora.toISOString(),
        });
      });
    },

    async deshacerPago(id: string) {
      await base.enTransaccion(async () => {
        await base.correr('UPDATE pagos SET pagado_en = NULL, pagado_cop = NULL WHERE id = ?', [id]);
        await base.correr('DELETE FROM pagos WHERE origen = ? AND pagado_en IS NULL', [id]);
      });
    },

    async corregirPagado(id: string, pesos: number | null) {
      await base.correr('UPDATE pagos SET pagado_cop = ? WHERE id = ?', [pesos, id]);
    },

    async posponer(id: string, fecha: Fecha | null) {
      await base.correr('UPDATE pagos SET posponer_a = ? WHERE id = ?', [fecha, id]);
    },

    async borrar(id: string) {
      await base.correr('DELETE FROM pagos WHERE id = ?', [id]);
    },

    async crearDivision(datos: DatosDivision, ahora: Date): Promise<string> {
      const id = nuevoId();
      await base.enTransaccion(() =>
        insertarDivision({
          id,
          nombre: datos.nombre,
          total: datos.total,
          creadaEn: ahora.toISOString(),
          partes: datos.partes.map((p) => ({ ...p, id: nuevoId(), avisadaEn: null, pagadaEn: null })),
        }),
      );
      return id;
    },

    async marcarParte(id: string, pagada: Date | null) {
      await base.correr('UPDATE partes SET pagada_en = ? WHERE id = ?', [pagada?.toISOString() ?? null, id]);
    },

    async marcarAvisada(id: string, ahora: Date) {
      await base.correr('UPDATE partes SET avisada_en = ? WHERE id = ?', [ahora.toISOString(), id]);
    },

    async borrarDivision(id: string) {
      await base.enTransaccion(async () => {
        await base.correr('DELETE FROM partes WHERE division_id = ?', [id]);
        await base.correr('DELETE FROM divisiones WHERE id = ?', [id]);
      });
    },

    async borrarTodo() {
      await base.enTransaccion(async () => {
        await vaciar();
        await base.correr('DELETE FROM ajustes WHERE clave = ?', ['saldo']);
      });
    },

    ajustes: leerAjustes,

    /** Todo lo de la persona, listo para guardarse en su cuenta. */
    async copia(): Promise<Copia> {
      return {
        version: VERSION_COPIA,
        pagos: await leerPagos(),
        divisiones: await leerDivisiones(),
        ajustes: (await leerAjustes()).ajustes,
      };
    },

    /** Cambia todo de una vez: si algo falla, queda como estaba. */
    async reemplazar(copia: Copia) {
      await base.enTransaccion(async () => {
        await vaciar();
        for (const p of copia.pagos) await insertar(p);
        for (const d of copia.divisiones) await insertarDivision(d);
        for (const clave of Object.keys(AJUSTES_INICIALES) as (keyof Ajustes)[]) {
          await guardarClave(clave, copia.ajustes[clave] ?? AJUSTES_INICIALES[clave]);
        }
      });
    },

    nube: async () => (await leerAjustes()).nube,
    guardarNube: (nube: Nube | null) => guardarClave('nube', nube),

    async guardarAjustes(cambios: Partial<Ajustes>) {
      await base.enTransaccion(async () => {
        for (const [clave, valor] of Object.entries(cambios)) await guardarClave(clave, valor);
      });
    },

    guardarTasa: (tasa: Tasa) => guardarClave('tasa', tasa),
  };
}

export type Repositorio = ReturnType<typeof crearRepositorio>;
