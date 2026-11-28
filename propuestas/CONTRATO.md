# Cómo se hace una propuesta (maqueta)

Cada propuesta es **una maqueta propia** que recrea la COMPOSICIÓN de una imagen de referencia (no solo
sus colores) con los datos del bar. No toca la app real (`src/`). Se ve en el celular y en escritorio,
en modo claro y oscuro, con animaciones.

## Archivos
- `p-<id>.js` y `p-<id>.css` (solo esos dos; no edites `shell.js`, `datos.js`, `piezas.js`, `base.css`).
- El módulo exporta por defecto: `{ id, nombre, inspiracion, render(raiz, d, api) }`.
  - `render` escribe el HTML dentro de `raiz` (un `<main class="prop prop-<id>" data-modo="oscuro|claro">`).
  - `api.registrar()` abre la ventana común de "Registrar" (clave 1234). Pon al menos un botón
    "Registrar" visible en el diseño que la llame.
  - `api.modo` es 'oscuro' o 'claro' (por si dibujas algo distinto según el modo).
- Todo el CSS va bajo `.prop-<id>` (nada global). Modo claro: `.prop-<id>[data-modo="claro"]`.

## Tokens obligatorios (en `.prop-<id>` y en su versión clara)
`--p-fondo` (fondo de la página: color, degradado o imagen), `--p-fondo-solido`, `--p-tarjeta-solida`
(fondo opaco de la ventana Registrar), `--p-tinta`, `--p-tinta-2`, `--p-linea`, `--p-acento`,
`--p-sobre-acento`, `--p-radio`, `--p-fuente`.

## Lo que ya tienes
- `d` = datos de ejemplo (mira `datos.js`, función `calcular`): `d.caja.efectivo`, `d.caja.paraTransferir`,
  `d.totales` (entro, gasto, resultado, alBanco, ventas), `d.deltas` (fracción vs. periodo anterior o null),
  `d.porCategoria` [{corto, total, parte}], `d.ventasSemana` [{semana, total}], `d.flujoSemanal` [{corto, ingresos, gastos, resultado}] (13 semanas), `d.flujoMensual`
  [{corto, ingresos, gastos, resultado}], `d.saldoDiario` [{fecha, saldo}], `d.vendedores` [{nombre,
  iniciales, total, ventas}], `d.ventasResumen` {total, dias, promedio, mejorDia}, `d.hoyResumen`,
  `d.ultimos` [{fecha, corto, tipo, monto, detalle, persona, iniciales, revisar, anulado}], `d.porRevisar`,
  `d.cierres` {total, cuadraron, lista}, `d.transferencias`, `d.rango.texto`, `d.hoy`.
- Formatos en `datos.js`: `dinero`, `dineroConSigno`, `dineroCorto`, `porcentaje`, `fechaCorta`, `fechaLarga`.
- Piezas en `piezas.js` (devuelven texto SVG/HTML): `sparkline`, `columnas`, `linea`, `dona`, `anillo`,
  `semicirculo`, `cifra(valor, formato)` (cuenta al aparecer), `icono(nombre)` (ver la lista TRAZOS).
- Animaciones de `base.css`: `p-entra` (entrada; usa `style="--i:n"` para escalonar), `p-viva`
  (se eleva al pasar), `p-flota`, `p-pulso`; los gráficos ya traen `p-crece`, `p-barrido`, `p-traza`.
  Todas se apagan con "reducir movimiento". Puedes añadir las tuyas dentro de `@media (prefers-reduced-motion: no-preference)`.
- Fuentes disponibles (ya incluidas): "Urbanist", "Outfit", "Plus Jakarta Sans", "Manrope" (+ system-ui).
- Fotos: `var(--foto-bar)` (interior de un café/bar, nítida) y `var(--foto-bar-difusa)` (la misma, muy difuminada).
  Para fondos tipo foto difuminada usa la difusa o un `filter: blur()` sobre una capa fija (con cuidado en el celular).

## Reglas
- Celular primero (390 px y 360 px): nada se sale a los lados, botones de al menos 44 px, textos legibles.
  En el celular adapta la composición de la referencia sin perder su carácter (no la apiles sin más).
- El selector de propuestas ocupa los primeros `var(--alto-selector)` px de arriba: no pongas nada fijo
  en `top: 0`; si usas algo fijo arriba, ponlo en `top: var(--alto-selector)`.
- Textos en español sencillo (gente del bar, no contadores). Nada de "Dashboard", "KPI", "Leads".
- Contraste legible (texto ≥ 4.5:1 sobre su fondo) en ambos modos.
- Sin dependencias nuevas, sin internet (no Google Fonts, no imágenes externas).

## Probar
    node propuestas/construir.mjs <id>        # → propuestas/salida/<id>.html
    node propuestas/capturar.mjs <id>         # → propuestas/salida/capturas/<id>-390-oscuro.png, ...-claro, 1440, completa
Mira tú las capturas (léelas como imagen) y compáralas con la referencia; corrige hasta que alguien que vio
la referencia la reconozca a primera vista, también en el celular.
