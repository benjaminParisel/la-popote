import { Route, Switch } from 'wouter'
import { IdeaDetail } from './screens/IdeaDetail'
import { IdeaForm } from './screens/IdeaForm'
import { Accueil } from './screens/Accueil'
import { Catalog } from './screens/Catalog'
import { Help } from './screens/Help'
import { Home } from './screens/Home'
import { Planning } from './screens/Planning'
import { Random } from './screens/Random'
import { Settings } from './screens/Settings'
import { Trash } from './screens/Trash'
import { StoreProvider, useStore } from './store'

function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return (
    <div role="status" className="fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] mx-auto flex w-[calc(100%-40px)] max-w-[440px] items-center justify-between gap-3 rounded-2xl bg-texte px-4 py-3 text-[15px] text-fond shadow-lg">
      <span>{toast.message}</span>
      {toast.action && (
        <button onClick={toast.action.run} className="hit -my-2 h-11 shrink-0 px-2 font-bold text-accent">
          {toast.action.label}
        </button>
      )}
    </div>
  )
}

export function App() {
  return (
    <StoreProvider>
      <Switch>
        <Route path="/" component={Accueil} />
        <Route path="/idees" component={Home} />
        <Route path="/ajouter" component={IdeaForm} />
        <Route path="/idee/:id/modifier" component={IdeaForm} />
        <Route path="/idee/:id" component={IdeaDetail} />
        <Route path="/hasard" component={Random} />
        <Route path="/planning" component={Planning} />
        <Route path="/criteres" component={Catalog} />
        <Route path="/corbeille" component={Trash} />
        <Route path="/reglages" component={Settings} />
        <Route path="/aide" component={Help} />
        <Route component={Accueil} />
      </Switch>
      <Toast />
    </StoreProvider>
  )
}
