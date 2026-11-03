# Propuesta: qué tomar de Solvik para el dashboard del bar

Skill: `visual-design-reference`. Referencia revisada en vivo el 2-nov-2026 (https://demo.codeandchill.store/solvik/#/overview y #/finance), modo oscuro y claro, escritorio (1440 px) y celular (390 px).

**Estado (2-nov-2026): implementada en la rama `solvik-style`** (todo menos B, el control deslizante, descartado por verse genérico). Revisión general: auditor de seguridad sin riesgos, pruebas en verde (Vitest 37, E2E 35 + 1 omitida a propósito), diseñador y usuario simulado con sus hallazgos aplicados y **APROBADO** del escéptico. Pendiente del usuario: reescribir en lenguaje simple las notas "por revisar" del cuaderno (son datos de la base), qué mostrar en "Por quién vendió" mientras casi todo sea "No se anotó", y un esqueleto para la primera carga.

Principio: Solvik decide **cómo se ve y se siente**; el bar decide **qué muestra**. No se copian módulos de Solvik (pipeline, clientes, deals, avatares, notificaciones).

## 1. Lo observado en Solvik (medido en la página)

| Aspecto | Solvik |
|---|---|
| Tema | Oscuro por defecto (`#111513`), con modo claro. Fondo de foto difuminada y tarjetas de vidrio (`backdrop-filter: blur(22px) saturate(1.5)`, blanco al 7-8 %). |
| Tipografía | Urbanist (sans geométrica), base 14 px, pesos 500/600/700; cifras grandes con letter-spacing negativo (≈ −0.02em). |
| Navegación | Píldora de secciones arriba (control segmentado; la activa es una píldora rellena). Dock flotante de íconos a la izquierda en escritorio, que pasa abajo en el celular. |
| Encabezado | Título grande en 2 líneas + 3 indicadores en línea (ícono en círculo, cifra, etiqueta y píldora de variación "−2% vs last month"). |
| Tarjetas | Radio 22 px; borde de 1 px y sombra grande y suave; cabecera fija: título a la izquierda, botones redondos (⋯, ↗ ampliar) a la derecha; selector 6M/12M dentro de la tarjeta. |
| Cifras | Cifra grande + contexto en la misma línea ("won in 12 months · 0 of 12 at target"). |
| Gráficos | Una sola serie con línea suave, área tenue, línea de meta discontinua, leyenda corta encima, ejes mínimos. |
| Proporciones | "Stage mix": barra horizontal segmentada + lista con punto de color, cantidad, monto y %. "Aging": columnas con riel gris de fondo. |
| Tablas | Píldoras de filtro (All / Draft / Due...), buscador en píldora, estados como píldora con punto. |
| Color | Pocos acentos pastel: lima, salmón, celeste; el resto neutro. |
| Movimiento | Sin animaciones de entrada; transiciones cortas con una sola curva `cubic-bezier(0.2, 0.8, 0.2, 1)`: 180 ms (opacidad) y 300 ms (color). En el celular el contenido se reordena: indicadores en 2 columnas y nav con desplazamiento horizontal. |

## 2. Lo que NO se toma (choca con decisiones tuyas o no sirve al bar)

- **Fondo oscuro, foto difuminada y vidrio translúcido:** contradicen "tema blanco sobrio". Además, el vidrio pierde contraste al sol en un celular.
- **Degradado del área bajo la línea:** rechazaste los degradados. Se usa relleno plano muy tenue.
- **Fuente Urbanist:** se mantienen Newsreader (títulos) e IBM Plex Sans (interfaz y cifras), que ya le dan identidad propia.
- **Acentos lima y salmón en botones y fondos:** "color solo en los datos". Pueden inspirar la paleta de series si hace falta, nunca la interfaz.
- **Dock de íconos sin texto:** la gente del bar no es técnica; un ícono solo no dice qué hace.
- **`backdrop-blur` del encabezado** (`panel/Encabezado.tsx:46`): ya es una forma de vidrio; se cambia por fondo blanco sólido.
- **Curva suave en el saldo:** el saldo es escalonado (`stepAfter`, saldo al cierre del día); una curva inventaría valores.
- **Indicador deslizante y píldoras de variación de colores:** se ven a "SaaS cualquiera" (revisión de `disenador-ux`).
- **Módulos de negocio de Solvik:** deals, avatares, notificaciones, bandeja de entrada, buscador ⌘K y exportar CSV no existen en el bar.

## 3. Lo que sí se adapta (corregido tras la revisión)

Veredicto final de `esceptico`: **APROBADO** para la rama experimental, con las dos pruebas indicadas en la sección 4 y partiendo de un árbol limpio.

Revisado por `disenador-ux`, `usuario-simulado` y `esceptico` (2-nov-2026). Solo presentación: ningún punto cambia `filtros.ts`, `calculos.ts`, RPC ni datos.

| # | De Solvik | En el bar | Dónde |
|---|---|---|---|
| A | Anatomía de tarjeta | Cabecera común: título y subtítulo de una línea. "Ver los datos en tabla" sigue como `<details>` con texto visible (sin botón redondo de solo ícono). Radio unificado: `rounded-2xl` tarjetas, `rounded-xl` interior. Sin sombras en tarjetas (solo borde); sombra solo en el tooltip. | `ui.tsx`, `dashboard/graficos.tsx`, `Contenido.tsx` |
| C | Nav de secciones en píldora | Celular: Resumen · Gastos · Ventas · Banco · Historial, con desplazamiento horizontal, **fusionada con la fila de periodo** o que se oculta al bajar (el encabezado fijo ya ocupa ~104 px). Ajustar `scroll-mt` (`Contenido.tsx:46`). Requiere antes el arreglo 0.1. | `panel/Encabezado.tsx`, `panel/Panel.tsx` |
| D | Cifra + contexto; color mínimo | Indicadores Entró / Se gastó / Resultado / Al banco **en neutro** (blanco con borde; hoy son 4 fondos pastel, `Contenido.tsx:72-78`), con color solo en la cifra o la flecha. Comparación con el periodo anterior: se reestiliza la que ya existe (`Indicador`, `Contenido.tsx:96-109`) y **se omite cuando no hay periodo anterior** (hoy repite "Sin periodo anterior"). Sin datos nuevos (nada de "30 ventas"). | `dashboard/Contenido.tsx` |
| E | Línea de meta discontinua; cifra con contexto sobre el gráfico | "Saldo de la caja": la línea de referencia pasa a discontinua con una etiqueta **sin la cifra** ("Desde aquí conviene llevar al banco"), respetando la prueba que impide mostrar el fondo (`tests/pantallas.test.tsx:125`). Se mantiene `stepAfter`. Arriba del gráfico, el dato clave en una línea ("Saldo ahora $0.00"), con datos ya calculados. | `dashboard/graficos.tsx` |
| F | "Stage mix" | "Por categoría": **una** barra segmentada (proporción del total) **reemplaza** a las barras por fila (que hoy se escalan contra el máximo); debajo, la lista con punto, monto y %. Ancho mínimo para partes pequeñas. | `dashboard/graficos.tsx` |
| G | Píldoras de filtro en tabla | Historial: atajos "Ingresos · Gastos · Banco · Por revisar · Ver anulados" que **cambian el mismo estado de filtros** del panel (`tipos`, `soloRevisar`, `verAnulados`); no hay estado propio ni "solo anulados". "Por revisar" y "Anulado" como píldora corta, con la nota debajo. | `dashboard/Historial.tsx` |
| H | Movimiento coherente | Nombrar la curva que ya se usa (`estilos.css:121-139`) como token: `--curva`, `--rapido: 180ms`, `--medio: 300ms`. Hover sutil y foco visible; todo bajo `prefers-reduced-motion`. Sin animaciones de entrada. | `estilos.css` |
| I | Tipografía de cifras | `cifras` (números tabulares) en la cifra de caja y en `Indicador`; letter-spacing negativo solo en cifras grandes (ya tienen `tracking-tight`). | `Contenido.tsx` |
| B | Control segmentado | **Opcional, al final.** Periodo como una sola fila de 4 opciones (3 / 6 / 12 meses / Todo) sin indicador deslizante; "Fechas" solo en la hoja. | `panel/PanelFiltros.tsx` |
| J | (de `disenador-ux`) Identidad propia | Extender la "hoja de cuaderno" con margen (`.hoja`, `estilos.css:87`), que hoy solo usa el Historial: es lo que hace reconocible la app como la del bar. | `estilos.css`, `Contenido.tsx` |

## 4. Cómo lo aplicaría (rama experimental, por fases)

0. **Arreglar defectos encontrados** (abajo, sección 5) y agregar sus pruebas. La prueba del 0.3 mide `scrollWidth` a 360 y 390 y debe fallar sin el `relative` (reproducido: 405 px).
1. **Tokens y neutralizar** (H, I, J, D en color; quitar `backdrop-blur`).
2. **Navegación del celular** (C).
3. **Tarjeta común** (A) y luego E, con una prueba E2E de que el gráfico de saldo no muestra "150" (la prueba unitaria no dibuja el gráfico).
4. **Historial** (G).
5. **Gastos** (F).
6. **Control de periodo** (B), opcional.

Después de cada fase: `typecheck`, Vitest, E2E (celular y escritorio), capturas antes/después a 360, 390 y 1440 px y revisión de `disenador-ux`, `usuario-simulado` y `esceptico`. Sin dependencias nuevas.

## 5. Defectos de la app actual

| # | Defecto | Estado |
|---|---|---|
| 0.0 | Desplazamiento horizontal en el celular: la página medía 405 px en pantallas de 360 y 390 (input `sr-only` absoluto que escapaba del contenedor con scroll). | **Corregido**: `relative` en la etiqueta (`panel/PanelFiltros.tsx`). El escéptico lo midió: 390/390 y 360/360, también con la hoja de filtros abierta. |
| 0.1 | La barra lateral siempre marca "Resumen": el `IntersectionObserver` (`Panel.tsx:79-93`) se engancha antes de que cargue `Contenido` (carga diferida). | Pendiente (fase 0) + prueba E2E. |
| 0.2 | En la hoja de filtros del celular el periodo elegido no queda marcado: el panel se monta dos veces con el mismo `name="periodo-completo"` y el oculto roba la selección. | Pendiente (fase 0): `useId` por instancia + prueba. |
| 0.3 | Las pruebas no habrían detectado el 0.0: `sinDesborde` solo se usa en un test y el "celular" de Playwright es Pixel 7 (412 px). | Pendiente (fase 0): prueba de ancho a 360 y 390 con la hoja abierta. |

## 6. Fuera de Solvik: lo que pidió el usuario simulado (decide el usuario)

Veredicto del usuario simulado: entendió el dashboard **"más o menos"**. Lo que le impide el "sí" no es estético:

1. No sabe **qué hacer hoy** (por ejemplo, recordar el cierre de caja del día).
2. "20 movimientos por revisar" sin forma de **ver cuáles** (un enlace que active el filtro).
3. **Entró ($905.70) y Total vendido ($846.28)** no cuadran a simple vista: falta decir "incluye entregas y donaciones".
4. **"Por quién vendió"** es casi todo "Sin dato": aclarar que el cuaderno viejo no lo anotaba.
5. Las **anulaciones** no se ven sin abrir los filtros.
6. Palabras raras: "Compras (factura)", "movimientos", "periodo".
7. En "Todo", los gráficos muestran meses vacíos hasta noviembre (`disenador-ux`).

## 7. Riesgos

- La nav del celular no debe usar `sticky` dentro de zonas con scroll de diálogos (`CLAUDE.md`).
- Cada `sr-only` nuevo dentro de un contenedor con scroll necesita `relative` (defecto 0.0).
- La rama debe partir de un árbol limpio: hoy hay cambios sin commit de la revisión de seguridad (vitest 5, `rpc.ts`, migración `vigilancia_claves`, agentes, cabeceras). Conviene hacer commit de eso primero.
