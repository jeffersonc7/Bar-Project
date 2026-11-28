# Propuesta de diseño: "Ticket de caja"

Rama: `claude/propuesta-ticket-89csbh` (sale de `solvik-v2` con la base del rediseño: tema claro/oscuro, dock, tira de secciones, filtros en hoja, arreglos de comportamiento y 38 pruebas E2E). Es una de varias propuestas para que el usuario elija; no toca `main`.

## Concepto

La identidad de una **caja registradora de barrio**, no la de un SaaS. Pensada primero para el celular.

- **Modo claro, ticket térmico:** papel blanco cálido (`#fffdf8`) sobre el mostrador (`#e6e0d3`). Cada tarjeta es un ticket con el borde dentado arriba y abajo, renglones de "concepto ....... $monto", líneas de corte de guiones y el total grande. Lo que conviene hacer ("Recomendado transferir al banco") va **marcado con resaltador amarillo**, como se marca un ticket a mano.
- **Modo oscuro, la barra de noche:** casi negro cálido (`#13110e`, no azul), un halo quieto de luz de tungsteno ámbar arriba y los tickets invertidos (papel oscuro, tinta clara). Las teclas principales son ámbar. Nada de neón.
- **Sigue al teléfono:** si el celular está en claro abre en claro, si está en oscuro abre en oscuro; con el botón del dock la persona elige y se recuerda en ese equipo. No parpadea al abrir.

## Qué cambia frente al rediseño de vidrio

| Pieza | Ticket de caja |
|---|---|
| Tarjetas | `.ticket`: borde dentado arriba y abajo hecho con una máscara CSS (dos degradados cónicos). Sin imágenes, sin sombras, sin `blur`. |
| Fondo | Color liso del mostrador. Se quitó la foto difuminada y `public/fondo.webp`. En oscuro, un degradado radial estático (no se anima, no se desenfoca). |
| Resumen | Un solo ticket: Entró / Se gastó / Resultado / Al banco con puntos guía y la variación debajo; corte; **EFECTIVO EN CAJA** grande; resaltador con lo recomendado. |
| Ventas | Un ticket con renglones (Total vendido, Días con venta, Promedio por día, Mejor día) junto al gráfico semanal. |
| Estados | Sellos de goma con borde doble y un poco torcidos: `CUADRÓ`, `FALTÓ $2.50`, `POR REVISAR`, `ANULADO`. |
| Botones | Teclas de caja: esquinas de 8 px y un borde inferior que se hunde al tocar. La tecla elegida queda "hundida". |
| Tira de secciones | Teclas en mayúsculas de caja; **desvanecido** a la derecha o a la izquierda cuando hay más teclas fuera de la pantalla (a 360 px "Banco" e "Historial" quedan a la derecha). |
| Periodo | En el celular ocupa **todo el ancho** y reparte las 4 opciones (en Pizarra, con anchos propios, se salía 1 px a 360 px). |
| Gráficos | El saldo se "imprime" con tinta y una trama de rayas debajo; sigue **escalonado** (`stepAfter`). Barras con esquinas casi rectas; columnas semanales con riel. Reparto por categoría con renglones de puntos guía. Ejes en la letra del ticket. |
| Historial | Ticket con la fecha en el margen ("24 NOV"), renglones punteados, montos en azul (entra) o rojo (sale), tachado solo si está anulado. |

Se conserva todo lo que funciona: Registrar, Filtros, tema, por enviar, cerrar sesión, historial con atajos, "Ver cuáles", diálogo de anular, modo sin internet.

## Tipografía: por qué Overpass (y no otras)

Las cifras de dinero se tienen que leer perfecto al sol y **un cero con barra o con punto parece un número tachado**, que aquí significa "anulado". Se renderizaron 25 fuentes y se miró el cero de cada una:

- Cero con barra (descartadas): Atkinson Hyperlegible Next y Mono, DM Mono, Geist Mono, Martian Mono, Red Hat Mono, Roboto Mono, Sometype Mono, Noto Sans Mono, Inconsolata, Kode Mono, Reddit Mono.
- Cero con punto (descartadas): JetBrains Mono (ninguna variante OpenType lo quita), IBM Plex Mono, Spline Sans Mono, Fira Mono, Cousine, Space Mono.
- Cero limpio: **Overpass Mono**, Chivo Mono, B612 Mono, Courier Prime, Overpass, Public Sans, Figtree.

Elegidas: **Overpass Mono** (cifras y etiquetas cortas) y **Overpass** (textos). Vienen de Highway Gothic, la letra de las señales de carretera: hecha para leerse de lejos y con mala luz. Autoalojadas y **solo el subconjunto latino** (el español cabe entero): 22 kB + 39 kB, sin cirílico, griego ni vietnamita en el precache.

## Contraste (medido con la fórmula WCAG, no a ojo)

| | Claro (papel `#fffdf8` / mostrador `#e6e0d3`) | Oscuro (papel `#1e1a16` / fondo `#13110e`) |
|---|---|---|
| Texto principal | 17.1 / 13.2 | 14.6 / 15.9 |
| Texto secundario | 9.6 / 7.4 | 10.0 / 10.9 |
| Texto tenue | 6.3 / 4.8 | 6.3 / 6.8 |
| Entra (azul) / Sale (rojo) | 6.4 / 6.4 sobre papel | 9.9 / 8.4 sobre papel |
| Texto sobre resaltador / tecla ámbar | 12.5 | 9.9 |
| Colores de gráficos | todos ≥ 3.5:1 | todos ≥ 4.3:1 |

Mínimos: texto ≥ 4.5:1, gráficos ≥ 3:1. El orden de tonos de la paleta (mecanismo para daltonismo) no se tocó; solo se oscureció el naranja del modo claro (3.1 → 3.9:1).

## Rendimiento en el celular

- Sin `backdrop-filter`, sin `blur` y sin foto de fondo: los dientes del ticket son una máscara que se dibuja una vez.
- Transiciones de 150 ms y 220 ms con una sola curva; todo se apaga con "reducir movimiento".
- Precache de la PWA: 1385 KiB (20 archivos).

## Pruebas

- `npm run typecheck`: sin errores.
- Vitest: 36/36.
- Playwright (celular Pixel 7 y escritorio): 38/38, incluidas las de ancho 360/390 sin desborde con la hoja de filtros abierta, menú que marca la sección, periodo marcado, línea del fondo sin la cifra, atajos del historial, "Ver cuáles" y tema que sigue al teléfono.
- Capturas revisadas a 360×780, 390×844 y 1440×900 en claro y oscuro, más una pasada con datos forzados para ver los sellos (anulado, por revisar, cierre que cuadró y cierre al que le faltó).

## Lo que todavía no convence

- Los títulos de los tickets en mayúsculas espaciadas dan carácter, pero son más lentos de leer que el texto normal; si al usuario simulado le cuesta, se pueden dejar en mayúscula inicial.
- El dock flotante tapa la parte de abajo del contenido mientras se desplaza (como en la propuesta de vidrio); hay espacio al final para que nada quede oculto, pero en tickets largos se nota.
- "Por quién vendió" queda solo en su fila en escritorio (hoy casi todo es "Sin dato" en el cuaderno viejo).
