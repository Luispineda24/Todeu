// Mismo cálculo que src/dominio/acuerdo.ts. Una prueba comprueba que coincidan.
const dos = (n) => String(n).padStart(2, '0');
const aTexto = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

export function planCuotas({ monto, cuotas, primera, frecuencia }) {
  const [a, m, d] = primera.split('-').map(Number);
  const cada = Math.floor(monto / cuotas);
  return Array.from({ length: cuotas }, (_, i) => {
    let fecha;
    if (frecuencia === 'mensual') {
      const ultimo = new Date(a, m + i, 0).getDate();
      fecha = new Date(a, m - 1 + i, Math.min(d, ultimo));
    } else fecha = new Date(a, m - 1, d + i * (frecuencia === 'semanal' ? 7 : 15));
    return { fecha: aTexto(fecha), monto: i === cuotas - 1 ? monto - cada * (cuotas - 1) : cada };
  });
}
