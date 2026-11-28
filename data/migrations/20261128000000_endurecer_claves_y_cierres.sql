-- =============================================================================
-- Bar Project - migración 20261128000000_endurecer_claves_y_cierres
-- Auditoría de seguridad (28-nov-2026). Proyecto Supabase: mhvzuhpcguaresgibjei.
--
-- NO APLICADA: requiere confirmación del usuario; el proyecto está hibernado.
-- (Probada solo en una réplica local desechable PGlite con las 5 migraciones anteriores.)
--
-- Qué hace
--   A1 Limitador de claves (S-01). Un acierto YA NO reinicia los fallos ni el escalonado: los
--      celulares sondean cada minuto con la clave buena y regalaban intentos infinitos al atacante.
--      Los fallos caducan tras 2 h sin fallos (la propuesta original decía 15 min; ver nota abajo)
--      y el nivel escalonado se olvida tras 24 h sin bloqueos.
--   A2 Registro de intentos (S-04, S-12). IP solo de cf-connecting-ip (lo escribe Cloudflare);
--      x-forwarded-for se guarda aparte como dato NO confiable. Como mucho 1 acierto por hora por
--      ámbito e IP. Limpieza de filas con más de 180 días.
--   A3 Fecha mínima (S-03). CHECK fecha >= 2026-01-01 (NOT VALID) en movimientos y cierres_caja:
--      una fecha del año 0001 dejaba el panel público en blanco para todos.
--   A4 Se quitan los restos del login por correo (S-14): políticas dashboard_lee_* y SELECT a
--      authenticated.
--   A5 Defensa en profundidad (S-08, S-15): cierres_caja y ajustes no se borran; ninguna tabla
--      sensible se vacía; las funciones nuevas de privado nacen sin EXECUTE para PUBLIC.
--   A6 fecha_antigua (revisa el año) y lote_invalido (no se agregan filas a un lote ajeno, S-16)
--      dentro de registrar_movimientos; fecha_antigua también en registrar_cierre_caja.
--   A7 Cierres anulables (S-10). Un cierre ACTIVO por día (antes: un cierre por día). Columnas
--      anulado / motivo_anulacion / anulado_por / anulado_en, índice único parcial por fecha,
--      RPC anular_cierre (clave de admin + motivo, igual que anular_movimiento),
--      registrar_cierre_caja y resumen_caja ignoran los cierres anulados y panel_publico los
--      devuelve con su bandera "anulado" (se ven en el historial pero no cuentan).
--
-- Desviaciones respecto a la propuesta del auditor (propuesta_arreglos.sql)
--   * Ventana de fallos: 2 horas, no 15 minutos. Con 15 min un atacante puede dar 4 intentos cada
--     15 min (unos 384 al día, la clave de 4 dígitos cae en ~2 semanas); con 2 h son 48 al día, por
--     debajo de lo que permite el bloqueo escalonado (unos 60 al día). Es la constante c_ventana.
--   * `alter default privileges IN SCHEMA privado revoke ...` NO hace nada en Postgres (un REVOKE
--     por esquema no quita el EXECUTE implícito de PUBLIC; comprobado en la réplica). Aquí se usa la
--     forma global del rol que migra: toda función nueva nace sin EXECUTE para PUBLIC. Las RPC de
--     public ya se conceden a mano (anon/authenticated) en cada migración, así que no cambia nada.
--   * Se agrega un trigger que impide editar los campos contables de un cierre (solo permite
--     anulado false -> true), igual que movimientos_proteger.
--   * resumen_caja también cambia: el aviso de "cierre pendiente de ayer" debe ignorar anulados.
--
-- Códigos de error nuevos: fecha_antigua, lote_invalido, cierre_no_existe.
-- (ya_anulado, motivo_invalido, nombre_invalido y los de clave se reutilizan en anular_cierre.)
--
-- ANTES de aplicar (solo lectura, deben dar 0; si no, el CHECK impediría tocar esas filas):
--   select count(*) from public.movimientos  where fecha < date '2026-01-01';
--   select count(*) from public.cierres_caja where fecha < date '2026-01-01';
-- Después de aplicar, si ambas dieron 0, se puede validar el CHECK (sin bloqueos largos):
--   alter table public.movimientos  validate constraint movimientos_fecha_min_check;
--   alter table public.cierres_caja validate constraint cierres_caja_fecha_min_check;
--
-- PASO MANUAL (no se puede escribir en este archivo: el hook del proyecto lo bloquea):
--   Quitar las tablas movimientos y cierres_caja de la publicación supabase_realtime. Se hace a
--   mano en el panel de Supabase (Database > Publications > supabase_realtime, apagar esas dos
--   tablas) o con la sentencia ALTER PUBLICATION ... DROP TABLE escrita por el usuario fuera de
--   Claude. La app ya no usa Realtime y sin SELECT para authenticated no entrega nada útil.
--
-- Después de aplicar: correr tests/sql/rpc_pruebas.sql, `npm run probar:api` y get_advisors;
-- regenerar src/bar/lib/database.types.ts (esta migración ya trae una versión escrita a mano).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- A1. Limitador de claves
--   * 5 fallos seguidos => bloqueo de 15 min; cada bloqueo seguido duplica la espera hasta 2 h.
--   * Un acierto NO reinicia nada.
--   * Los fallos caducan si pasan 2 h sin un fallo nuevo (un tecleo equivocado de hace semanas
--     no se acumula); el nivel escalonado se olvida tras 24 h sin bloqueos.
-- -----------------------------------------------------------------------------
alter table privado.intentos_clave add column if not exists ultimo_fallo timestamptz;
-- El limitador trabaja sobre estas dos filas: si faltaran, los UPDATE no tocarían nada y nunca
-- bloquearía. Ya las crea cambios_formulario; se aseguran aquí por si alguien las quitó.
insert into privado.intentos_clave (ambito) values ('bar'), ('admin') on conflict (ambito) do nothing;

