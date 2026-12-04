# Prompt de construcción: Salón Ámbar (lista de espera por servicio)

Prompt enviado a Lovable para generar la app.

---

ROL: Desarrollador front-end sénior. Construí una app web completa, funcional y lista para mostrar al cliente (Kodarvia), con React + Tailwind + localStorage, sin backend ni servicios externos reales (no pidas credenciales, no uses Supabase ni Lovable Cloud). El encargo del cliente prevalece sobre todo: hacé exactamente lo pedido, no agregues secciones, banners, popups ni funciones extra, no quites nada. Todos los textos de la interfaz en español rioplatense (voseo). Sin "lorem ipsum".

OBJETIVO: Página informativa de una peluquería de barrio (mucho color, reflejos y alisado sin formol) con agenda llena en servicios largos y formulario de lista de espera POR SERVICIO. Hoy los pedidos llegan sueltos por mensaje y nadie sabe quién pidió primero: la página ordena la espera por servicio y muestra a cada persona su lugar en la fila. Una inscripción ocupa una plaza del servicio elegido. Cambiarla reserva la plaza nueva y libera la anterior como UNA sola operación, tras revalidar ambos cupos. Un rechazo conserva la inscripción anterior.

## PANTALLA PRINCIPAL (única pantalla, en este orden)
1. Encabezado con nombre de prueba en texto (por ejemplo «Salón Ámbar», sin logo) y botón «Anotarme» que hace scroll al formulario.
2. Presentación del salón en dos párrafos.
3. Grilla de los 5 servicios: nombre, duración, precio de ejemplo (moneda en una constante de configuración; por defecto pesos argentinos) y lugares que quedan en su lista. Con lista llena: tarjeta deshabilitada con la leyenda «Lista completa».
4. Franja de horarios (martes a sábado).
5. Formulario: nombre (obligatorio, 2–60 caracteres), email (obligatorio, formato válido), servicio (obligatorio; los servicios con lista llena aparecen deshabilitados con «Lista completa»), días que le sirven (al menos uno, de martes a sábado), franja (mañana o tarde, obligatoria), comentario (opcional, hasta 300 caracteres con contador). Mensaje de error debajo de cada campo inválido.
6. Bloque compacto «Ya estoy anotada/o: cambiar de lista» (código E-000N + email, elegir servicio destino) que dispara la operación de cambio de lista. No crees pantallas ni rutas nuevas.
7. Pie con: exportar copia JSON, restaurar copia (valida y muestra un informe ANTES de confirmar; si es inválida no restaura nada, ni parcialmente) y botón «Reiniciar datos de ejemplo». Sin pantalla adicional.

## REVISIÓN DEL ENVÍO (paso intermedio, sin ser otra ruta)
Al enviar el formulario válido se muestra un resumen editable de los campos aplicables (más importe de ejemplo del servicio). Botón «Volver» conserva el borrador; «Confirmar» valida y guarda UNA sola vez (doble clic o reintento no duplica). El borrador tiene id temporal (ej. draft-xxxx), versión de catálogo y fecha de actualización; no ocupa plaza ni consume numeración definitiva. Al confirmar se ve la confirmación con el código E global (E-0010, E-0011…; numeración nunca reutilizada) y el lugar en la fila de ese servicio.

## ESTADOS Y ERRORES
- Aviso visible, sin perder lo escrito, si falla el guardado en localStorage (el estado confirmado y el borrador se conservan en memoria).
- Una operación con revisión desactualizada o requisito inválido deja intacto el estado confirmado y muestra la condición que falló.

## RETO OBLIGATORIO «Cupo por servicio y cambio de lista»
Validá la acción también en el motor de reglas (no solo en la UI). Caso de referencia: con Color completo y una plaza ocupada en Alisado, mover una inscripción de Alisado a Color FALLA y deja intactos ambos contadores y la inscripción. La operación se confirma o se rechaza completa (reserva destino + liberación origen en una sola escritura). Tras mover, el lugar en la fila del destino es el último de esa lista.

