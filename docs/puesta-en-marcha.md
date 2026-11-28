# Puesta en marcha — Caja del Bar

## Cómo funciona

- Al abrir la app se ve directo el **panel de caja** (saldo, gastos, ventas, banco, cierres, historial) y se pueden usar los **filtros** sin entrar. Decisión del 27-oct-2026: quien tenga el link ve las finanzas del bar.
- **Registrar** (venta, gastos, otro ingreso, transferencia al banco, cierre) pide **nombre + clave del bar** (la misma para todos). "Recordarme" deja la sesión en ese equipo.
- **Anular** solo aparece con sesión iniciada y además pide la **clave de administración**.
- Pensado primero para el celular: filtros en una hoja inferior y periodo a un toque; en pantallas grandes los filtros van en la barra lateral.

## 1. Data API de Supabase — hecho ✓

Activada el 27-oct-2026 con `public` como schema expuesto. `npm run probar:api` lo comprueba.

## 2. Registro público de cuentas — hecho ✓

Desactivado (Authentication > Sign In / Providers > "Allow new users to sign up"). La app no usa cuentas de correo.

## 3. Fijar las claves (pendiente)

Las claves se guardan solo como hash bcrypt. El script pide la clave sin mostrarla y te da el SQL listo:

```bash
npm run clave            # clave del bar: 4 números
npm run clave -- admin   # clave de administración: mínimo 6 caracteres
```

Pega cada `update ...` que imprime en **Supabase > SQL Editor** y ejecútalo. Hasta hacerlo, al tocar Registrar sale "La clave todavía no está configurada" (el panel se ve igual).

Seguridad: 5 intentos fallidos seguidos bloquean esa clave 15 minutos para todos; cada bloqueo seguido duplica la espera hasta 2 h (ver el panel no se bloquea). Con la migración `20261128000000_endurecer_claves_y_cierres` un acierto ya no reinicia los fallos (ver sección 6).

## 4. Abrir la app

Los comandos `npm run ...` usan Node 22 solos (script `scripts/con-node22.sh`): no importa qué Node tenga activa la terminal. Si falta, instálalo con `nvm install 22`.

```bash
npm install
npm run dev        # http://localhost:5173
```

Al abrir, si los últimos 3 meses no tienen movimientos (tu cuaderno termina en mayo), el panel arranca en "Todo" en vez de mostrar $0.00.

No hace falta `.env`: la URL del proyecto y la clave **publicable** (pública por diseño) están en `src/bar/lib/supabase.ts`. Para apuntar a otro proyecto, copia `.env.example` a `.env` y pon `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Nunca pongas la `service_role` / secret key en el frontend.

`npm run dev:red` la abre en la red local para probar desde un celular, pero sin HTTPS el celular no instala la app ni la deja funcionar sin internet.

## 5. Publicarla (para usarla en los celulares)

La PWA necesita HTTPS. `npm run build` deja todo en `dist/`; cualquier hosting estático sirve (Vercel, Netlify, Cloudflare Pages).

Cabeceras de seguridad (HSTS, CSP, anti-iframe, etc.): ya vienen en `public/_headers` (Netlify y Cloudflare Pages) y en `vercel.json` (Vercel). Si cambias el proyecto de Supabase, actualiza `connect-src` en los dos (la CSP es idéntica en ambos archivos; no incluye `wss://` porque Realtime no se usa; `tests/seguridad.test.ts` y `tests/e2e/csp.spec.ts` la vigilan). Nunca publiques con `npm run dev`: sirve el código fuente y no es para internet.

Vigilar intentos de clave (SQL Editor): `select * from privado.registro_intentos order by momento desc limit 50;` muestra aciertos y fallos con IP y navegador; `select * from privado.intentos_clave;` muestra si hay un bloqueo activo y cuántos intentos se rechazaron durante bloqueos. Muchos fallos seguidos desde una IP que no es del bar = alguien probando claves: cambia la clave con `npm run clave`.

En cada celular: abrir la dirección, entrar una vez **con internet** y usar "Agregar a pantalla de inicio". Desde ahí se puede registrar aunque no haya internet; lo registrado se envía solo al volver la conexión, y el panel muestra la última copia guardada.

## 6. Migración pendiente: endurecer claves y cierres (NO aplicada)

