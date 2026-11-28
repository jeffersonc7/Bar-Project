import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fuentes.css'
import './estilos.css'
import './estilos/temas.css'
import App from './App'
import { iniciarEstilo } from './lib/estilo'
import { iniciarTema } from './lib/tema'

iniciarTema()
iniciarEstilo()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
