# Entregas de Todeu

Registro de lo que se entrega en cada fase. La más reciente va primero.

**Cómo aplicar una entrega:** desde la terminal, dentro de la carpeta `todeu`, cambiando el nombre del zip por el de la entrega:

```bash
unzip -o ~/Downloads/Todeu-cambios-fase-2A.zip
npx expo start --clear
```

No arrastres la carpeta `src` en Finder: "Reemplazar" borra los archivos que no vienen en la entrega.

| Entrega | Fase | Qué trae | Estado |
| --- | --- | --- | --- |
| 3 | 2A | Dividir gastos sin servidor | Entregada, falta probar en celular |
| 2 | 1 | Nombre Todeu y solo celular | Entregada |
| 1 | 0 y 1 | Base y uso personal | Entregada, falta probar en celular |

---

## Entrega 3. Fase 2A: dividir gastos (25 de diciembre de 2026)

**Qué puedes hacer**

- Dividir un gasto en partes iguales o cada uno lo suyo.
- Avisar por WhatsApp con el mensaje listo. La otra persona no necesita la app.
- Marcar quién ya te pagó y ver "Te deben" en Inicio.
- Si pagó otra persona, tu parte queda como un pago pendiente.

**Cómo se cuenta la plata**

- En "Has gastado" solo entra tu parte.
- Si pusiste saldo, se descuenta el total y vuelve a subir cuando te pagan.

**Archivos nuevos**

- `src/app/dividir.tsx`
- `src/app/division/[id].tsx`
- `src/dominio/division.ts`
- `src/ui/FilaDivision.tsx`
- `src/ui/whatsapp.ts`
- `pruebas/division.prueba.ts`
- `ENTREGAS.md`

**Archivos que se reemplazan**

- `src/app/index.tsx`
- `src/datos/Proveedor.tsx`
- `src/datos/repositorio.ts`
- `src/dominio/resumen.ts`
- `src/dominio/tipos.ts`
- `src/idioma/es.ts`
- `docs/FASES.md`

**Instalar paquetes:** no hace falta.
**Base de datos:** se actualiza sola al abrir la app. Los pagos que ya anotaste se conservan.

**Qué probar**

1. Divide una cena entre tres y avísale a alguien por WhatsApp.
2. Marca que una persona te pagó y revisa Inicio.
3. Divide algo que pagó otra persona: debe aparecer en tus pagos.

**Por ahora no:** dividir en dólares, editar una división ya guardada (se borra y se crea de nuevo) ni elegir personas de los contactos.

---

## Entrega 2. Fase 1: nombre y ajuste (25 de diciembre de 2026)

**Archivos que se reemplazan**

- `identidad.json`: nombre Todeu, frase e identificador `com.todeu.app`
- `package.json`: nombre del proyecto
- `app.config.ts`: solo iPhone y Android, corrige el error de `react-native-web`
- `README.md` y `docs/FASES.md`

---

## Entrega 1. Fases 0 y 1: base y uso personal (24 de diciembre de 2026)

Proyecto completo: nombre, tema, idioma, ajustes, base de datos, inicio, anotar pagos, avisos, dólares con TRM y enlace para pagar.
