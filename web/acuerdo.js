import { CLAVE, URL_SUPABASE } from './config.js';
import { planCuotas } from './plan.js';

const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
let actual = null;

const pesos = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dos = (n) => String(n).padStart(2, '0');
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};
const fecha = (f) => {
  const [a, m, d] = f.split('-').map(Number);
  const texto = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(a, m - 1, d));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const ERRORES = {
  cambio: 'Las condiciones cambiaron. Revisa la propuesta actual.',
  no_existe: 'Este acuerdo ya no está disponible.',
  incompleto: 'Completa el valor y la fecha.',
  fecha: 'Revisa la fecha.',
  muchos_cambios: 'Este acuerdo cambió demasiadas veces. Hablen y creen uno nuevo.',
};

async function llamar(funcion, datos) {
  const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/${funcion}`, {
    method: 'POST',
    headers: { apikey: CLAVE, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: token, ...datos }),
  });
  const cuerpo = await r.json();
  if (!r.ok) throw Object.assign(new Error(cuerpo.message), { codigo: cuerpo.message });
  return cuerpo;
}

// Todo lo que escribió otra persona entra como texto, nunca como HTML.
function pintarPlan(lista, terminos) {
  lista.replaceChildren(
    ...planCuotas(terminos).map((q) => {
      const li = document.createElement('li');
      const dia = document.createElement('span');
      const valor = document.createElement('b');
      dia.textContent = fecha(q.fecha);
      valor.textContent = pesos(q.monto);
      li.append(dia, valor);
      return li;
    }),
  );
}

function pintar(a, editando = false) {
  actual = a;
  const completa = a.monto !== null && a.primera !== null;
  const miTurno = a.estado === 'abierto' && a.turno === 'otro';
  const formulario = miTurno && (editando || !completa);
  $('titulo').textContent = `${a.para}, ${a.de} quiere acordar un pago contigo`;
  $('subtitulo').textContent = miTurno ? 'Responde aquí, sin instalar nada.' : '';
  $('que').textContent = a.nombre;
  $('nota').hidden = false;
  $('mensaje').textContent =
    a.estado === 'aceptado' ? 'Quedó acordado. Estas son las fechas:'
    : a.estado === 'cancelado' ? `${a.de} canceló este acuerdo.`
    : !miTurno ? `Le enviamos tu propuesta a ${a.de}. Vuelve a este enlace para ver su respuesta.`
    : completa ? `${a.de} propone:`
    : 'Falta definir cuánto y cuándo. Propón lo que te parezca bien.';
  $('propuesta').hidden = !completa || formulario || a.estado === 'cancelado';
  if (completa) {
    $('total').textContent = pesos(a.monto);
    pintarPlan($('plan'), a);
  }
  $('decidir').hidden = !miTurno || formulario;
  $('formulario').hidden = !formulario;
  $('volver').hidden = !completa;
  if (formulario) {
    $('monto').value = a.monto === null ? '' : pesos(a.monto);
    $('cuotas').value = a.cuotas;
    $('frecuencia').value = a.frecuencia;
    $('primera').value = a.primera ?? '';
    previo();
  }
}

function leer() {
  const monto = Number($('monto').value.replace(/\D/g, '').slice(0, 11));
  const cuotas = Number($('cuotas').value);
  const primera = $('primera').value;
  if (!monto || monto < cuotas || !primera || primera < hoy()) return null;
  return { monto, cuotas, frecuencia: $('frecuencia').value, primera };
}

function previo() {
  const varias = Number($('cuotas').value) > 1;
  $('cada').hidden = !varias;
  $('cuando').textContent = varias ? '¿Cuándo es el primero?' : '¿Cuándo se paga?';
  const terminos = leer();
  if (terminos) pintarPlan($('previo'), terminos);
  else $('previo').replaceChildren();
}

async function hacer(tarea) {
  $('error').textContent = '';
  $('reintentar').hidden = true;
  for (const b of document.querySelectorAll('button')) b.disabled = true;
  try {
    await tarea();
  } catch (e) {
    $('error').textContent = ERRORES[e.codigo] ?? 'No pudimos conectar. Revisa tu internet e intenta de nuevo.';
    if (e.codigo === 'cambio') await abrir().catch(() => {});
    else if (!actual) $('reintentar').hidden = false;
  }
  for (const b of document.querySelectorAll('button')) b.disabled = false;
}

async function abrir() {
  const valido = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token);
  const a = valido ? await llamar('ver_acuerdo') : null;
  if (a) return pintar(a);
  $('titulo').textContent = 'Este enlace no está disponible';
  $('mensaje').textContent = 'Puede estar incompleto o haber vencido. Pide que te lo envíen de nuevo.';
}

$('cuotas').append(...Array.from({ length: 24 }, (_, i) => new Option(i ? `${i + 1} pagos` : '1 pago', i + 1)));
$('primera').min = hoy();
$('monto').addEventListener('input', () => {
  const n = $('monto').value.replace(/\D/g, '').slice(0, 11);
  $('monto').value = n ? pesos(Number(n)) : '';
});
$('formulario').addEventListener('input', () => {
  $('error').textContent = '';
  previo();
});
$('formulario').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = leer();
  if (!t) {
    $('error').textContent = 'Escribe el valor y una fecha desde hoy.';
    return;
  }
  void hacer(async () => {
    pintar(await llamar('responder_acuerdo', {
      p_revision: actual.revision, p_accion: 'proponer',
      p_monto: t.monto, p_cuotas: t.cuotas, p_frecuencia: t.frecuencia, p_primera: t.primera,
    }));
  });
});
$('aceptar').addEventListener('click', () => {
  void hacer(async () => {
    pintar(await llamar('responder_acuerdo', { p_revision: actual.revision, p_accion: 'aceptar' }));
  });
});
$('cambiar').addEventListener('click', () => pintar(actual, true));
$('volver').addEventListener('click', () => pintar(actual));
$('reintentar').addEventListener('click', () => void hacer(abrir));
void hacer(abrir);
