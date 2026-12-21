import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

// Pas de StrictMode : le double montage casserait la gestion du bouton retour (useBackClose).
createRoot(document.getElementById('root')!).render(<App />)
