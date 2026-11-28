// Las 7 propuestas de estilo (cada una con modo claro y oscuro). El color, el fondo, la fuente y la
// forma salen de los tokens de cada estilo en estilos/*.css; aquí se elige qué variante de algunas
// piezas usa cada uno, para que las propuestas no sean solo cambios de color.

export type IdEstilo = 'lima' | 'bosque' | 'casa' | 'sala' | 'ambar' | 'vino' | 'hielo'

export interface Estilo {
  id: IdEstilo
  nombre: string
  /** De qué referencia sale (las imágenes que mandó el usuario). */
  inspiracion: string
  descripcion: string
  /** Tarjeta "Efectivo en caja": de vidrio, con degradado de color o pastel sólido. */
  heroe: 'cristal' | 'degradado' | 'pastel'
  /** Indicadores del resumen: en línea con ícono, en fichas con minigráfico o en fichas pastel. */
  kpi: 'linea' | 'fichas' | 'pastel'
  /** Gastos por categoría: barra segmentada, dona o barras con riel. */
  reparto: 'barra' | 'dona' | 'barras'
  /** Cierres de caja: lista o medidor semicircular + lista. */
  cierres: 'lista' | 'medidor'
  /** Tres colores (o degradados) para la muestra del selector, por modo. */
  muestra: { oscuro: string[]; claro: string[] }
}

export const ESTILOS: Estilo[] = [
  {
    id: 'lima',
    nombre: 'Lima',
    inspiracion: 'Solvik',
    descripcion: 'Vidrio sobre la foto del bar, acentos lima, celeste y salmón.',
    heroe: 'cristal',
    kpi: 'linea',
    reparto: 'barra',
    cierres: 'lista',
    muestra: { oscuro: ['#1b201d', '#c8f07a', '#8fd0ff'], claro: ['#eef2ec', '#bfe964', '#1a64a8'] },
  },
  {
    id: 'bosque',
    nombre: 'Bosque',
    inspiracion: 'Silvae',
    descripcion: 'Verde profundo, vidrio ahumado, dona de gastos y fichas con minigráfico.',
    heroe: 'cristal',
    kpi: 'fichas',
    reparto: 'dona',
    cierres: 'medidor',
    muestra: { oscuro: ['#142019', '#c6f36e', '#9ee6c3'], claro: ['#e6eee1', '#b5e651', '#1f7a5a'] },
  },
  {
    id: 'casa',
    nombre: 'Casa',
    inspiracion: 'My House',
    descripcion: 'Tarjetas de colores suaves (crema, menta, salmón), redondas y amables.',
    heroe: 'pastel',
    kpi: 'pastel',
    reparto: 'barras',
    cierres: 'lista',
    muestra: { oscuro: ['#1d1d21', '#efe3cf', '#f3a495'], claro: ['#f1eee9', '#efe3cf', '#a9dfa9'] },
  },
  {
    id: 'sala',
    nombre: 'Sala',
    inspiracion: 'Leads CRM',
    descripcion: 'Vidrio neutro sobre la sala, acento azul, ordenado como un CRM.',
    heroe: 'cristal',
    kpi: 'fichas',
    reparto: 'barra',
    cierres: 'lista',
    muestra: { oscuro: ['#1e2126', '#4d8dff', '#a78bfa'], claro: ['#eceef2', '#2f6fed', '#7c5cf2'] },
  },
  {
    id: 'ambar',
    nombre: 'Ámbar',
    inspiracion: 'Glassy V7 CRM',
    descripcion: 'Luz cálida de bar, vidrio tostado, acento naranja y medidor de cierres.',
    heroe: 'degradado',
    kpi: 'linea',
    reparto: 'barras',
    cierres: 'medidor',
    muestra: { oscuro: ['#241911', 'linear-gradient(135deg, #ff9d52, #a5341c)', '#8fcdfb'], claro: ['#f5ebe0', 'linear-gradient(135deg, #ff9d52, #a5341c)', '#1d6aa6'] },
  },
  {
    id: 'vino',
    nombre: 'Vino',
    inspiracion: 'Glassy v43',
    descripcion: 'Grafito con la tarjeta principal en degradado vino, fichas con minigráfico.',
    heroe: 'degradado',
    kpi: 'fichas',
    reparto: 'barra',
    cierres: 'medidor',
    muestra: { oscuro: ['#1a191e', 'linear-gradient(140deg, #6e0d37, #e0303c)', '#9ad7ff'], claro: ['#f4eff2', 'linear-gradient(140deg, #6e0d37, #e0303c)', '#1d1218'] },
  },
  {
    id: 'hielo',
    nombre: 'Hielo',
    inspiracion: 'Propia (aurora fría)',
    descripcion: 'Aurora celeste y violeta, vidrio frío y nítido, dona de gastos.',
    heroe: 'degradado',
    kpi: 'linea',
    reparto: 'dona',
    cierres: 'lista',
    muestra: { oscuro: ['#111a2c', 'linear-gradient(135deg, #22b8f5, #9558ff)', '#7fe3ff'], claro: ['#eef3fb', 'linear-gradient(135deg, #22b8f5, #9558ff)', '#0b7fb3'] },
  },
]

export const ESTILO_INICIAL: IdEstilo = 'lima'

export const estiloPorId = (id: string | null | undefined): Estilo => ESTILOS.find((e) => e.id === id) ?? ESTILOS[0]!
