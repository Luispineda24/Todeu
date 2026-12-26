# Plan por fases

## Fase 0. Base (lista)

- [x] Nombre, identificador, versión, íconos y pantalla de inicio
- [x] Tema claro, oscuro y como el celular
- [x] Español de Colombia, con los textos en un solo archivo
- [x] Base de datos en el celular, con migraciones
- [x] Ajustes: tema, avisos, hora, borrar datos
- [x] Pruebas automáticas

## Fase 1. Uso personal (código listo, falta probar en celulares)

- [x] Anotar un pago solo con el nombre
- [x] Inicio: "Has gastado", o "Te queda libre" si hay saldo
- [x] Pagos que se repiten cada mes
- [x] Referencia, página de pago y "Ya lo pagué"
- [x] Compras en dólares con la TRM del día
- [x] Avisos: un día antes, el mismo día y al día siguiente
- [ ] Probar en un iPhone y un Android reales
- [ ] Prueba con 5 personas: anotar una deuda real sin ayuda

**Para pasar a la fase 2:** al menos 30 personas la usan dos meses y la mayoría vuelve el segundo mes.

## Fase 2A. Dividir gastos, sin servidor (código listo, falta probar en celulares)

- [x] Dividir un gasto: partes iguales o cada uno lo suyo
- [x] Avisar por WhatsApp a quien no tiene la app
- [x] "Te deben" en Inicio y marcar quién ya pagó
- [x] Si pagó otra persona, mi parte queda como pago pendiente

## Fase 2B. Cuentas y copia de seguridad (código listo, falta configurar Supabase y probar en celulares)

- [x] Cuenta opcional. Anotar y recordar sigue funcionando sin registrarse
- [x] Copia de seguridad: los pagos vuelven al cambiar de celular
- [x] Entrar con Google, Apple, correo o celular
- [x] Sumar correo y celular a la misma cuenta, para no duplicar personas
- [x] Borrar la cuenta y su copia desde la app
- [ ] Conectar Supabase en el Mac para desarrollar (`docs/SUPABASE.md`, parte A)
- [ ] Crear el proyecto en la nube antes de que entren otras personas (parte B)

## Fase 2C. Acuerdos entre personas (código listo, falta probar en celulares)

- [x] Acordar valor, fecha y cuotas desde una página web, sin instalar nada
- [x] Aceptar, proponer otra cosa o cancelar; al quedar acordado se crean los pagos con sus avisos
- [ ] Publicar la página web en internet (`docs/SUPABASE.md`, parte B)
- [ ] Avisar dentro de la app a quien también la tiene

## Fase 3. Plus

- [ ] Reportes: seis meses, categorías, qué subió o bajó, PDF y Excel
- [ ] Leer facturas con una foto o un PDF
- [ ] Suscripción por App Store y Google Play

La lectura siempre muestra lo que encontró para que la persona lo confirme antes de guardar.
**Por decidir:** precio (referencia inicial: $9.900 al mes) y servicio de lectura, según su costo por factura.
Siguen gratis: anotar, recordar, dividir y acordar.

## Fase 4. Lanzamiento

- [ ] Confirmar que "Todeu" esté libre (SIC, RUES, tiendas y dominio) antes de publicar: `com.todeu.app` no se puede cambiar después
- [ ] Política de privacidad (Ley 1581) enlazada en la pantalla de entrar, y términos, revisados por un abogado
- [ ] Correo propio para enviar códigos, límites de envío y captcha
- [ ] Quitar `exp://**` de las direcciones permitidas en Supabase
- [ ] Cuentas de desarrollador de Apple y Google
- [ ] Revisión de accesibilidad con lector de pantalla y letra grande
- [ ] Prueba cerrada y publicación
