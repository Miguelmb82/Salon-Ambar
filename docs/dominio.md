# Especificación de dominio

**Entidades.** `Servicio` (id, nombre, duración en min, precio de ejemplo en ARS, tope). `Inscripción` (id, código E-000N global, servicio, nombre, email, días, franja, comentario, `listedAt`, historial append-only). `Borrador` (id temporal, versión de catálogo, fecha de actualización; solo en memoria, no ocupa plaza ni numeración). `Comando` (id, tipo, payload, revisión esperada). `Ajuste` (reservado para correcciones vinculadas).

**Relaciones.** Un servicio tiene muchas inscripciones; cada inscripción pertenece a un servicio a la vez.

**Estados.** Borrador → (Confirmar) → Activa. Cambiar de lista no crea otra inscripción: agrega un evento `cambio_lista` al historial de la misma (mismo código) y renueva `listedAt`.

**Cálculos.** Lugares restantes = tope − inscripciones activas del servicio (derivado, nunca almacenado). Lugar en la fila = posición por (`listedAt`, `seq`) dentro del servicio. El email se compara sin espacios y en minúsculas.

**Cupo por servicio y cambio de lista.** Cambiar reserva la plaza del destino y libera la del origen en una sola operación: `apply` valida (revisión, cupo y email del destino) antes de producir el estado nuevo y, si algo falla, devuelve el mismo estado sin escrituras. Se confirma o rechaza completa para que nunca haya una plaza reservada sin liberar la otra, ni una inscripción sin plaza. Caso de referencia: con Color completo y una plaza en Alisado, mover de Alisado a Color falla y deja intactos contadores e inscripción.

**Idempotencia y revisión.** Mismo id + mismos datos = un efecto y mismo resultado; mismo id con otros datos = rechazo; revisión desactualizada = rechazo con la condición fallida.
