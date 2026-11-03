-- =============================================================================
-- Bar Project - migración 20261102000000_vigilancia_claves
-- Revisión de seguridad (02-nov-2026): endurece la verificación de claves.
--
-- * Bloqueo escalonado: 5 fallos => 15 min; cada bloqueo seguido sin un acierto de por medio
--   duplica la espera (15, 30, 60 min...) hasta un máximo de 2 h. Un acierto lo reinicia.
--   Con la clave del bar de 4 números, la fuerza bruta baja de ~480 a ~60 intentos por día.
-- * Registro de intentos (privado.registro_intentos): fecha, ámbito, resultado, IP y navegador
--   de cada acierto y cada fallo, para vigilar actividad sospechosa. El público no lo ve.
--   Los intentos rechazados durante un bloqueo NO se guardan uno por uno (alguien podría llenar
--   la tabla a propósito): solo se cuentan en intentos_clave.rechazados_en_bloqueo.
-- * Mismo contrato que antes: verificar_clave devuelve 'ok' | 'clave_invalida' | 'bloqueado' |
--   'clave_no_configurada'; ninguna RPC pública cambia.
--
-- Vigilar (SQL Editor):
--   select * from privado.registro_intentos order by momento desc limit 50;
--   select * from privado.intentos_clave;
-- =============================================================================

-- 1. Contadores de bloqueo
alter table privado.intentos_clave
  add column if not exists bloqueos smallint not null default 0,
  add column if not exists rechazados_en_bloqueo integer not null default 0;


-- 2. Registro de intentos
create table if not exists privado.registro_intentos (
  id        bigint generated always as identity primary key,
  momento   timestamptz not null default now(),
  ambito    text not null check (ambito in ('bar', 'admin')),
  resultado text not null check (resultado in ('ok', 'clave_invalida')),
  ip        text,
  navegador text
);
alter table privado.registro_intentos enable row level security;
revoke all on table privado.registro_intentos from public, anon, authenticated;
create index if not exists registro_intentos_momento_idx on privado.registro_intentos (momento desc);

-- Guarda un intento con la IP y el navegador que PostgREST deja en request.headers
-- (fuera de la API, p. ej. en el SQL Editor, quedan vacíos).
create or replace function privado.registrar_intento(p_ambito text, p_resultado text)
returns void
language plpgsql
set search_path = ''
as $fn$
declare
  v_cab jsonb;
begin
  begin
    v_cab := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_cab := null;
  end;

  insert into privado.registro_intentos (ambito, resultado, ip, navegador)
  values (
    p_ambito,
    p_resultado,
    left(nullif(btrim(split_part(coalesce(v_cab ->> 'cf-connecting-ip', v_cab ->> 'x-forwarded-for', ''), ',', 1)), ''), 64),
    left(v_cab ->> 'user-agent', 200)
  );
end
$fn$;


-- 3. Verificación de clave con bloqueo escalonado y registro
create or replace function privado.verificar_clave(p_ambito text, p_clave text)
returns text
language plpgsql
set search_path = ''
as $fn$
declare
  c_max_fallos   constant int      := 5;
  c_bloqueo      constant interval := interval '15 minutes';
  c_bloqueo_max  constant interval := interval '2 hours';
  v_hash  text;
  v_fila  privado.intentos_clave%rowtype;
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
    update privado.intentos_clave
       set fallos = 0, bloqueos = 0, bloqueado_hasta = null
     where ambito = p_ambito;
    perform privado.registrar_intento(p_ambito, 'ok');
    return 'ok';
  end if;

  if v_fila.fallos + 1 >= c_max_fallos then
    update privado.intentos_clave
       set fallos = 0,
           bloqueos = least(bloqueos + 1, 10),
           bloqueado_hasta = now() + least(c_bloqueo * power(2, least(v_fila.bloqueos, 10)), c_bloqueo_max)
     where ambito = p_ambito;
  else
    update privado.intentos_clave
       set fallos = fallos + 1, bloqueado_hasta = null
     where ambito = p_ambito;
  end if;
  perform privado.registrar_intento(p_ambito, 'clave_invalida');
  return 'clave_invalida';
end
$fn$;

-- El mensaje ya no promete "unos minutos": el bloqueo puede durar hasta 2 h.
create or replace function privado.err_clave(p_estado text)
returns jsonb
language sql
stable
set search_path = ''
as $fn$
  select case p_estado
    when 'bloqueado'            then privado.err('bloqueado', 'Demasiados intentos fallidos. La clave queda bloqueada un tiempo; intenta más tarde.')
    when 'clave_no_configurada' then privado.err('clave_no_configurada', 'La clave aún no está configurada.')
    else                             privado.err('clave_invalida', 'Clave incorrecta.')
  end;
$fn$;


-- 4. Permisos: nada del schema privado es ejecutable desde la API
revoke execute on all functions in schema privado from public, anon, authenticated;
