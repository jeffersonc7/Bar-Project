import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Aviso, Boton } from './ui'

interface Props {
  children: ReactNode
  /** Texto del aviso (qué dejó de funcionar). */
  mensaje: string
  /** Qué hacer al pulsar "Reintentar" (p. ej. volver a pedir el trozo de código que falló). Después se vuelve a dibujar. */
  alReintentar?: (error: Error) => void
  /** Pantalla completa (error de toda la app) o dentro de la página. */
  pantallaCompleta?: boolean
}

interface Estado {
  error: Error | null
}

/**
 * Sin esto, un error al dibujar (o un trozo de código lazy que no se descarga con mala señal) deja la
 * pantalla en blanco. Aquí se muestra qué pasó y un botón para reintentar.
 */
export class ErrorBoundary extends Component<Props, Estado> {
  state: Estado = { error: null }

  static getDerivedStateFromError(error: Error): Estado {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error al dibujar la pantalla:', error, info.componentStack)
  }

  private reintentar = () => {
    if (this.state.error) this.props.alReintentar?.(this.state.error)
    this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    const aviso = (
      <div className="max-w-xl space-y-4 py-10">
        <Aviso tono="error">{this.props.mensaje}</Aviso>
        <div className="flex flex-wrap gap-3">
          <Boton onClick={this.reintentar}>Reintentar</Boton>
          {this.props.pantallaCompleta && (
            <Boton variante="secundario" onClick={() => window.location.reload()}>
              Recargar la página
            </Boton>
          )}
        </div>
      </div>
    )
    return this.props.pantallaCompleta ? <main className="min-h-dvh bg-white px-4">{aviso}</main> : aviso
  }
}
