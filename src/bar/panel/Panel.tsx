import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { rangoDe } from '../dashboard/calculos'
import { coloresDesdeCss } from '../dashboard/colores'
import { horaCorta, hoyEnBar } from '../lib/formato'
import { useMenosMovimiento } from '../lib/hooks'
import { explicarErrorServidor } from '../lib/rpc'
import { useEstilo } from '../lib/estilo'
import { useTema } from '../lib/tema'
import { netoPendiente } from '../registrar/caja'
import { useCaja } from '../registrar/useCaja'
import { Aviso, Boton, Dialogo } from '../ui'
import { PantallaAcceso, useAcceso } from './Acceso'
import { Encabezado, type EstadoEnvio } from './Encabezado'
import { cuantosFiltros, filtrosIniciales, personasDe, type Filtros } from './filtros'
import { Dock, NavSecciones, type SeccionNav } from './Navegacion'
import { ChipsPeriodo, PanelFiltros } from './PanelFiltros'
import { RegistroPanel } from './RegistroPanel'
import { BarraPropuestas, SelectorEstilos } from './SelectorEstilos'
import { borrarSesion, guardarSesion, leerSesion, type Sesion } from './sesion'
import { usePanel } from './usePanel'

// Los gráficos se descargan aparte para que la primera pantalla abra rápido en el celular.
const Contenido = lazy(() => import('../dashboard/Contenido'))

const SECCIONES: SeccionNav[] = [
  { id: 'resumen', texto: 'Resumen', corto: 'Resumen' },
  { id: 'gastos', texto: 'En qué se gastó', corto: 'Gastos' },
  { id: 'ventas', texto: 'Ventas', corto: 'Ventas' },
  { id: 'banco', texto: 'Banco y cierres', corto: 'Banco' },
  { id: 'historial', texto: 'Historial', corto: 'Historial' },
]

