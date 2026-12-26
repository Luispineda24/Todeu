import type { Fecha, Tasa } from '../dominio/tipos';

// TRM certificada por la Superintendencia Financiera, publicada en Datos Abiertos.
const URL_TRM = 'https://www.datos.gov.co/resource/32sa-8pi3.json';

/** La tasa que rige en `hoy`. Los fines de semana sigue la última publicada. */
export async function consultarTrm(hoy: Fecha, pedir: typeof fetch = fetch): Promise<Tasa | null> {
  const filtro = encodeURIComponent(`vigenciadesde <= '${hoy}T00:00:00.000'`);
  const orden = encodeURIComponent('vigenciadesde DESC');
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 10000);
  try {
    const r = await pedir(`${URL_TRM}?$select=valor,vigenciadesde&$where=${filtro}&$order=${orden}&$limit=1`, {
      signal: corte.signal,
    });
    if (!r.ok) return null;
    const filas = (await r.json()) as { valor?: string; vigenciadesde?: string }[];
    const valor = Number(filas[0]?.valor);
    const fecha = filas[0]?.vigenciadesde?.slice(0, 10);
    return valor > 0 && fecha ? { valor, fecha } : null;
  } catch {
    return null; // Sin conexión se usa la última guardada.
  } finally {
    clearTimeout(reloj);
  }
}