Archivo: `data/migrations/20261128000000_endurecer_claves_y_cierres.sql` (limitador que un acierto no reinicia, fecha mínima 2026, registro de intentos acotado, cierres anulables con `anular_cierre`, triggers que impiden borrar cierres y ajustes, fin de los restos del login por correo). El proyecto está hibernado y nada de esto se ha aplicado; hacerlo es un cambio de esquema que pide tu confirmación.

Para aplicarla:

1. Despierta el proyecto en el panel de Supabase (Restore project) y espera a que esté activo.
2. Comprueba (solo lectura) que no hay fechas anteriores a 2026; ambas deben dar 0:
   `select count(*) from public.movimientos where fecha < date '2026-01-01';` y lo mismo con `public.cierres_caja`.
3. Pide a Claude (sesión principal) que la aplique con `apply_migration` y confirma cuando lo solicite. Después: `tests/sql/rpc_pruebas.sql` (debe terminar en `RESULTADO: 65 pruebas OK`), `npm run probar:api`, `get_advisors` (seguridad) y regenerar `src/bar/lib/database.types.ts` (ya trae una versión escrita a mano).
4. Si ambas comprobaciones del paso 2 dieron 0, valida los CHECK: `alter table public.movimientos validate constraint movimientos_fecha_min_check;` y `alter table public.cierres_caja validate constraint cierres_caja_fecha_min_check;`.
5. **Paso manual (Claude no puede hacerlo: el hook del proyecto lo bloquea):** quitar `movimientos` y `cierres_caja` de la publicación Realtime. En el panel de Supabase: Database > Publications > `supabase_realtime`, apagar esas dos tablas. La app ya no usa Realtime.
6. Fijar las claves si aún no están (`npm run clave`, ver sección 3): el limitador solo protege de verdad con claves ya configuradas. La clave del bar sigue siendo de 4 números, por eso el limitador es imprescindible.
7. Frontend: el panel recibe `cierres[].anulado` (y motivo, quién y cuándo); los cierres anulados deben verse en el historial pero no contar. El formulario puede recibir los códigos nuevos `fecha_antigua`, `lote_invalido` y `cierre_no_existe`.

## Pruebas (bots)

| Comando | Qué prueba |
|---|---|
| `npm run typecheck` | Tipos de TypeScript |
| `npm test` | Vitest: validaciones, cálculos, filtros, render de pantallas |
| `npm run test:e2e` | Playwright en celular y escritorio: panel y filtros sin login, registrar con clave (venta, gastos, banco, cierre), sin internet, anular con sesión, cerrar sesión, Data API caída. Supabase simulado (no toca la base). Primera vez: `npm run e2e:preparar` |
| `npm run probar:api` | La API publicada como la ve el celular: panel público responde, tablas cerradas al público, registro de cuentas cerrado |
| `tests/sql/rpc_pruebas.sql` | 65 pruebas de las RPC (incluida `panel_publico`, el bloqueo escalonado de ambas claves, el registro de intentos, la fecha mínima, `lote_invalido` y `anular_cierre`) y la seguridad. Escritas para la base con la migración `20261128000000` aplicada; con la base actual (sin ella) fallan a propósito. Se ejecutan dentro de una transacción que se revierte sola |

En Claude Code: `/verificar` lanza los bots `tester-frontend` y `tester-backend` en paralelo.

## Qué hay en Supabase

- Migraciones: `esquema_inicial_bar`, `cambios_formulario`, `dashboard_lectura` (políticas para login por correo; la app ya no las usa), `panel_caja` (reemplazada), `panel_publico` (datos del panel sin clave) y `vigilancia_claves` (bloqueo escalonado y registro de intentos; aplicada, figura en `list_migrations` del 9-nov). Copias en `data/migrations/`. Escrita y NO aplicada: `20261128000000_endurecer_claves_y_cierres` (sección 6).
- Histórico del cuaderno: 61 movimientos (`fuente = 'cuaderno'`, 1-feb a 29-may-2026), caja final $0.00. Las filas dudosas tienen `revisar` y su nota (filtro "Solo por revisar").
- El registro 12 del cuaderno ("Rectificar venta de 21-02", −$12.50) era un ajuste; se cargó como *Otro gasto* para que el saldo cuadre.