## ARQUITECTURA (lógica separada de pantallas)
- src/domain: funciones puras (reglas, comandos, selectores, migración, validación de copias). src/storage: adaptador de localStorage detrás de una interfaz (con posibilidad de inyectar fallos en tests). src/components y src/pages: UI.
- Clave única de localStorage: «peluqueria-lista-espera:v2» con { schemaVersion: 2, revision, services, enrollments, adjustments, processedCommands, counters:{nextCode} }. Todo bajo un prefijo propio: «vaciar una lista» para probar lista llena debe poder hacerse sin borrar claves de otras apps (documentarlo; opcional helper en consola).
- Comandos con commandId, tipo (CONFIRMAR_INSCRIPCION, CAMBIAR_LISTA), payload y expectedRevision. Mismo commandId + mismos datos = un solo efecto y mismo resultado devuelto; mismo commandId con datos distintos = rechazo sin escrituras. Revisión desactualizada = rechazo sin escrituras con la condición fallida.
- Unicidad: el mismo email (trim + minúsculas) no puede anotarse dos veces en la lista del mismo servicio; sí puede estar en listas distintas.
- Los lugares restantes se DERIVAN de las inscripciones activas y el tope; bajan apenas se confirma una inscripción y persisten tras recargar.
- Registros confirmados con historial append-only y valores aplicados. Una corrección autorizada crea un ajuste vinculado (adjustments) y no reescribe antecedentes. El cambio de lista agrega un evento al historial con servicio origen/destino, fecha y commandId.
- Estados de una inscripción: borrador (no persistido como inscripción) → activa → (cambio de lista = evento sobre la misma inscripción, mismo código E). Documentalo en una tabla de estados.
- Migración v1→v2: v1 era un array plano de inscripciones sin revisión ni historial; la migración preserva ids/códigos; una copia inválida no restaura nada parcialmente.
- Resúmenes/exportaciones concilian con sus registros de origen. Cualquier indicador sin datos aplicables muestra «Sin datos», nunca 0% ni promedio 0.
- Reloj inyectable (clock) para tests.

## DATOS DE EJEMPLO (se cargan al abrir por primera vez)
Cinco servicios con tope: Color completo (tope 3), Reflejos (tope 4), Alisado sin formol (tope 3), Balayage (tope 3), Corte y color (tope 4), con duraciones y precios de ejemplo creíbles. 9 inscripciones E-0001 a E-0009 con emails @example.com, nombres variados, repartidas así: Color completo 3 (queda «Lista completa»), Reflejos 2, Alisado sin formol 1, Balayage 2, Corte y color 1. Fechas creíbles.

## DISEÑO
Responsive, limpio y profesional; debe usarse bien en un celular de 360 px de ancho (probalo). Fotos de Unsplash/Pexels fáciles de reemplazar (una constante de URLs). Paleta cálida sobria elegida por vos y declarada en el README. Todos los botones funcionan; ningún enlace sin destino; sin errores en consola.

## PRUEBAS (Vitest)
Suite reproducible con: fixture aislada del caso «Color completo + una plaza en Alisado», reloj fijo, comandos repetidos (idempotencia), revisiones desactualizadas, fallo del adaptador local (conserva estado y borrador), migración v1→v2 y rechazo de restauración inválida. Agregá el script «npm test». EJECUTALA y reportá los resultados observados reales; no declares aprobada ninguna prueba que no se ejecutó.

## DOCUMENTACIÓN (README.md en la raíz + docs/dominio.md)
README: cómo correr localmente (comandos y versión de Node), estructura de carpetas, cómo se preparan los datos sintéticos y cómo reemplazarlos, cómo cambiar servicios, precios de ejemplo y el tope de cada lista, en qué clave de localStorage mirar las inscripciones, cómo vaciar una lista para probar «Lista completa» sin borrar claves de otras apps, recorrido de demostración por etapas, decisiones de diseño (incluí las que el encargo no especificaba: moneda, paleta, textos), limitaciones de la demo, conciliación manual de un caso completo, qué está simulado, y URL de previsualización. Debe permitir revisar el proyecto sin pedir datos al negocio. docs/dominio.md: entidades, relaciones, tabla de estados, unidades, reglas de cálculo, y la explicación de «cupo por servicio y cambio de lista» y por qué la operación se confirma o rechaza completa.

## VERIFICACIÓN FINAL (antes de terminar)
Probá cada criterio de aceptación: (1) cada servicio muestra lugares restantes y baja al confirmar; (2) lista en su tope deshabilitada en formulario y grilla con «Lista completa»; (3) mismo email no repite en la misma lista; (4) confirmación con código E global y lugar en la fila; (5) tras recargar todo igual; (6) 360 px; (7) caso del reto; (8) idempotencia de comandos; (9) revisión desactualizada conserva el estado y muestra la condición; (10) fallo del adaptador conserva estado y borrador, migración preserva ids, copia inválida no restaura parcialmente; (11) historial y ajustes vinculados; (12) conciliación y «Sin datos»; (13) README completo. Al final listá cada criterio con su estado REAL (cumplido / no verificado) y un resumen de lo simulado.
