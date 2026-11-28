// Personas que registran (spec: "Usuarios"). "Otro" escribe su nombre.
export const PERSONAS = ['Efrén', 'Viviana', 'Anahí', 'Saidy', 'Yaque'] as const

export const MONTO_MAXIMO = 2000
export const ZONA_HORARIA = 'America/Guayaquil'

// Nombre exacto de la categoría de ventas en public.categorias.
export const CATEGORIA_VENTA = 'Venta bar'

/**
 * Piso de fechas: nada anterior (el cuaderno empieza en 2026). Un año tecleado a medias (0002-05-01) no es
 * una fecha válida. Es el mismo valor que la restricción de la base de datos.
 */
export const FECHA_MINIMA = '2026-01-01'

/** Tope de gastos en un solo envío (el cliente no manda lotes enormes). */
export const MAX_GASTOS_POR_ENVIO = 50

/** Una petición a Supabase que no responde en este tiempo se corta (wifi "conectada sin salida"). */
export const TIEMPO_MAXIMO_RED_MS = 15_000
