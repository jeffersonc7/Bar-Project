# Especificación del formulario y la base — Bar Project

Describe el formulario acordado (validado con el piloto "Caja del Bar") y los cambios que la base de Supabase necesita para coincidir con él.

## Contexto

- Supabase: proyecto **Bar Project** (`mhvzuhpcguaresgibjei`). Ya existe la migración `esquema_inicial_bar` con: `categorias`, `perfiles`, `movimientos`, `detalle_venta`, vista `v_movimientos`, trigger `crear_perfil`, RLS.
- Todo el dinero del bar es **efectivo**. La única transferencia es cuando se pasa efectivo de la caja a la cuenta bancaria del bar.
- Registran unas 6 personas desde el celular, a veces **sin internet**.

## Reglas del modelo (no romper)

1. Formato largo: **una fila = un movimiento**. Un día puede tener cualquier cantidad de movimientos de cualquier tipo.
2. `monto` siempre > 0. El signo lo define el **tipo de la categoría** (ingreso suma; gasto y transferencia restan).
3. El saldo **no se guarda**: se calcula (vista).
4. Categorías = lista cerrada (menú). La descripción es texto libre opcional.
5. Varios gastos en un solo envío del formulario se guardan como **varias filas**, unidas por un mismo `lote_id`. Nunca una fila con varias categorías.

## Usuarios

- Personas: Efrén, Viviana, Anahí, Saidy, Yaque, y "Otro" (escribe su nombre).
- Acceso: elegir nombre + **clave única del bar de 4 dígitos** (no hay cuenta por persona).
- Guardar en cada movimiento `registrado_por` (texto con el nombre).

## Tipos de movimiento y preguntas

| Tipo | Preguntas | Obligatorio |
|---|---|---|
| Venta | Fecha · ¿Quién vendió? (misma lista de personas + Otro) · Monto · Nota (ej.: ventas en la tarde) | Fecha, vendedor, monto |
| Gasto (uno o varios) | Fecha · por cada gasto: Categoría · Monto · Descripción | Categoría, monto; descripción solo en "Pagos a personas" (a quién) y "Otro gasto" |
| Transferencia al banco | Fecha · Monto · Nota (comprobante) | Fecha, monto; no puede superar el efectivo en caja |
| Otro ingreso | Fecha · Categoría · Monto · ¿De quién o de qué? | Todo |
| Cierre de caja | Efectivo contado (muestra el esperado y la diferencia) | Monto contado |

Sin campo de método de pago.

### Categorías

- **Ingreso:** Venta bar, Entrega, Donación, Otro ingreso
- **Gasto:** Compras (factura), Refrigerio (pan, pasteles, colas), Eventos y celebraciones (agasajos), Materiales (palas, cuadernos, papeles, cartulinas, borradores), Pagos a personas, Otro gasto
- **Transferencia:** Transferencia al banco

### Validaciones

- Fecha no futura y no anterior al 01-ene-2026 (el cuaderno empieza el 01-feb-2026; una fecha de año 0001 dejaba el panel en blanco). Código `fecha_antigua`: "revisa el año". Además hay un CHECK en `movimientos` y `cierres_caja`. Monto > 0 y ≤ 2000 (aviso de posible punto decimal faltante).
- Un lote (`lote_id`) que ya existe solo se puede reenviar completo; agregarle filas nuevas da `lote_invalido`.
- Pantalla de confirmación antes de guardar.
- Después de guardar, la fecha se mantiene para el siguiente registro.

## Caja

- **Efectivo en caja** = suma de ingresos − gastos − transferencias (histórico completo).
- **Fondo de caja: $150** (configurable). **Para transferir** = max(0, caja − fondo).
- Pantalla muestra los 5 últimos registros.

## Sin internet

- PWA instalable. Los registros se guardan en el celular (IndexedDB) con estado *pendiente* y se envían solos al volver la conexión.
- Cada registro lleva un `id_cliente` (UUID generado en el celular) para que un reenvío no duplique filas.

## Cambios a la base (nueva migración)

