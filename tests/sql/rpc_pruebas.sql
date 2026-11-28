-- =============================================================================
-- Pruebas de las RPC y la seguridad de la base (Caja del Bar).
--
-- Se ejecutan dentro de un bloque que SIEMPRE termina con error a propósito: así Postgres
-- revierte todo y no queda nada guardado (ni movimientos, ni claves de prueba, ni intentos).
--
--   Resultado correcto:  ERROR "RESULTADO: N pruebas OK (todo revertido, no quedó nada guardado)"
--   Si algo falla:       ERROR "assertion failed: <prueba>: <respuesta de la RPC>"
--
-- Cómo correrlo: con el agente tester-backend (execute_sql de Supabase) o pegándolo en el
-- SQL Editor. Nunca uses claves reales aquí: este bloque pone claves de prueba temporales.
-- =============================================================================
do $pruebas$
declare
  ok int := 0;
  r jsonb;
  hoy date := (now() at time zone 'America/Guayaquil')::date;
  dia_viejo date := date '2026-01-02'; -- antes del cuaderno (01-feb-2026) y dentro del mínimo
  c_venta smallint;
  c_compras smallint;
  c_pagos smallint;
  c_banco smallint;
  caja0 numeric;
  caja numeric;
  lote uuid := gen_random_uuid();
  id1 uuid := gen_random_uuid();
  id2 uuid := gen_random_uuid();
  id_cierre uuid := gen_random_uuid();
  mov_id bigint;
  cierre_id bigint;
  i int;