create or replace function privado.verificar_clave(p_ambito text, p_clave text)
returns text
language plpgsql
set search_path = ''
as $fn$
declare
  c_max_fallos  constant int      := 5;
  c_ventana     constant interval := interval '2 hours';
  c_bloqueo     constant interval := interval '15 minutes';
  c_bloqueo_max constant interval := interval '2 hours';
  c_olvido      constant interval := interval '24 hours';
  v_hash   text;
  v_fila   privado.intentos_clave%rowtype;
  v_fallos int;
  v_nivel  int;
begin
  if p_ambito not in ('bar', 'admin') then
    raise exception 'ámbito de clave desconocido';
  end if;

  select * into v_fila from privado.intentos_clave where ambito = p_ambito for update;

  if v_fila.bloqueado_hasta is not null and v_fila.bloqueado_hasta > now() then
    update privado.intentos_clave
       set rechazados_en_bloqueo = rechazados_en_bloqueo + 1
     where ambito = p_ambito;
    return 'bloqueado';
  end if;

  select valor into v_hash from public.ajustes where clave = 'clave_' || p_ambito || '_hash';
  if v_hash is null then
    return 'clave_no_configurada';
  end if;

  if p_clave is not null and p_clave <> '' and v_hash = extensions.crypt(p_clave, v_hash) then
    perform privado.registrar_intento(p_ambito, 'ok');   -- sin reinicio de contadores
    return 'ok';
  end if;

  -- Fallos vigentes (caducan si el último fue hace más de c_ventana) y nivel escalonado vigente.
  v_fallos := case when v_fila.ultimo_fallo is null or v_fila.ultimo_fallo < now() - c_ventana
                   then 0 else v_fila.fallos end;
  v_nivel  := case when v_fila.bloqueado_hasta is null or v_fila.bloqueado_hasta < now() - c_olvido
                   then 0 else v_fila.bloqueos end;

  if v_fallos + 1 >= c_max_fallos then
    update privado.intentos_clave
       set fallos = 0,
           ultimo_fallo = now(),
           bloqueos = least(v_nivel + 1, 10),
           bloqueado_hasta = now() + least(c_bloqueo * power(2, least(v_nivel, 10)), c_bloqueo_max)
     where ambito = p_ambito;
  else
    update privado.intentos_clave
       set fallos = v_fallos + 1,
           ultimo_fallo = now()
     where ambito = p_ambito;
  end if;
  perform privado.registrar_intento(p_ambito, 'clave_invalida');
  return 'clave_invalida';