1. `categorias`: reemplazar las 9 actuales por la lista de arriba; tipo `transferencia` en lugar de `deposito`.
2. `movimientos`:
   - quitar `metodo_pago`
   - `registrado_por` → `text not null` (nombre), quitar FK a `perfiles`
   - agregar `vendedor text` (solo ventas; obligatorio si la categoría es Venta bar)
   - agregar `lote_id uuid` (agrupa varios gastos de un envío)
   - agregar `id_cliente uuid unique` (evita duplicados al sincronizar)
3. Eliminar `detalle_venta` y `perfiles` (y el trigger `crear_perfil`).
4. Nueva tabla `cierres_caja` (id, fecha, contado, esperado, diferencia, registrado_por, creado_en; después anulado, motivo_anulacion, anulado_por, anulado_en).
5. Nueva tabla `ajustes` (clave, valor) con `fondo_caja = 150` y la clave del bar **guardada como hash**, nunca en texto plano.
6. Vista `v_caja` con efectivo en caja y monto para transferir.
7. Seguridad: como no hay login por persona, el formulario no escribe directo en las tablas. Usar una **función RPC** (`registrar_movimientos`) que verifique la clave del bar y luego inserte. RLS cerrado para el rol `anon` en lectura y escritura directa.

## Anular registros (acordado)

- Nadie borra movimientos. Un admin los **anula** indicando el motivo.
- Columnas en `movimientos`: `anulado boolean default false`, `motivo_anulacion text`, `anulado_por text`, `anulado_en timestamptz`. Si `anulado = true`, el motivo es obligatorio.
- Los anulados no cuentan para la caja ni para el dashboard, pero siguen visibles en el historial.
- La anulación se hace con una función RPC protegida por una **clave de admin** distinta de la del bar.

## Cierre de caja diario (acordado)

- Se hace **un cierre ACTIVO por día**, al final de la jornada (índice único parcial por `fecha` donde `not anulado` en `cierres_caja`).
- El formulario avisa si el día anterior quedó sin cierre activo.
- Si la diferencia no es 0, pedir una nota de explicación antes de guardar.
- **Anular un cierre** (decisión del usuario, 28-nov-2026): igual que los movimientos, un cierre no se borra; el admin lo anula con la RPC `anular_cierre(p_clave_admin, p_cierre_id, p_motivo, p_anulado_por)` (clave de administración y motivo obligatorio de 3 a 300 caracteres). Columnas `anulado`, `motivo_anulacion`, `anulado_por`, `anulado_en`. El cierre anulado se ve en el historial (`panel_publico` lo devuelve con `anulado = true`) pero no cuenta ni evita el aviso de cierre pendiente, y ese día se puede cerrar de nuevo. Un cierre no se edita ni se reactiva. Errores: `cierre_no_existe`, `ya_anulado`, `motivo_invalido`, `nombre_invalido` y los de clave.
- Migración `20261128000000_endurecer_claves_y_cierres` (escrita, NO aplicada).

## Limitador de claves (anti fuerza bruta)

La clave del bar es de 4 dígitos (10 000 combinaciones), así que el limitador es la defensa principal (`privado.verificar_clave`, ámbitos `bar` y `admin` por separado):

- 5 fallos seguidos bloquean 15 min; cada bloqueo seguido duplica la espera hasta 2 h (15, 30, 60, 120).
- **Un acierto NO reinicia nada.** Los celulares sondean con la clave buena cada minuto; si un acierto borrara los fallos, un atacante intercalaría sus intentos con ese sondeo y nunca se bloquearía.
- Los fallos caducan si pasan 2 h sin un fallo nuevo; el nivel escalonado se olvida tras 24 h sin bloqueos.
- `privado.registro_intentos` guarda fallos y como mucho un acierto por hora, ámbito e IP; la IP sale solo de `cf-connecting-ip`, y `x-forwarded-for` se guarda aparte (`xff_no_confiable`, dato que el cliente puede falsificar). Se limpia a los 180 días.
- Riesgo aceptado: el bloqueo es global; cualquiera puede bloquear el registro hasta 2 h (lo registrado queda en la cola sin internet).

## Decisiones tomadas

- **Refrigerio:** una sola categoría; el detalle (pan, pasteles, colas) va en la descripción.
- **Admin:** una sola clave de admin, distinta de la del bar, que conoce solo la persona encargada. Se guarda como hash en `ajustes` (`clave_admin_hash`).

Descartado por ahora: foto de la factura.
