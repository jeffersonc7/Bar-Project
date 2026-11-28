# Propuesta de diseño "Pizarra y cuaderno"

Rama: `claude/propuesta-pizarra-89csbh` (sale de `solvik-v2` con la base del rediseño Solvik: tema claro/oscuro, dock, píldora de secciones, arreglos de comportamiento y pruebas). Es una de varias propuestas en ramas aparte para que el usuario elija una; no toca `main`.

## Concepto

La identidad no viene de una plantilla de dashboard sino del propio bar: **anunciaba en una pizarra y llevaba las cuentas en un cuaderno**.

| | Modo oscuro: pizarra | Modo claro: cuaderno |
|---|---|---|
| Fondo | Verde-negro `#1c2621` con polvo de tiza en mosaico (`public/pizarra.webp`, 7 kB, pre-renderizado) y una viñeta suave en los bordes | Papel cálido `#f7f3e8` con cuadrícula tenue (cuaderno de cuentas) y el margen rojo doble |
| Tarjetas (`.recuadro`) | Cuadro trazado con tiza, esquinas un poco irregulares, como dibujado a mano | Hoja de papel encima, con sombra leve |
| Títulos | Tiza, letra rotulada a mano (Caveat) con subrayado de tiza amarilla | Tinta, misma letra, subrayado de tinta roja |
| Lo que entra / sale | Tiza celeste / tiza rosa | Tinta azul / tinta roja |
| Acción principal | Tiza amarilla ("Registrar", recomendado transferir) | Resaltador amarillo |
| Estado activo | Píldora rellena de tiza | Píldora de tinta azul |

Se mantienen la estructura y **todas las funciones** de la base: dock con textos en el celular, píldora de secciones, periodo, filtros, registrar, historial, anular y tema.

## Decisiones (y por qué)

- **El tema sigue al teléfono** (claro u oscuro) hasta que la persona elige con el botón; la elección se guarda en el equipo. Sin parpadeo al abrir.
- **Cifras en Source Sans 3, no en Atkinson Hyperlegible.** Se probó Atkinson (diseñada para leerse fácil), pero su cero lleva **barra** y no hay rasgo tipográfico que la quite (probados `zero`, `ss01`–`ss06`, `cv01`–`cv03`, `salt`). "$0.00" con ceros barrados parecía tachado, y en esta app tachado significa **anulado**. Source Sans 3 tiene cero normal y cifras tabulares por defecto (medido: "1111", "8888" y "0000" miden lo mismo), así las columnas de dinero alinean.
- **Cuadrícula en vez de renglones** en el cuaderno: con renglones, una línea caía a la altura de "$125.00" y lo hacía ver tachado.
- **Letra a mano solo en títulos.** Montos, etiquetas, formularios y botones van en letra de imprenta clara: las cifras tienen que leerse perfecto al sol.
- **Celular primero** (revisado a 360 × 780 y 390 × 844):
  - El periodo es un control segmentado a todo el ancho; las opciones se reparten el espacio y, en pantallas de 320 px, se desliza en vez de salirse. Con la fuente más ancha "Todo" se salía 1 px a 360 px; quedó en 0.
  - La píldora de secciones desvanece el borde donde hay más opciones y deja asomar "Historial", para que se note que se puede deslizar (a 360 px quedaba fuera sin ninguna pista).
  - Cuando la píldora queda fija arriba, una franja del color del fondo impide que el contenido asome por encima.
  - Los indicadores de Ventas ponen el ícono arriba en el celular: al lado, "Promedio por día" se partía y desalineaba las cifras.
  - El subrayado a mano se repite por línea en títulos de dos líneas.
- **Rendimiento:** nada de `blur` ni filtros en vivo; la textura es una imagen de 7 kB que se repite; transiciones de 160–240 ms con una sola curva, apagadas con "reducir movimiento". El cirílico de Caveat (≈ 120 kB) se excluye del precache de la PWA (`globIgnores`).
- **Lo que no se toca porque es dato, no gusto:** saldo escalonado (`stepAfter`) y la línea del fondo sin la cifra.

## Contraste medido (fórmula WCAG)

Texto ≥ 4.5:1 y colores de gráficos ≥ 3:1, en ambos modos.

| Pizarra (tarjeta ≈ `#252f2a`) | | Cuaderno (papel `#fffdf6` / hoja `#f7f3e8`) | |
|---|---|---|---|
| Texto | 12.01 | Texto | 15.80 / 14.51 |
| Texto secundario | 8.24 | Texto secundario | 9.22 / 8.47 |
| Texto tenue | 5.64 | Texto tenue | 5.77 / 5.30 (4.59 justo sobre una línea de la cuadrícula) |
| Tiza celeste / rosa / amarilla | 8.44 / 7.01 / 10.60 | Tinta azul / roja | 7.52 / 5.85 |
| Píldora activa | 13.53 | Píldora activa (blanco sobre tinta azul) | 7.66 |
| Ejes de gráficos | 6.13 | Ejes de gráficos | 5.77 |
| Paleta de gráficos (8 tizas) | 6.48 – 9.42 | Paleta de gráficos (8 tintas) | 4.18 – 6.71 |

El orden de tonos de la paleta (azul, naranja, verde azulado, ámbar, rosa, verde, violeta, rojo) es el de siempre (mecanismo para daltonismo); solo cambió la luminosidad.

## Pruebas

- `npm run typecheck`: sin errores.
- Vitest: 36/36.
- Playwright (celular Pixel 7 y escritorio): 38/38, incluidas las de ancho a 360 y 390 px sin desborde con la hoja de filtros abierta, el tema y los atajos del historial.
- Revisión visual a 360, 390 y 1440 px en ambos modos: resumen, cada sección, hoja de filtros, ingreso y cajón de registro.

## Qué falta decidir o mejorar

- La pizarra es más oscura que el vidrio de Solvik: conviene probarla al sol en un celular real.
- La cuadrícula del cuaderno puede sentirse "escolar" para algunas personas; si no gusta, se puede dejar el papel liso con solo el margen rojo.
- Caveat se descarga aparte (≈ 105 kB latín); si se quiere aligerar, se puede limitar a los títulos de sección.