end
$fn$;


-- -----------------------------------------------------------------------------
-- A2. Registro de intentos
--   * ip: SOLO de cf-connecting-ip. x-forwarded-for lo puede escribir el cliente: va aparte.
--   * Aciertos: como mucho 1 por hora por ámbito e IP (los celulares sondean cada minuto).
--   * Los fallos no se limitan aquí: ya los limita el bloqueo (5 por bloqueo).
--   * Retención 180 días. pg_cron no está instalado: limpieza ocasional (~1 de cada 200 llamadas).
-- -----------------------------------------------------------------------------
alter table privado.registro_intentos add column if not exists xff_no_confiable text;

create or replace function privado.registrar_intento(p_ambito text, p_resultado text)
returns void
language plpgsql
set search_path = ''
as $fn$
declare
  v_cab jsonb;
  v_ip  text;
begin
  begin
    v_cab := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_cab := null;
  end;
  v_ip := left(nullif(btrim(v_cab ->> 'cf-connecting-ip'), ''), 64);

  if p_resultado = 'ok' and exists (
       select 1 from privado.registro_intentos
        where ambito = p_ambito and resultado = 'ok' and ip is not distinct from v_ip
          and momento > now() - interval '1 hour') then
    return;
  end if;

  insert into privado.registro_intentos (ambito, resultado, ip, xff_no_confiable, navegador)
  values (p_ambito, p_resultado, v_ip, left(v_cab ->> 'x-forwarded-for', 200), left(v_cab ->> 'user-agent', 200));

  if random() < 0.005 then
    delete from privado.registro_intentos where momento < now() - interval '180 days';
  end if;
end
$fn$;


-- -----------------------------------------------------------------------------
-- A3. Fecha mínima: el cuaderno empieza el 01-feb-2026; nada antes de 2026.
--     NOT VALID: no revisa lo existente (ver las comprobaciones de la cabecera), sí lo nuevo.
-- -----------------------------------------------------------------------------
alter table public.movimientos
  add constraint movimientos_fecha_min_check check (fecha >= date '2026-01-01') not valid;
alter table public.cierres_caja
  add constraint cierres_caja_fecha_min_check check (fecha >= date '2026-01-01') not valid;


-- -----------------------------------------------------------------------------
-- A4. Restos sin uso del login por correo (la app ya no usa Supabase Auth)
-- -----------------------------------------------------------------------------
drop policy if exists dashboard_lee_movimientos on public.movimientos;
drop policy if exists dashboard_lee_categorias  on public.categorias;
drop policy if exists dashboard_lee_cierres     on public.cierres_caja;
drop policy if exists dashboard_lee_fondo       on public.ajustes;
revoke select on public.movimientos, public.categorias, public.cierres_caja, public.ajustes,
                 public.v_movimientos, public.v_caja from authenticated;


-- -----------------------------------------------------------------------------
-- A5. Defensa en profundidad: cierres y ajustes no se borran; nada se vacía
-- -----------------------------------------------------------------------------
create or replace function privado.no_borrar()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  raise exception 'En % no se borra ni se vacía nada: se corrige con una RPC.', tg_table_name
    using errcode = 'restrict_violation';
end
$fn$;

create trigger cierres_caja_no_borrar before delete   on public.cierres_caja for each row       execute function privado.no_borrar();
create trigger ajustes_no_borrar      before delete   on public.ajustes      for each row       execute function privado.no_borrar();
create trigger cierres_caja_no_vaciar before truncate on public.cierres_caja for each statement execute function privado.no_borrar();
create trigger movimientos_no_vaciar  before truncate on public.movimientos  for each statement execute function privado.no_borrar();
create trigger ajustes_no_vaciar      before truncate on public.ajustes      for each statement execute function privado.no_borrar();

-- Las funciones nuevas nacen sin EXECUTE para PUBLIC. La forma "in schema privado" no tiene efecto
-- (un REVOKE por esquema no quita el EXECUTE implícito de PUBLIC): se usa la forma global del rol
-- que migra. Las RPC públicas se conceden a mano, así que nada cambia para ellas.
alter default privileges revoke execute on functions from public;