begin
  select id into c_venta from public.categorias where nombre = 'Venta bar';
  select id into c_compras from public.categorias where nombre = 'Compras (factura)';
  select id into c_pagos from public.categorias where nombre = 'Pagos a personas';
  select id into c_banco from public.categorias where nombre = 'Transferencia al banco';

  -- Claves de prueba (solo existen dentro de esta transacción).
  update public.ajustes set valor = extensions.crypt('1234', extensions.gen_salt('bf', 4)) where clave = 'clave_bar_hash';
  update public.ajustes set valor = extensions.crypt('admin-123', extensions.gen_salt('bf', 4)) where clave = 'clave_admin_hash';
  update privado.intentos_clave set fallos = 0, bloqueos = 0, bloqueado_hasta = null;
  select efectivo_en_caja into caja0 from public.v_caja;

  -- 1. Menú de categorías
  assert jsonb_array_length(public.obtener_categorias()) = 11, 'obtener_categorias debe devolver 11 categorías';
  ok := ok + 1;

  -- 2-3. Clave del bar
  r := public.resumen_caja('0000');
  assert r ->> 'codigo' = 'clave_invalida', 'clave incorrecta: ' || r::text;
  ok := ok + 1;
  r := public.resumen_caja('1234');
  assert (r ->> 'ok')::boolean and (r ->> 'efectivo_en_caja')::numeric = caja0, 'resumen con clave correcta: ' || r::text;
  ok := ok + 1;

  -- 3b. Panel del dashboard: público (decisión del usuario), no pide clave ni gasta intentos
  update privado.intentos_clave set fallos = 0 where ambito = 'bar';
  r := public.panel_publico();
  assert (select fallos from privado.intentos_clave where ambito = 'bar') = 0, 'panel_publico no debe tocar los intentos de clave';
  ok := ok + 1;
  assert (r ->> 'ok')::boolean
     and jsonb_array_length(r -> 'categorias') = 11
     and jsonb_array_length(r -> 'movimientos') = (select count(*) from public.movimientos)
     and (r -> 'caja' ->> 'efectivo_en_caja')::numeric = caja0, 'panel_publico trae categorías, todos los movimientos y la caja';
  ok := ok + 1;

  -- 4-8. Validaciones de registrar_movimientos
  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_venta, 'monto', 10)));
  assert r ->> 'codigo' = 'vendedor_requerido', 'venta sin vendedor: ' || r::text;
  ok := ok + 1;

  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_venta, 'monto', 2500, 'vendedor', 'Ana')));
  assert r ->> 'codigo' = 'monto_excede_limite', 'monto mayor a 2000: ' || r::text;
  ok := ok + 1;

  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy + 1, 'categoria_id', c_compras, 'monto', 5)));
  assert r ->> 'codigo' = 'fecha_futura', 'fecha futura: ' || r::text;
  ok := ok + 1;

  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_pagos, 'monto', 20)));
  assert r ->> 'codigo' = 'descripcion_requerida', 'pago a personas sin descripción: ' || r::text;
  ok := ok + 1;

  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_compras, 'monto', 1.234)));
  assert r ->> 'codigo' = 'monto_decimales', 'monto con 3 decimales: ' || r::text;
  ok := ok + 1;

  -- 8b. Fecha absurda (año mal escrito): el servidor la rechaza
  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', '0001-01-01', 'categoria_id', c_compras, 'monto', 5)));
  assert r ->> 'codigo' = 'fecha_antigua', 'fecha 0001-01-01 debe dar fecha_antigua: ' || r::text;
  ok := ok + 1;
  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', '2025-12-31', 'categoria_id', c_compras, 'monto', 5)));
  assert r ->> 'codigo' = 'fecha_antigua', 'fecha anterior a 2026 debe dar fecha_antigua: ' || r::text;
  ok := ok + 1;
  r := public.registrar_cierre_caja('1234', 'Prueba', date '0001-01-01', 0, null, gen_random_uuid());
  assert r ->> 'codigo' = 'fecha_antigua', 'cierre con fecha 0001-01-01: ' || r::text;
  ok := ok + 1;
  -- El CHECK de la tabla también lo impide (defensa en profundidad, aunque alguien salte la RPC).
  begin
    insert into public.cierres_caja (fecha, contado, esperado, registrado_por)
    values (date '0001-01-01', 0, 0, 'Prueba');
    assert false, 'la tabla aceptó un cierre del año 0001';
  exception when check_violation then
    ok := ok + 1;
  end;

  -- 9-11. Lote (venta + gasto) e idempotencia por id_cliente
  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(
      jsonb_build_object('id_cliente', id1, 'fecha', hoy, 'categoria_id', c_venta, 'monto', 50, 'vendedor', 'Viviana'),
      jsonb_build_object('id_cliente', id2, 'fecha', hoy, 'categoria_id', c_compras, 'monto', 20, 'descripcion', 'Factura')),
    lote);
  assert (r ->> 'insertados')::int = 2 and (select count(*) from public.movimientos where lote_id = lote) = 2, 'lote de 2: ' || r::text;
  ok := ok + 1;

  select efectivo_en_caja into caja from public.v_caja;
  assert caja = caja0 + 30, format('caja después del lote: esperaba %s, hay %s', caja0 + 30, caja);
  ok := ok + 1;

  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(
      jsonb_build_object('id_cliente', id1, 'fecha', hoy, 'categoria_id', c_venta, 'monto', 50, 'vendedor', 'Viviana'),
      jsonb_build_object('id_cliente', id2, 'fecha', hoy, 'categoria_id', c_compras, 'monto', 20, 'descripcion', 'Factura')),
    lote);
  assert (r ->> 'insertados')::int = 0 and (r ->> 'duplicados')::int = 2
     and (select count(*) from public.movimientos where lote_id = lote) = 2, 'reenvío sin duplicar: ' || r::text;
  ok := ok + 1;

  -- 11b. No se agregan filas nuevas a un lote que ya existe (S-16); reenviarlo completo sigue permitido
  r := public.registrar_movimientos('1234', 'Otra persona', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_compras, 'monto', 1)), lote);
  assert r ->> 'codigo' = 'lote_invalido'
     and (select count(*) from public.movimientos where lote_id = lote) = 2, 'agregar filas a un lote ajeno: ' || r::text;
  ok := ok + 1;

  -- 12. Transferencia mayor que el efectivo
  r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'fecha', hoy, 'categoria_id', c_banco, 'monto', caja + 1)));
  assert r ->> 'codigo' = 'transferencia_excede_caja', 'transferencia > caja: ' || r::text;
  ok := ok + 1;

  -- 13-17. Anulación
  select id into mov_id from public.movimientos where id_cliente = id2;
  r := public.anular_movimiento('mal', mov_id, 'Duplicado', 'Prueba');
  assert r ->> 'codigo' = 'clave_invalida', 'anular con clave mala: ' || r::text;
  ok := ok + 1;

  r := public.anular_movimiento('admin-123', mov_id, ' ', 'Prueba');
  assert r ->> 'codigo' = 'motivo_invalido', 'anular sin motivo: ' || r::text;
  ok := ok + 1;

  r := public.anular_movimiento('admin-123', mov_id, 'Duplicado', 'Prueba');
  select efectivo_en_caja into caja from public.v_caja;
  assert (r ->> 'ok')::boolean and caja = caja0 + 50, 'anular devuelve el gasto a la caja: ' || r::text;
  ok := ok + 1;

  r := public.anular_movimiento('admin-123', mov_id, 'Otra vez', 'Prueba');
  assert r ->> 'codigo' = 'ya_anulado', 'anular dos veces: ' || r::text;
  ok := ok + 1;

  assert exists (select 1 from public.v_movimientos where id = mov_id and anulado and monto_caja = 0),
    'el anulado sigue visible en v_movimientos y no cuenta';
  ok := ok + 1;

  -- 18-19. Nadie edita ni borra movimientos
  begin
    update public.movimientos set monto = 1 where id = mov_id;
    assert false, 'dejó editar el monto de un movimiento';
  exception when restrict_violation then
    ok := ok + 1;
  end;

  -- El borrado no se ejecuta aquí (un hook lo prohíbe): se comprueba que el trigger cubre DELETE.
  assert exists (
    select 1 from pg_trigger
    where tgname = 'movimientos_proteger' and tgrelid = 'public.movimientos'::regclass and (tgtype & 8) <> 0
  ), 'falta el trigger que impide borrar movimientos';
  ok := ok + 1;

  -- 20-23. Cierre de caja (en un día viejo, sin movimientos: esperado = 0)
  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 5, null, id_cierre);
  assert r ->> 'codigo' = 'nota_requerida', 'cierre con diferencia sin nota: ' || r::text;
  ok := ok + 1;

  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 5, 'Sobró por prueba', id_cierre);
  assert (r ->> 'ok')::boolean and (r ->> 'diferencia')::numeric = 5, 'cierre con nota: ' || r::text;
  ok := ok + 1;

  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 5, 'Sobró por prueba', id_cierre);
  assert (r ->> 'duplicado')::boolean, 'reenvío del mismo cierre: ' || r::text;
  ok := ok + 1;

  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 0, null, gen_random_uuid());
  assert r ->> 'codigo' = 'cierre_existente', 'segundo cierre del mismo día: ' || r::text;
  ok := ok + 1;

  -- 23b. Anular un cierre (clave de admin + motivo, igual que un movimiento); nunca se borra
  select id into cierre_id from public.cierres_caja where id_cliente = id_cierre;
  r := public.anular_cierre('1234', cierre_id, 'Error de conteo', 'Prueba');
  assert r ->> 'codigo' = 'clave_invalida', 'anular cierre con la clave del bar (no admin): ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('mal', cierre_id, 'Error de conteo', 'Prueba');
  assert r ->> 'codigo' = 'clave_invalida'
     and not (select anulado from public.cierres_caja where id = cierre_id), 'anular cierre sin clave admin: ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('admin-123', cierre_id, '  ', 'Prueba');
  assert r ->> 'codigo' = 'motivo_invalido', 'anular cierre sin motivo: ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('admin-123', cierre_id, 'Error de conteo', ' ');
  assert r ->> 'codigo' = 'nombre_invalido', 'anular cierre sin nombre: ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('admin-123', -1, 'Error de conteo', 'Prueba');
  assert r ->> 'codigo' = 'cierre_no_existe', 'anular un cierre inexistente: ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('admin-123', cierre_id, 'Error de conteo', 'Prueba');
  assert (r ->> 'ok')::boolean
     and (select anulado and motivo_anulacion = 'Error de conteo' and anulado_por = 'Prueba' and anulado_en is not null
          from public.cierres_caja where id = cierre_id), 'anular cierre con clave admin: ' || r::text;
  ok := ok + 1;
  r := public.anular_cierre('admin-123', cierre_id, 'Otra vez', 'Prueba');
  assert r ->> 'codigo' = 'ya_anulado', 'anular un cierre dos veces: ' || r::text;
  ok := ok + 1;

  -- Tras anular, ese día puede cerrarse de nuevo (un cierre ACTIVO por día), pero no dos activos.
  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 0, null, gen_random_uuid());
  assert (r ->> 'ok')::boolean and not (r ->> 'duplicado')::boolean, 'nuevo cierre tras anular el anterior: ' || r::text;
  ok := ok + 1;
  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 0, null, gen_random_uuid());
  assert r ->> 'codigo' = 'cierre_existente', 'dos cierres activos el mismo día: ' || r::text;
  ok := ok + 1;
  -- Reenviar desde la cola el cierre anulado NO lo recrea.
  r := public.registrar_cierre_caja('1234', 'Prueba', dia_viejo, 5, 'Sobró por prueba', id_cierre);
  assert (r ->> 'duplicado')::boolean and (r ->> 'anulado')::boolean
     and (select count(*) from public.cierres_caja where fecha = dia_viejo) = 2
     and (select count(*) from public.cierres_caja where fecha = dia_viejo and not anulado) = 1,
     'reenvío de un cierre anulado: ' || r::text;
  ok := ok + 1;

  -- panel_publico muestra el cierre anulado con su bandera y el activo sin ella
  r := public.panel_publico();
  assert exists (select 1 from jsonb_array_elements(r -> 'cierres') e
                 where (e ->> 'id')::bigint = cierre_id and (e ->> 'anulado')::boolean
                   and e ->> 'motivo_anulacion' = 'Error de conteo')
     and exists (select 1 from jsonb_array_elements(r -> 'cierres') e
                 where (e ->> 'fecha')::date = dia_viejo and not (e ->> 'anulado')::boolean),
     'panel_publico debe devolver los cierres con la bandera anulado';
  ok := ok + 1;

  -- El aviso de "cierre pendiente" de ayer ignora los cierres anulados (solo si ayer no tiene ya un cierre real).
  if not exists (select 1 from public.cierres_caja where fecha = hoy - 1 and not anulado) then
    r := public.registrar_movimientos('1234', 'Prueba', jsonb_build_array(jsonb_build_object(
      'id_cliente', gen_random_uuid(), 'fecha', hoy - 1, 'categoria_id', c_compras, 'monto', 3)));
    assert (r ->> 'insertados')::int = 1, 'movimiento de ayer: ' || r::text;
    assert (public.resumen_caja('1234') ->> 'cierre_pendiente')::date = hoy - 1, 'ayer con movimiento y sin cierre debe quedar pendiente';
    r := public.registrar_cierre_caja('1234', 'Prueba', hoy - 1, 0, 'Prueba', gen_random_uuid());
    assert (r ->> 'ok')::boolean, 'cierre de ayer: ' || r::text;
    assert public.resumen_caja('1234') ->> 'cierre_pendiente' is null, 'con cierre activo no hay pendiente';
    select id into cierre_id from public.cierres_caja where fecha = hoy - 1 and not anulado;
    r := public.anular_cierre('admin-123', cierre_id, 'Prueba de pendiente', 'Prueba');
    assert (r ->> 'ok')::boolean, 'anular el cierre de ayer: ' || r::text;
    assert (public.resumen_caja('1234') ->> 'cierre_pendiente')::date = hoy - 1, 'con el cierre anulado vuelve a quedar pendiente';
    ok := ok + 1;
  end if;

  select id into cierre_id from public.cierres_caja where id_cliente = id_cierre;
  -- Un cierre no se edita ni se reactiva
  begin
    update public.cierres_caja set contado = 1 where id = cierre_id;
    assert false, 'dejó editar el contado de un cierre';
  exception when restrict_violation then
    ok := ok + 1;
  end;
  begin
    update public.cierres_caja set anulado = false, motivo_anulacion = null, anulado_por = null, anulado_en = null
     where id = cierre_id;
    assert false, 'dejó reactivar un cierre anulado';
  exception when restrict_violation then
    ok := ok + 1;
  end;
  -- Los borrados y vaciados no se ejecutan aquí (un hook los prohíbe): se comprueba que los triggers existen.
  assert (select count(*) from pg_trigger
          where tgname in ('cierres_caja_no_borrar', 'ajustes_no_borrar') and (tgtype & 8) <> 0 and (tgtype & 2) <> 0) = 2
     and (select count(*) from pg_trigger
          where tgname in ('cierres_caja_no_vaciar', 'movimientos_no_vaciar', 'ajustes_no_vaciar')
            and (tgtype & 32) <> 0 and (tgtype & 2) <> 0) = 3,
     'faltan los triggers que impiden borrar cierres/ajustes o vaciar las tablas';
  ok := ok + 1;

  -- 24. Bloqueo tras 5 claves incorrectas
  update privado.intentos_clave set fallos = 0, bloqueado_hasta = null where ambito = 'bar';
  for i in 1..5 loop
    r := public.resumen_caja('9999');
  end loop;
  r := public.resumen_caja('1234');
  assert r ->> 'codigo' = 'bloqueado', 'bloqueo tras 5 fallos: ' || r::text;
  ok := ok + 1;

  -- 24b. Bloqueo de la clave de administración tras 5 fallos (anular es lo más sensible)
  update privado.intentos_clave set fallos = 0, bloqueado_hasta = null where ambito = 'admin';
  for i in 1..5 loop
    r := public.anular_movimiento('mal', mov_id, 'Prueba', 'Prueba');
  end loop;
  r := public.anular_movimiento('admin-123', mov_id, 'Prueba', 'Prueba');
  assert r ->> 'codigo' = 'bloqueado', 'bloqueo de la clave admin tras 5 fallos: ' || r::text;
  ok := ok + 1;

  -- 24c. Bloqueo escalonado: el segundo bloqueo seguido dura el doble (30 min)
  update privado.intentos_clave set bloqueado_hasta = now() - interval '1 second' where ambito = 'bar';
  for i in 1..5 loop
    r := public.resumen_caja('9999');
  end loop;
  assert (select bloqueos = 2 and bloqueado_hasta = now() + interval '30 minutes'
          from privado.intentos_clave where ambito = 'bar'), 'segundo bloqueo seguido debe durar 30 min';
  ok := ok + 1;

  -- 24d. Tope del bloqueo: nunca más de 2 h
  update privado.intentos_clave set bloqueos = 10, bloqueado_hasta = now() - interval '1 second' where ambito = 'bar';
  for i in 1..5 loop
    r := public.resumen_caja('9999');
  end loop;
  assert (select bloqueado_hasta = now() + interval '2 hours'
          from privado.intentos_clave where ambito = 'bar'), 'el bloqueo no debe pasar de 2 h';
  ok := ok + 1;

  -- 24e. Durante el bloqueo solo se cuenta (no se llena el registro); un acierto NO reinicia el escalonado
  r := public.resumen_caja('9999');
  assert r ->> 'codigo' = 'bloqueado'
     and (select rechazados_en_bloqueo > 0 from privado.intentos_clave where ambito = 'bar'),
     'intentos durante el bloqueo deben contarse: ' || r::text;
  ok := ok + 1;
  update privado.intentos_clave set bloqueado_hasta = now() - interval '1 second' where ambito = 'bar';
  r := public.resumen_caja('1234');
  assert (r ->> 'ok')::boolean
     and (select bloqueos > 0 and bloqueado_hasta is not null from privado.intentos_clave where ambito = 'bar'),
     'un acierto NO debe reiniciar el escalonado: ' || r::text;
  ok := ok + 1;

  -- 24f. Registro de intentos para vigilar actividad sospechosa (aciertos y fallos, sin los rechazados en bloqueo)
  assert (select count(*) from privado.registro_intentos
          where momento = now() and ambito = 'bar' and resultado = 'clave_invalida') >= 15
     -- los aciertos se guardan como mucho 1 por hora e IP: puede ser uno anterior a esta prueba
     and exists (select 1 from privado.registro_intentos where momento >= now() - interval '1 hour' and ambito = 'bar' and resultado = 'ok')
     and exists (select 1 from privado.registro_intentos where momento = now() and ambito = 'admin' and resultado = 'clave_invalida'),
     'el registro de intentos debe guardar aciertos y fallos';
  ok := ok + 1;
  assert not has_table_privilege('anon', 'privado.registro_intentos', 'select')
     and not has_function_privilege('anon', 'privado.registrar_intento(text,text)', 'execute'),
     'el público no debe ver el registro de intentos';
  ok := ok + 1;

  -- 24g. 4 fallos, un acierto de otro celular y 1 fallo más => bloqueado (el sondeo no regala intentos)
  update privado.intentos_clave set fallos = 0, bloqueos = 0, bloqueado_hasta = null, ultimo_fallo = null where ambito = 'bar';
  for i in 1..4 loop r := public.resumen_caja('9999'); end loop;
  r := public.resumen_caja('1234');
  r := public.resumen_caja('9999');
  assert (select bloqueado_hasta > now() from privado.intentos_clave where ambito = 'bar'), 'el acierto intermedio no debe dar intentos extra';
  ok := ok + 1;

  -- 24h. Los fallos caducan tras 2 h sin fallos (un tecleo viejo no se acumula)...
  update privado.intentos_clave set fallos = 4, bloqueos = 0, bloqueado_hasta = null, ultimo_fallo = now() - interval '3 hours' where ambito = 'bar';
  r := public.resumen_caja('9999');
  assert (select fallos = 1 and bloqueado_hasta is null from privado.intentos_clave where ambito = 'bar'),
    'fallos de hace 3 h no deben acumularse';
  ok := ok + 1;
  -- ...pero no antes: 4 fallos de hace 1 h + 1 ahora = bloqueo (el atacante no gana intentos esperando 15 min)
  update privado.intentos_clave set fallos = 4, bloqueos = 0, bloqueado_hasta = null, ultimo_fallo = now() - interval '1 hour' where ambito = 'bar';
  r := public.resumen_caja('9999');
  assert (select bloqueado_hasta > now() from privado.intentos_clave where ambito = 'bar'),
    '4 fallos de hace 1 h + 1 fallo deben bloquear';
  ok := ok + 1;

  -- 24i. El escalonado se olvida tras 24 h sin bloqueos
  update privado.intentos_clave set fallos = 0, bloqueos = 3, bloqueado_hasta = now() - interval '25 hours', ultimo_fallo = now() - interval '25 hours' where ambito = 'bar';
  for i in 1..5 loop r := public.resumen_caja('9999'); end loop;
  assert (select bloqueos = 1 and bloqueado_hasta = now() + interval '15 minutes' from privado.intentos_clave where ambito = 'bar'),
    'tras 24 h sin bloqueos el escalonado vuelve a 15 min';
  ok := ok + 1;

  -- 24j. IP del registro: solo cf-connecting-ip; x-forwarded-for va aparte (no confiable); 1 acierto por hora e IP
  update privado.intentos_clave set fallos = 0, bloqueos = 0, bloqueado_hasta = null, ultimo_fallo = null where ambito = 'bar';
  perform set_config('request.headers', '{"cf-connecting-ip":"203.0.113.7","x-forwarded-for":"6.6.6.6","user-agent":"prueba"}', true);
  r := public.resumen_caja('1234');
  r := public.resumen_caja('1234');
  r := public.resumen_caja('0000');
  assert (select count(*) from privado.registro_intentos where ip = '203.0.113.7' and resultado = 'ok') = 1
     and (select count(*) from privado.registro_intentos where ip = '203.0.113.7' and resultado = 'clave_invalida' and xff_no_confiable = '6.6.6.6') = 1,
     'registro: IP de cf-connecting-ip, un solo acierto por hora e IP';
  ok := ok + 1;
  perform set_config('request.headers', '{"x-forwarded-for":"6.6.6.6"}', true);
  r := public.resumen_caja('0000');
  assert exists (select 1 from privado.registro_intentos where ip is null and xff_no_confiable = '6.6.6.6'),
     'sin cf-connecting-ip la IP queda vacía (x-forwarded-for no se toma como IP)';
  ok := ok + 1;
  perform set_config('request.headers', '', true);

  -- 25-28. Permisos y RLS
  assert not has_table_privilege('anon', 'public.movimientos', 'select')
     and not has_table_privilege('anon', 'public.movimientos', 'insert')
     and not has_table_privilege('anon', 'public.ajustes', 'select'), 'anon no debe leer ni escribir tablas';
  ok := ok + 1;

  -- Sin restos del login por correo: ni políticas ni SELECT para authenticated (S-14).
  assert not exists (select 1 from pg_policies where schemaname = 'public')
     and not has_table_privilege('authenticated', 'public.movimientos', 'select')
     and not has_table_privilege('authenticated', 'public.cierres_caja', 'select')
     and not has_table_privilege('authenticated', 'public.ajustes', 'select')
     and not has_table_privilege('authenticated', 'public.v_caja', 'select'),
     'no deben quedar políticas ni SELECT para authenticated';
  ok := ok + 1;

  -- Una función nueva en privado nace sin EXECUTE para PUBLIC (default privileges)
  create function privado.zz_prueba_permisos() returns int language sql set search_path = '' as $f$ select 1 $f$;
  assert (select proacl is not null and proacl::text !~ '(^|,)=' from pg_proc where oid = 'privado.zz_prueba_permisos()'::regprocedure)
     and not has_function_privilege('anon', 'privado.zz_prueba_permisos()', 'execute'),
     'las funciones nuevas de privado no deben ser ejecutables por PUBLIC';
  ok := ok + 1;

  -- Intencional: el público (anon) ejecuta SOLO estas 7 RPC; las de escritura verifican la clave por dentro
  -- y panel_publico / obtener_categorias son lectura pública (decisión del usuario).
  -- (el aviso WARN *_security_definer_function_executable de Supabase es esperado por este diseño).
  assert has_function_privilege('anon', 'public.registrar_movimientos(text,text,jsonb,uuid)', 'execute')
     and has_function_privilege('anon', 'public.anular_movimiento(text,bigint,text,text)', 'execute')
     and has_function_privilege('anon', 'public.panel_publico()', 'execute')
     and has_function_privilege('anon', 'public.resumen_caja(text)', 'execute')
     and has_function_privilege('anon', 'public.registrar_cierre_caja(text,text,date,numeric,text,uuid)', 'execute')
     and has_function_privilege('anon', 'public.anular_cierre(text,bigint,text,text)', 'execute')
     and has_function_privilege('anon', 'public.obtener_categorias()', 'execute')
     and not has_function_privilege('anon', 'privado.verificar_clave(text,text)', 'execute')
     and not exists (
       select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef
         and p.proname not in ('registrar_movimientos', 'anular_movimiento', 'panel_publico', 'resumen_caja', 'registrar_cierre_caja', 'anular_cierre', 'obtener_categorias')
         and has_function_privilege('anon', p.oid, 'execute')
     ), 'permisos de funciones: anon solo debe ejecutar las 7 RPC con clave';
  ok := ok + 1;

  assert (select bool_and(relrowsecurity) from pg_class where oid in (
    'public.movimientos'::regclass, 'public.ajustes'::regclass, 'public.cierres_caja'::regclass, 'public.categorias'::regclass)),
    'RLS debe estar activo en las 4 tablas';
  ok := ok + 1;

  begin
    update public.ajustes set valor = '1234' where clave = 'clave_bar_hash';
    assert false, 'aceptó una clave en texto plano';
  exception when check_violation then
    ok := ok + 1;
  end;

  raise exception 'RESULTADO: % pruebas OK (todo revertido, no quedó nada guardado)', ok;
end
$pruebas$;
