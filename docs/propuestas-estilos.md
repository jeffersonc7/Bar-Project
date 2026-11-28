# 7 propuestas de estilo (demo)

Rama `claude/propuestas-estilos-89csbh`, sale del rediseño Solvik. **Son propuestas para elegir, no la versión final**: llevan datos de ejemplo y no se probaron para seguridad.

## Cómo verlas

- Página publicada (demo en un solo archivo, se abre desde el celular): la que se compartió en la conversación.
- En local: `npm run build:demo && npm run demo:empaquetar` → `dist-demo/propuestas-bar.html`. También `VITE_DEMO=1 npm run dev`.
- Cambiar de propuesta: flechas ‹ › de la cápsula "Demo" (sobre el dock en el celular, abajo a la derecha en escritorio); tocar el nombre abre la lista con el interruptor claro/oscuro.
- Registrar: cualquier nombre de la lista + clave **1234** (también para anular). Todo queda en la memoria del navegador; nada sale a internet.

## Las 7

| # | Estilo | Referencia | Tarjeta principal | Indicadores | Gastos | Cierres |
|---|---|---|---|---|---|---|
| 1 | Lima | Solvik | vidrio | en línea | barra | lista |
| 2 | Bosque | Silvae | vidrio | fichas con minigráfico | dona | medidor |
| 3 | Casa | My House | pastel crema | fichas pastel | barras | lista |
| 4 | Sala | Leads CRM | vidrio, acento azul | fichas con minigráfico | barra | lista |
| 5 | Ámbar | Glassy V7 CRM | degradado naranja | en línea | barras | medidor |
| 6 | Vino | Glassy v43 | degradado vino | fichas con minigráfico | barra | medidor |
| 7 | Hielo | propia (aurora) | degradado celeste-violeta | en línea | dona | lista |

## Cómo está hecho (para llevar la elegida a la app real)

- `src/bar/estilos/catalogo.ts`: qué variante usa cada estilo. `src/bar/estilos/temas.css`: tokens de cada estilo en oscuro y claro (Lima está en `estilos.css`).
- `lib/estilo.ts` + `public/tema-inicial.js`: `data-estilo` en `<html>`, recordado en el equipo. El tema sigue al teléfono hasta que la persona elige.
- Piezas nuevas en `dashboard/piezas.tsx`: cifras que cuentan, minigráfico, dona y medidor. Animaciones en `estilos.css` (entrada escalonada, tarjetas que se elevan, barras que crecen); todas se apagan con "reducir movimiento".
- `demo/servidor.ts`: responde como Supabase desde memoria con 200 días de datos de ejemplo. Solo se activa con `VITE_DEMO=1`.

Para la versión final: dejar solo el estilo elegido (sus tokens pasan a `estilos.css`), quitar el selector, el modo demo y las fuentes que no se usen, y correr las pruebas (Vitest, Playwright).