-- -----------------------------------------------------------------------------
-- A7a. cierres_caja: anulables. Un cierre ACTIVO por día.
-- -----------------------------------------------------------------------------
alter table public.cierres_caja
  add column anulado          boolean not null default false,
  add column motivo_anulacion text,
  add column anulado_por      text,
  add column anulado_en       timestamptz;

-- Anulado => motivo, quién y cuándo. No anulado => esos campos vacíos (igual que movimientos).
alter table public.cierres_caja
  add constraint cierres_caja_anulacion_check check (
    anulado = false
    or (nullif(btrim(motivo_anulacion), '') is not null and anulado_por is not null and anulado_en is not null)
  ),
  add constraint cierres_caja_anulacion_vacia_check check (
    anulado = true
    or (motivo_anulacion is null and anulado_por is null and anulado_en is null)
  );

-- Antes: unique (fecha). Ahora solo los cierres activos son únicos por fecha.
alter table public.cierres_caja drop constraint if exists cierres_caja_fecha_key;
create unique index cierres_caja_fecha_activo_key on public.cierres_caja (fecha) where not anulado;

-- Un cierre no se edita (solo se anula) y un cierre anulado no se reactiva. Nunca se borra (A5).
create or replace function privado.proteger_cierre()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if new.id             is distinct from old.id
     or new.fecha          is distinct from old.fecha
     or new.contado        is distinct from old.contado
     or new.esperado       is distinct from old.esperado
     or new.nota           is distinct from old.nota
     or new.registrado_por is distinct from old.registrado_por
     or new.id_cliente     is distinct from old.id_cliente
     or new.creado_en      is distinct from old.creado_en then
    raise exception 'Fecha, montos y autoría de un cierre no se editan: anúlalo y regístralo de nuevo.'
      using errcode = 'restrict_violation';
  end if;

  if old.anulado and (
       not new.anulado
       or new.motivo_anulacion is distinct from old.motivo_anulacion
       or new.anulado_por      is distinct from old.anulado_por
       or new.anulado_en       is distinct from old.anulado_en) then
    raise exception 'Un cierre anulado no se modifica ni se reactiva.'
      using errcode = 'restrict_violation';
  end if;

  return new;
end
$fn$;

create trigger cierres_caja_proteger
  before update on public.cierres_caja
  for each row execute function privado.proteger_cierre();


-- -----------------------------------------------------------------------------
-- A7b / A6. RPC (se reemplazan completas: SECURITY DEFINER, search_path vacío)
-- -----------------------------------------------------------------------------

