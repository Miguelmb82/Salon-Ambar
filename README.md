# Salón Ámbar · lista de espera por servicio

Página informativa de una peluquería de barrio con lista de espera por servicio. React + Tailwind + localStorage, sin backend. Demo: Kodarvia hace el pulido final (backend, dominio, legales, contenidos definitivos).

## Correr localmente
Node 18 o superior.
```
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
npm test         # pruebas de dominio (Vitest)
```

## Previsualizar en Vercel
Importar este repo en Vercel: preset Vite, build `npm run build`, salida `dist`. Es una sola pantalla, no necesita redirecciones.

## Estructura
- `src/domain/engine.js`: reglas, comandos, migración y validación de copias (funciones puras).
- `src/storage/adapter.js`: adaptador de localStorage (inyectable para tests).
- `src/App.jsx`: la pantalla única.
- `src/domain/engine.test.js`: pruebas. `docs/dominio.md`: especificación. `PROMPT.md`: prompt original.

## Datos y localStorage
- Clave: `peluqueria-lista-espera:v2` (DevTools > Application > Local Storage).
- Al abrir por primera vez se cargan 5 servicios y 9 inscripciones E-0001 a E-0009 (emails `@example.com`). Color completo (3/3) queda en «Lista completa».
- Reemplazar los datos: editar `SERVICES` y `SEED` en `src/domain/engine.js`, y usar «Reiniciar datos de ejemplo».
- Cambiar servicios, precios de ejemplo y tope de cada lista: campos `name`, `min`, `price` y `cap` de `SERVICES`. Reiniciar para aplicar.
- Vaciar una lista sin tocar otras claves (consola; aquí `color`):
```
const k='peluqueria-lista-espera:v2';const s=JSON.parse(localStorage[k]);s.enrollments=s.enrollments.filter(e=>e.serviceId!=='color');localStorage[k]=JSON.stringify(s);location.reload()
```

## Recorrido de demostración
1. Grilla: Color completo muestra «Lista completa»; los demás, lugares restantes.
2. Anotarse en Reflejos, revisar, «Volver» (conserva lo escrito) y confirmar: código E-0010 y lugar 3.
3. Repetir el email (con espacios o mayúsculas) en Reflejos: se rechaza.
4. Cambiar de lista: código E-0006 + `romina.acosta@example.com` a Color: falla; a Balayage: pasa al lugar 3.
5. Recargar: todo igual. Exportar JSON, restaurar un archivo alterado: se rechaza sin cambios.

## Simulado y limitaciones
Todo en el navegador: los datos no se comparten entre dispositivos ni con la URL de Vercel. Sin emails, pagos ni autenticación.

## Decisiones que el encargo no fijaba
- Moneda en pesos argentinos (voseo del encargo). Paleta ámbar/piedra. Servicios, topes y horarios inventados.
- Un cambio de lista no crea otra inscripción: mantiene el código y deja el evento en el historial.
- El borrador vive en memoria; al recargar se pierde.

## Estado de verificación
`npm install`, `npm test` y `npm run build` NO se ejecutaron antes de subir este código: ningún resultado está verificado todavía. Pendiente: ajustes vinculados (existe la estructura `adjustments`, sin comando ni pantalla) y conciliación manual detallada.
