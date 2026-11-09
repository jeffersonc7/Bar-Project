# Rediseño "Solvik" (rama experimental)

Rama: `claude/solvik-rediseno-89csbh`, sale de `solvik-v2`. Pensada para revisarse en un pull request y, si gusta, fusionarse. No toca `main`.

**Pedido del usuario (9-nov-2026):** ignorar en esta rama las instrucciones visuales anteriores (tema blanco, sin degradados, Newsreader + IBM Plex, dock sin texto descartado) y recrear el diseño de Solvik. Lo que **no** se ignora: las reglas del dominio (`reglas-bar`), la accesibilidad y la seguridad.

**Referencia:** la demo en vivo (`demo.codeandchill.store/solvik`) no se pudo abrir desde el entorno de trabajo (la red la bloquea). Se usaron las mediciones ya tomadas en `docs/propuesta-diseno-solvik.md` (sección 1). Si se habilita el dominio, conviene una pasada de ajuste fino contra la referencia.

## Qué se tomó de Solvik

| Solvik | En el bar |
|---|---|
| Tema oscuro `#111513` con modo claro | Oscuro y claro. Sigue la preferencia del teléfono hasta que la persona elige con el botón del dock; la elección se guarda en el equipo. Sin parpadeo al abrir (`public/tema-inicial.js`). |
| Fondo de foto difuminada | La foto del ingreso (`acceso.webp`) desenfocada **una sola vez** y guardada en `public/fondo.webp` (5 kB). No hay `blur` en vivo sobre el fondo: no gasta batería ni hace lento el celular. |
| Tarjetas de vidrio (`blur(22px) saturate(1.5)`, blanco 7 %), radio 22 px, sombra grande y suave | `.cristal` y `.cristal-fuerte`. Si el navegador no soporta `backdrop-filter`, o la persona pidió "reducir transparencia", pasan a sólidas. |
| Urbanist, cifras grandes con letter-spacing negativo | Urbanist (autoalojada, solo una familia). Base de 16 px (no 14) para que se lea al sol en el celular. |
| Píldora de secciones con la activa rellena | `NavSecciones`: Resumen · Gastos · Ventas · Banco · Historial; flota arriba al bajar; en el celular se desplaza y centra la activa sola. |
| Dock flotante de íconos (izquierda en escritorio, abajo en el celular) | `Dock`: Registrar, Filtros, tema, por enviar y cerrar sesión. En escritorio se abre al pasar o enfocar y muestra los nombres; en el celular cada ícono lleva su texto (la gente del bar no es técnica). |
| Encabezado: título grande en 2 líneas + indicadores en línea con ícono en círculo y píldora de variación | "Así va la caja" + Entró, Se gastó, Resultado y Al banco. La variación se omite si no hay periodo anterior. |
| Cabecera de tarjeta: título a la izquierda, botones redondos a la derecha | `Tarjeta` y `MarcoGrafico`: botón redondo para cambiar el gráfico por su tabla (`aria-pressed`). |
| Cifra + contexto sobre el gráfico | "$241.68 al cierre del domingo, 8 de noviembre". |
| Línea suave con área tenue y meta discontinua | Relleno con degradado y meta discontinua "Desde aquí conviene llevar al banco" (sin la cifra del fondo). **El saldo sigue escalonado**: una curva suave inventaría valores. |
| "Stage mix": barra segmentada + lista | "Por categoría": una barra con la parte de cada categoría y la lista con punto, monto y %. |
| Columnas con riel gris de fondo | "Por semana" (ventas). |
| Píldoras de filtro en tablas, estados como píldora con punto | Historial: Todos · Ingresos · Gastos · Banco · Por revisar · Ver anulados (cambian los mismos filtros del panel); "Anulado" y "Por revisar" como píldora. |
| Acentos pastel lima, salmón y celeste | Lima = acción y lo bueno; celeste = lo que entra; salmón = lo que sale. |
| Una sola curva de movimiento, 180 / 300 ms | `--curva`, `--rapido`, `--medio`; todo se apaga con "reducir movimiento". |

## Arreglos de comportamiento incluidos (traídos de `solvik-style`)

- El menú siempre marcaba "Resumen": el observador ahora vive en `Contenido`, que carga aparte.
- El periodo elegido no quedaba marcado en la hoja de filtros: cada grupo de radios tiene su propio `name` (`useId`).
- Un gasto de la primera categoría salía del mismo azul que los ingresos: las categorías empiezan en el 2.º color.
- La descripción ya no repite la categoría en el historial ("Entrega Sra. Narcisa" → "Sra. Narcisa").
- "Ver cuáles" en "Para tener en cuenta" lleva al historial con solo lo que está por revisar.

## Contraste (medido, no a ojo)

Fórmula WCAG contra la tarjeta de vidrio oscura (≈ `#262a27`) y la clara (≈ `#f9faf9`): textos ≥ 4.5:1, colores de gráficos ≥ 3:1. Se corrigieron el verde de la paleta oscura (2.9 → 5.2:1) y tres colores de la clara que ya fallaban en `solvik-v2` (2.1–2.7 → ≥ 3.4:1).

## Pruebas

`typecheck`, Vitest (36) y Playwright en celular y escritorio (38, incluidas 14 nuevas: ancho 360/390 sin desborde con la hoja abierta, menú que marca la sección, periodo marcado, línea del fondo sin cifra, atajos del historial, "Ver cuáles" y tema). Precache de la PWA: 1574 → 1372 KiB.

## Cambios que conviene decidir

- Los filtros dejaron de ser una barra lateral fija en escritorio: se abren desde el dock, igual que en el celular.
- `@fontsource-variable/ibm-plex-sans` y `newsreader` se reemplazaron por `@fontsource-variable/urbanist`.