-- resumen_caja: igual que antes, pero el aviso de "cierre pendiente" ignora los cierres anulados.
create or replace function public.resumen_caja(p_clave text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_estado   text;
  v_hoy      date := (now() at time zone 'America/Guayaquil')::date;
  v_ayer     date := ((now() at time zone 'America/Guayaquil')::date - 1);
  v_caja     public.v_caja%rowtype;
  v_ultimos  jsonb;
  v_pend     date;
begin
  v_estado := privado.verificar_clave('bar', p_clave);
  if v_estado <> 'ok' then
    return privado.err_clave(v_estado);
  end if;

  select * into v_caja from public.v_caja;

  select coalesce(jsonb_agg(to_jsonb(u) order by u.creado_en desc, u.id desc), '[]'::jsonb)
    into v_ultimos
  from (
    select m.id, m.fecha, c.nombre as categoria, c.tipo, m.monto, m.descripcion,
           m.vendedor, m.registrado_por, m.creado_en
    from public.movimientos m
    join public.categorias c on c.id = m.categoria_id
    where not m.anulado and m.fuente = 'formulario'
    order by m.creado_en desc, m.id desc
    limit 5
  ) u;

  -- Día anterior con movimientos activos y sin cierre ACTIVO.
  if exists (select 1 from public.movimientos m where m.fecha = v_ayer and not m.anulado)
     and not exists (select 1 from public.cierres_caja k where k.fecha = v_ayer and not k.anulado) then
    v_pend := v_ayer;
  end if;

  return jsonb_build_object(
    'ok', true,
    'hoy', v_hoy,
    'efectivo_en_caja', v_caja.efectivo_en_caja,
    'fondo_caja', v_caja.fondo_caja,
    'para_transferir', v_caja.para_transferir,
    'ultimos', v_ultimos,
    'cierre_pendiente', v_pend
  );
end
$fn$;

-- registrar_movimientos: + fecha_antigua (A6) y lote_invalido (A6, S-16). Resto igual.
create or replace function public.registrar_movimientos(
  p_clave           text,
  p_registrado_por  text,
  p_movimientos     jsonb,
  p_lote_id         uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  c_fecha_min constant date := date '2026-01-01';
  v_estado  text;
  v_nombre  text := nullif(btrim(p_registrado_por), '');
  v_hoy     date := (now() at time zone 'America/Guayaquil')::date;
  v_lote    uuid := coalesce(p_lote_id, gen_random_uuid());
  v_item    jsonb;
  v_i       int := 0;
  v_id      uuid;
  v_fecha   date;
  v_catid   smallint;
  v_monto   numeric;
  v_desc    text;
  v_vend    text;
  v_cat     public.categorias%rowtype;
  v_ids     uuid[] := '{}';
  v_filas   jsonb := '[]'::jsonb;
  v_nuevas  int := 0;
  v_dups    int := 0;
  v_ins     int := 0;
  v_transf  numeric := 0;
  v_caja    numeric;
begin
  v_estado := privado.verificar_clave('bar', p_clave);
  if v_estado <> 'ok' then
    return privado.err_clave(v_estado);
  end if;

  -- Serializa escrituras que dependen del saldo (transferencia <= efectivo en caja).
  perform pg_advisory_xact_lock(hashtext('bar:caja'));

  if v_nombre is null or length(v_nombre) > 60 then
    return privado.err('nombre_invalido', 'Indica quién registra (máx. 60 caracteres).');
  end if;
  if jsonb_typeof(p_movimientos) is distinct from 'array'
     or jsonb_array_length(p_movimientos) not between 1 and 50 then
    return privado.err('datos_invalidos', 'p_movimientos debe ser un arreglo de 1 a 50 movimientos.');
  end if;

  -- Fase 1: validar TODO antes de escribir nada.
  for v_item in select value from jsonb_array_elements(p_movimientos) loop
    v_i := v_i + 1;

    begin
      if jsonb_typeof(v_item) <> 'object' then
        return privado.err('datos_invalidos', 'Cada movimiento debe ser un objeto.', jsonb_build_object('indice', v_i));
      end if;
      v_id    := (v_item ->> 'id_cliente')::uuid;
      v_fecha := (v_item ->> 'fecha')::date;
      v_catid := (v_item ->> 'categoria_id')::smallint;
      v_monto := (v_item ->> 'monto')::numeric;
    exception when others then
      return privado.err('datos_invalidos', 'Formato de datos incorrecto.', jsonb_build_object('indice', v_i));
    end;

    if v_id is null then
      return privado.err('id_cliente_requerido', 'Falta id_cliente.', jsonb_build_object('indice', v_i));
    end if;
    if v_id = any (v_ids) then
      return privado.err('id_cliente_repetido', 'id_cliente repetido en el envío.', jsonb_build_object('indice', v_i));
    end if;
    v_ids := v_ids || v_id;

    if v_fecha is null or not isfinite(v_fecha) then
      return privado.err('fecha_requerida', 'La fecha es obligatoria.', jsonb_build_object('indice', v_i));
    end if;
    if v_fecha > v_hoy then
      return privado.err('fecha_futura', 'La fecha no puede ser futura.', jsonb_build_object('indice', v_i));
    end if;
    if v_fecha < c_fecha_min then
      return privado.err('fecha_antigua', 'La fecha es demasiado antigua: revisa el año.', jsonb_build_object('indice', v_i));
    end if;

    select * into v_cat from public.categorias where id = v_catid and activa;
    if not found then
      return privado.err('categoria_invalida', 'Categoría inexistente o inactiva.', jsonb_build_object('indice', v_i));
    end if;

    -- NaN se rechaza solo: en Postgres NaN > cualquier número, así que falla el tope de 2000.
    if v_monto is null or v_monto <= 0 then
      return privado.err('monto_invalido', 'El monto debe ser mayor que 0.', jsonb_build_object('indice', v_i));
    end if;
    if v_monto > 2000 then
      return privado.err('monto_excede_limite', 'El monto no puede superar 2000 (¿falta el punto decimal?).', jsonb_build_object('indice', v_i));
    end if;
    if v_monto <> round(v_monto, 2) then
      return privado.err('monto_decimales', 'El monto admite máximo 2 decimales.', jsonb_build_object('indice', v_i));
    end if;

    v_desc := nullif(btrim(v_item ->> 'descripcion'), '');
    if v_desc is not null and length(v_desc) > 500 then
      return privado.err('descripcion_larga', 'La descripción admite máximo 500 caracteres.', jsonb_build_object('indice', v_i));
    end if;
    if v_cat.requiere_descripcion and v_desc is null then
      return privado.err('descripcion_requerida', 'Esta categoría requiere descripción.', jsonb_build_object('indice', v_i));
    end if;

    if v_cat.requiere_vendedor then
      v_vend := nullif(btrim(v_item ->> 'vendedor'), '');
      if v_vend is null then
        return privado.err('vendedor_requerido', 'Indica quién vendió.', jsonb_build_object('indice', v_i));
      end if;
      if length(v_vend) > 60 then
        return privado.err('vendedor_largo', 'El nombre del vendedor admite máximo 60 caracteres.', jsonb_build_object('indice', v_i));
      end if;
    else
      v_vend := null;
    end if;

    -- Reenvío: si ya existe, se omite (no cuenta para la validación de caja).
    if exists (select 1 from public.movimientos where id_cliente = v_id) then
      v_dups := v_dups + 1;
      continue;
    end if;

    if v_cat.tipo = 'transferencia' then
      v_transf := v_transf + v_monto;
    end if;
    v_nuevas := v_nuevas + 1;
    v_filas := v_filas || jsonb_build_object(
      'id_cliente', v_id, 'fecha', v_fecha, 'categoria_id', v_catid,
      'monto', v_monto, 'descripcion', v_desc, 'vendedor', v_vend);
  end loop;

  -- Un lote que ya existe solo se puede reenviar completo (todo duplicado): no se agregan filas
  -- nuevas a un envío anterior ni de otra persona.
  if v_nuevas > 0 and exists (select 1 from public.movimientos where lote_id = v_lote) then
    return privado.err('lote_invalido', 'Ese lote ya existe: no se pueden agregar filas a un envío anterior.');
  end if;

  -- Una transferencia no puede superar el efectivo en caja (conservador: suma de las
  -- transferencias nuevas del envío contra la caja ANTES del envío).
  if v_transf > 0 then
    select efectivo_en_caja into v_caja from public.v_caja;
    if v_transf > v_caja then
      return privado.err('transferencia_excede_caja',
        'La transferencia supera el efectivo en caja.',
        jsonb_build_object('efectivo_en_caja', v_caja));
    end if;
  end if;

  -- Fase 2: escribir. Subtransacción: si algo falla, no queda nada a medias.
  if v_nuevas > 0 then
    begin
      insert into public.movimientos
        (fecha, categoria_id, monto, descripcion, vendedor, registrado_por, lote_id, id_cliente, fuente)
      select f.fecha, f.categoria_id, f.monto, f.descripcion, f.vendedor,
             v_nombre, v_lote, f.id_cliente, 'formulario'
      from jsonb_to_recordset(v_filas)
           as f(fecha date, categoria_id smallint, monto numeric, descripcion text, vendedor text, id_cliente uuid)
      on conflict (id_cliente) do nothing;
      get diagnostics v_ins = row_count;
    exception when others then
      return privado.err('error_guardado', 'No se pudo guardar. Intenta de nuevo.',
                         jsonb_build_object('sqlstate', sqlstate));
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'lote_id', v_lote,
    'insertados', v_ins,
    'duplicados', v_dups + (v_nuevas - v_ins),
    'efectivo_en_caja', (select efectivo_en_caja from public.v_caja)
  );
end
$fn$;

-- registrar_cierre_caja: un cierre ACTIVO por día; + fecha_antigua. Un reenvío de un cierre ya
-- guardado (aunque luego se anulara) responde duplicado y NO crea otro.
create or replace function public.registrar_cierre_caja(
  p_clave           text,
  p_registrado_por  text,
  p_fecha           date,
  p_contado         numeric,
  p_nota            text default null,
  p_id_cliente      uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  c_fecha_min constant date := date '2026-01-01';
  v_estado    text;
  v_nombre    text := nullif(btrim(p_registrado_por), '');
  v_nota      text := nullif(btrim(p_nota), '');
  v_hoy       date := (now() at time zone 'America/Guayaquil')::date;
  v_esperado  numeric;
  v_dif       numeric;
  v_previo    public.cierres_caja%rowtype;
begin
  v_estado := privado.verificar_clave('bar', p_clave);
  if v_estado <> 'ok' then
    return privado.err_clave(v_estado);
  end if;

  perform pg_advisory_xact_lock(hashtext('bar:caja'));

  if v_nombre is null or length(v_nombre) > 60 then
    return privado.err('nombre_invalido', 'Indica quién registra (máx. 60 caracteres).');
  end if;
  if p_id_cliente is null then
    return privado.err('id_cliente_requerido', 'Falta id_cliente.');
  end if;
  if p_fecha is null or not isfinite(p_fecha) then
    return privado.err('fecha_requerida', 'La fecha es obligatoria.');
  end if;
  if p_fecha > v_hoy then
    return privado.err('fecha_futura', 'La fecha no puede ser futura.');
  end if;
  if p_fecha < c_fecha_min then
    return privado.err('fecha_antigua', 'La fecha es demasiado antigua: revisa el año.');
  end if;
  -- Tope de cordura (la caja nunca debería acercarse a esto); evita errores de dedo.
  if p_contado is null or p_contado < 0 or p_contado > 100000 then
    return privado.err('monto_invalido', 'El efectivo contado debe estar entre 0 y 100000.');
  end if;
  if p_contado <> round(p_contado, 2) then
    return privado.err('monto_decimales', 'El monto admite máximo 2 decimales.');
  end if;
  if v_nota is not null and length(v_nota) > 500 then
    return privado.err('descripcion_larga', 'La nota admite máximo 500 caracteres.');
  end if;

  -- Reenvío del mismo cierre: respuesta idempotente.
  select * into v_previo from public.cierres_caja where id_cliente = p_id_cliente;
  if found then
    return jsonb_build_object('ok', true, 'duplicado', true, 'fecha', v_previo.fecha,
                              'esperado', v_previo.esperado, 'diferencia', v_previo.diferencia,
                              'anulado', v_previo.anulado);
  end if;
  -- Un cierre ACTIVO por día: los anulados no cuentan.
  if exists (select 1 from public.cierres_caja where fecha = p_fecha and not anulado) then
    return privado.err('cierre_existente', 'Ese día ya tiene cierre de caja.');
  end if;

  -- Misma fórmula que v_caja, acotada a la fecha del cierre.
  select coalesce(sum(case c.tipo when 'ingreso' then m.monto else -m.monto end), 0)
    into v_esperado
  from public.movimientos m
  join public.categorias c on c.id = m.categoria_id
  where not m.anulado and m.fecha <= p_fecha;

  v_dif := p_contado - v_esperado;
  if v_dif <> 0 and v_nota is null then
    return privado.err('nota_requerida', 'Hay diferencia: escribe una nota que la explique.',
                       jsonb_build_object('esperado', v_esperado, 'diferencia', v_dif));
  end if;

  begin
    insert into public.cierres_caja (fecha, contado, esperado, nota, registrado_por, id_cliente)
    values (p_fecha, p_contado, v_esperado, v_nota, v_nombre, p_id_cliente);
  exception
    when unique_violation then
      return privado.err('cierre_existente', 'Ese día ya tiene cierre de caja.');
    when others then
      return privado.err('error_guardado', 'No se pudo guardar. Intenta de nuevo.',
                         jsonb_build_object('sqlstate', sqlstate));
  end;

  return jsonb_build_object('ok', true, 'duplicado', false, 'fecha', p_fecha,
                            'esperado', v_esperado, 'diferencia', v_dif);
end
$fn$;

-- anular_cierre: calcada de anular_movimiento (clave de admin con el limitador, motivo obligatorio).
-- Nunca se borra: el cierre queda visible como anulado y ese día puede cerrarse de nuevo.
create or replace function public.anular_cierre(
  p_clave_admin  text,
  p_cierre_id    bigint,
  p_motivo       text,
  p_anulado_por  text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_estado  text;
  v_motivo  text := nullif(btrim(p_motivo), '');
  v_quien   text := nullif(btrim(p_anulado_por), '');
  v_anulado boolean;
  v_fecha   date;
begin
  v_estado := privado.verificar_clave('admin', p_clave_admin);
  if v_estado <> 'ok' then
    return privado.err_clave(v_estado);
  end if;

  if v_motivo is null or length(v_motivo) < 3 or length(v_motivo) > 300 then
    return privado.err('motivo_invalido', 'El motivo es obligatorio (3 a 300 caracteres).');
  end if;
  if v_quien is null or length(v_quien) > 60 then
    return privado.err('nombre_invalido', 'Indica quién anula (máx. 60 caracteres).');
  end if;

  select anulado, fecha into v_anulado, v_fecha from public.cierres_caja where id = p_cierre_id for update;
  if not found then
    return privado.err('cierre_no_existe', 'El cierre no existe.');
  end if;
  if v_anulado then
    return privado.err('ya_anulado', 'El cierre ya estaba anulado.');
  end if;

  update public.cierres_caja
     set anulado = true,
         motivo_anulacion = v_motivo,
         anulado_por = v_quien,
         anulado_en = now()
   where id = p_cierre_id;

  return jsonb_build_object('ok', true, 'id', p_cierre_id, 'fecha', v_fecha);
end
$fn$;

-- panel_publico: los cierres salen con su bandera "anulado" (se ven en el historial, no cuentan).
create or replace function public.panel_publico()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $fn$
  select jsonb_build_object(
    'ok', true,
    'hoy', (now() at time zone 'America/Guayaquil')::date,
    'caja', (
      select jsonb_build_object(
        'efectivo_en_caja', c.efectivo_en_caja,
        'fondo_caja', c.fondo_caja,
        'para_transferir', c.para_transferir
      )
      from public.v_caja c
    ),
    'categorias', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'tipo', c.tipo) order by c.id), '[]'::jsonb)
      from public.categorias c
    ),
    'movimientos', (
      select coalesce(jsonb_agg(to_jsonb(v) order by v.fecha, v.id), '[]'::jsonb)
      from public.v_movimientos v
    ),
    'cierres', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', k.id, 'fecha', k.fecha, 'contado', k.contado, 'esperado', k.esperado,
               'diferencia', k.diferencia, 'nota', k.nota, 'registrado_por', k.registrado_por,
               'anulado', k.anulado, 'motivo_anulacion', k.motivo_anulacion,
               'anulado_por', k.anulado_por, 'anulado_en', k.anulado_en
             ) order by k.fecha desc, k.id desc), '[]'::jsonb)
      from public.cierres_caja k
    )
  );
$fn$;


-- -----------------------------------------------------------------------------
-- Permisos (mismos que las demás RPC): solo anon / authenticated ejecutan las RPC públicas
-- -----------------------------------------------------------------------------
revoke all on function
  public.resumen_caja(text),
  public.registrar_movimientos(text, text, jsonb, uuid),
  public.registrar_cierre_caja(text, text, date, numeric, text, uuid),
  public.anular_cierre(text, bigint, text, text),
  public.panel_publico()
  from public, anon, authenticated;

grant execute on function
  public.resumen_caja(text),
  public.registrar_movimientos(text, text, jsonb, uuid),
  public.registrar_cierre_caja(text, text, date, numeric, text, uuid),
  public.anular_cierre(text, bigint, text, text),
  public.panel_publico()
  to anon, authenticated;

-- Nada del schema privado es ejecutable desde la API (incluidas las funciones de esta migración).
revoke execute on all functions in schema privado from public, anon, authenticated;
