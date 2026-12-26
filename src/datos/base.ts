import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';

import { crearRepositorio, type Repositorio } from './repositorio';

export async function abrirRepositorio(): Promise<Repositorio> {
  const db = await openDatabaseAsync('pagos.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  const repo = crearRepositorio(
    {
      ejecutar: (sql) => db.execAsync(sql),
      correr: async (sql, valores) => {
        await db.runAsync(sql, valores);
      },
      leer: <T,>(sql: string, valores: (string | number | null)[] = []) => db.getAllAsync<T>(sql, valores),
      enTransaccion: (tarea) => db.withTransactionAsync(tarea),
    },
    randomUUID,
  );
  await repo.preparar();
  return repo;
}
