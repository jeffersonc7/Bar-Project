import { useEffect, useState, type FormEvent } from 'react'
import { dinero, fechaLarga } from '../lib/formato'
import { anularCierre, anularMovimiento, ErrorDeConexion, esFuncionAusente, esProblemaDeClave, mensajeDeClave, mensajeDeError, MENSAJE_FALTA_ACTUALIZACION } from '../lib/rpc'
import { validarNombre } from '../lib/validaciones'
import { Aviso, Boton, Campo, Dialogo, claseEntrada } from '../ui'
import type { Cierre, Movimiento } from './calculos'

/** Lo que se puede anular: un movimiento o un cierre de caja (mismo flujo: clave de administración y motivo). */
export type Anulable = { tipo: 'movimiento'; movimiento: Movimiento } | { tipo: 'cierre'; cierre: Cierre }

const idDe = (a: Anulable | null) => (a ? (a.tipo === 'movimiento' ? a.movimiento.id : a.cierre.id) : null)

export function AnularDialogo({
  anulable,
  alCerrar,
  alAnular,
}: {
  anulable: Anulable | null
  alCerrar: () => void
  /** Se llama tras anular; recibe qué se anuló. */
  alAnular: (tipo: Anulable['tipo']) => void
}) {
  const [motivo, setMotivo] = useState('')
  const [quien, setQuien] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    setMotivo('')
    setClave('')
    setError(null)
  }, [anulable?.tipo, idDe(anulable)])

  async function anular(e: FormEvent) {
    e.preventDefault()
    if (!anulable) return
    if (motivo.trim().length < 3) return setError('Escribe el motivo de la anulación.')
    const errNombre = validarNombre(quien)
    if (errNombre) return setError(`Tu nombre: ${errNombre.toLowerCase()}`)
    if (!clave) return setError('Escribe la clave de administración.')

    setEnviando(true)
    setError(null)
    try {
      const r =
        anulable.tipo === 'movimiento'
          ? await anularMovimiento(clave, anulable.movimiento.id, motivo.trim(), quien.trim())
          : await anularCierre(clave, anulable.cierre.id, motivo.trim(), quien.trim())
      if (r.ok) alAnular(anulable.tipo)
      else setError(esProblemaDeClave(r.codigo) ? mensajeDeClave(r) : mensajeDeError(r))
    } catch (err) {
      setError(
        err instanceof ErrorDeConexion
          ? esFuncionAusente(err.message)
            ? MENSAJE_FALTA_ACTUALIZACION
            : 'No se pudo conectar. Revisa el internet e intenta de nuevo.'
          : 'Algo salió mal al anular.',
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialogo abierto={anulable !== null} titulo={anulable?.tipo === 'cierre' ? 'Anular cierre de caja' : 'Anular movimiento'} alCerrar={alCerrar} bloqueado={enviando}>
      {anulable && (
        <form onSubmit={anular} noValidate className="space-y-4">
          <div className="rounded-xl border border-line px-4 py-3">
            {anulable.tipo === 'movimiento' ? (
              <>
                <p className="font-semibold">
                  {anulable.movimiento.categoria}: <span className="cifras">{dinero(anulable.movimiento.monto)}</span>
                </p>
                <p className="text-sm text-ink-2">
                  {fechaLarga(anulable.movimiento.fecha)}
                  {anulable.movimiento.descripcion ? `. ${anulable.movimiento.descripcion}` : ''}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">Cierre de caja del {fechaLarga(anulable.cierre.fecha)}</p>
                <p className="text-sm text-ink-2">
                  Contado <span className="cifras">{dinero(anulable.cierre.contado)}</span>, esperado <span className="cifras">{dinero(anulable.cierre.esperado)}</span>
                </p>
              </>
            )}
          </div>
          <p className="text-sm text-ink-2">
            {anulable.tipo === 'movimiento'
              ? 'No se borra: queda en el historial marcado como anulado y deja de contar para la caja y los gráficos. No se puede deshacer.'
              : 'No se borra: queda marcado como anulado y deja de contar como cierre de ese día, así que se puede registrar otro. No se puede deshacer.'}
          </p>
          <Campo etiqueta="Motivo" htmlFor="motivo">
            <textarea id="motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={claseEntrada} />
          </Campo>
          <Campo etiqueta="Tu nombre" htmlFor="quien">
            <input id="quien" value={quien} onChange={(e) => setQuien(e.target.value)} autoComplete="name" className={claseEntrada} />
          </Campo>
          <Campo etiqueta="Clave de administración" htmlFor="clave-admin">
            <input
              id="clave-admin"
              type="password"
              autoComplete="off"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              className={claseEntrada}
            />
          </Campo>
          {error && <Aviso tono="error">{error}</Aviso>}
          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
            <Boton variante="secundario" onClick={alCerrar} disabled={enviando}>
              Cancelar
            </Boton>
            <Boton type="submit" variante="peligro" disabled={enviando}>
              {enviando ? 'Anulando…' : anulable.tipo === 'cierre' ? 'Anular cierre' : 'Anular movimiento'}
            </Boton>
          </div>
        </form>
      )}
    </Dialogo>
  )
}