/** La app: el dashboard se ve sin entrar; registrar (y anular) pide nombre + clave del bar. */
export function Panel() {
  const cliente = useQueryClient()
  const hoy = hoyEnBar()
  const menosMovimiento = useMenosMovimiento()
  const [tema, alternarTema] = useTema()
  const [estilo] = useEstilo()
  // Los colores de los gráficos salen de los tokens del estilo y modo actuales.
  const colores = useMemo(() => coloresDesdeCss(tema === 'oscuro'), [tema, estilo])

  const [sesion, setSesion] = useState<Sesion | null>(leerSesion)
  const [filtros, setFiltros] = useState<Filtros>(() => filtrosIniciales(hoy))
  const [verFiltros, setVerFiltros] = useState(false)
  const [verAcceso, setVerAcceso] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const [seccion, setSeccion] = useState('resumen')
  const [verEstilos, setVerEstilos] = useState(false)

  const panel = usePanel()
  const caja = useCaja(sesion)
  const datos = panel.data

  // Primera vez que llegan los datos: si en los últimos 3 meses no hay nada (p. ej. el cuaderno
  // histórico termina en mayo), abrir en "Todo" para no mostrar un panel vacío con $0.00.
  const ajusteInicial = useRef(false)
  useEffect(() => {
    if (!datos || ajusteInicial.current) return
    ajusteInicial.current = true
    const r = rangoDe('3m', hoy)
    const hayRecientes = datos.movimientos.some((m) => !m.anulado && (r.desde === null || m.fecha >= r.desde) && m.fecha <= r.hasta)
    if (!hayRecientes && datos.movimientos.length > 0) setFiltros((f) => (f.periodo === '3m' ? { ...f, periodo: 'todo' } : f))
  }, [datos, hoy])

  const acceso = useAcceso((s, recordar) => {
    guardarSesion(s, recordar)
    setSesion(s)
    setVerAcceso(false)
    setRegistrando(true)
  })

  const salir = useCallback(() => {
    borrarSesion()
    setRegistrando(false)
    setSesion(null)
  }, [])

  // Si la clave cambió (el servidor la rechaza al registrar), se pide entrar de nuevo.
  useEffect(() => {
    if (caja.problemaClave) salir()
  }, [caja.problemaClave, salir])

  const personas = useMemo(() => (datos ? personasDe(datos.movimientos) : []), [datos])
  const porRevisar = datos ? datos.movimientos.filter((m) => m.revisar && !m.anulado).length : 0
  const actualizado = panel.dataUpdatedAt ? new Date(panel.dataUpdatedAt) : null
  const recargar = () => void cliente.invalidateQueries({ queryKey: ['panel'] })
  const activos = cuantosFiltros(filtros)

  const estado: EstadoEnvio = {
    enLinea: caja.enLinea,
    pendientes: caja.pendientes.length,
    sincronizando: caja.sincronizando,
    actualizado,
    enviar: () => void caja.enviarPendientes().then(recargar),
  }

  const limpiar = () => setFiltros((f) => ({ ...filtrosIniciales(hoy), periodo: f.periodo, desde: f.desde, hasta: f.hasta }))
  const irA = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth', block: 'start' })
  const registrar = () => (sesion ? setRegistrando(true) : setVerAcceso(true))

  let cuerpo
  if (!datos) {
    cuerpo = panel.isError ? (
      <div className="max-w-xl space-y-4 py-10">
        <Aviso tono="error">No se pudieron cargar los datos. {explicarErrorServidor(panel.error.message)}</Aviso>
        <Boton onClick={recargar}>Intentar de nuevo</Boton>
      </div>
    ) : (
      <p className="py-24 text-center text-ink-2" role="status">
        Cargando la caja…
      </p>
    )
  } else {
    cuerpo = (
      <>
        {(!caja.enLinea || panel.isError) && (
          <div className="mb-6 space-y-3">
            {!caja.enLinea && (
              <Aviso tono="info">
                Sin internet: ves los datos de las {actualizado ? horaCorta(actualizado) : 'última vez'}.{sesion ? ' Puedes seguir registrando; se enviará al volver la conexión.' : ''}
              </Aviso>
            )}
            {panel.isError && caja.enLinea && <Aviso tono="error">No se pudieron actualizar los datos. {explicarErrorServidor(panel.error.message)}</Aviso>}
          </div>
        )}
        <Suspense
          fallback={
            <p className="py-24 text-center text-ink-2" role="status">
              Cargando la caja…
            </p>
          }
        >
          <Contenido
            panel={datos}
            filtros={filtros}
            hoy={hoy}
            colores={colores}
            netoPendiente={netoPendiente(caja.envios)}
            pendientes={caja.pendientes.length}
            puedeAnular={Boolean(sesion)}
            alVerTodo={() => setFiltros({ ...filtrosIniciales(hoy), periodo: 'todo' })}
            alAnulado={recargar}
            alCambiarFiltros={setFiltros}
            alVerSeccion={setSeccion}
          />
        </Suspense>
      </>
    )
  }

  return (
    <div className="min-h-dvh">
      <Dock
        filtrosActivos={activos}
        alAbrirFiltros={() => setVerFiltros(true)}
        alRegistrar={registrar}
        pendientes={estado.pendientes}
        sincronizando={estado.sincronizando}
        alEnviar={estado.enviar}
        conSesion={Boolean(sesion)}
        alSalir={salir}
        tema={tema}
        alCambiarTema={alternarTema}
      />

      <div className="mx-auto max-w-[1320px] px-4 pb-48 sm:px-6 lg:pr-10 lg:pb-24 lg:pl-28">
        <Encabezado sesion={sesion} estado={estado} filtros={filtros} alCambiarFiltros={setFiltros} />
        <NavSecciones secciones={SECCIONES} seccion={seccion} alIrA={irA} menosMovimiento={menosMovimiento} />

        <main className="min-w-0 pt-6 lg:pt-8">
          {/* Celular: el periodo a un toque (el resto de filtros está en el dock). */}
          <div className="relative mb-6 lg:hidden">
            <ChipsPeriodo filtros={filtros} alCambiar={setFiltros} />
          </div>
          {cuerpo}
        </main>
      </div>

      <Dialogo
        abierto={verFiltros}
        titulo="Filtros"
        alCerrar={() => setVerFiltros(false)}
        pie={
          <div className="flex gap-3">
            <Boton variante="secundario" className="flex-1" onClick={limpiar}>
              Limpiar
            </Boton>
            <Boton className="flex-1" onClick={() => setVerFiltros(false)}>
              Ver resultados
            </Boton>
          </div>
        }
      >
        <PanelFiltros filtros={filtros} alCambiar={setFiltros} categorias={datos?.categorias ?? []} personas={personas} porRevisar={porRevisar} colores={colores} hoy={hoy} />
      </Dialogo>

      <BarraPropuestas alAbrir={() => setVerEstilos(true)} />
      <SelectorEstilos abierto={verEstilos} alCerrar={() => setVerEstilos(false)} />

      {verAcceso && <PantallaAcceso acceso={acceso} alCerrar={() => setVerAcceso(false)} />}
      {sesion && <RegistroPanel abierto={registrando} alCerrar={() => setRegistrando(false)} sesion={sesion} caja={caja} alGuardado={recargar} />}
    </div>
  )
}
