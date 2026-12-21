import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Me, TrashedIdea } from '../../shared/types'
import { api } from '../api'
import { useStore } from '../store'
import { Button, Header, inputClass, Label, Screen, useGo } from '../ui'

function LinkRow({ to, children }: { to: string; children: ReactNode }) {
  const go = useGo()
  return (
    <a
      href={to}
      onClick={(e) => {
        e.preventDefault()
        go(to)
      }}
      className="flex h-14 items-center justify-between gap-2 px-4 text-[15px] font-medium [&+&]:border-t [&+&]:border-[#F3EBCB]"
    >
      {children}
    </a>
  )
}

const Chevron = () => (
  <span aria-hidden="true" className="text-texte-2">
    ›
  </span>
)

export function Settings() {
  const s = useStore()
  const [firstName, setFirstName] = useState(s.me.firstName ?? '')
  const [saving, setSaving] = useState(false)
  const [trashCount, setTrashCount] = useState(0)

  useEffect(() => {
    api<TrashedIdea[]>('GET', '/trash')
      .then((t) => setTrashCount(t.length))
      .catch(() => {})
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const me = await api<Me>('PATCH', '/me', { firstName: firstName.trim() })
      s.setMe(me)
      setFirstName(me.firstName ?? '')
      await s.reloadIdeas() // « Ajouté par » suit le prénom
      s.showToast('Prénom enregistré')
    } catch (err) {
      s.fail(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <Screen
        header={<Header title="Réglages" />}
        footer={
          <Button type="submit" className="w-full" disabled={saving}>
            Enregistrer
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="firstName">Ton prénom</Label>
            <input
              id="firstName"
              value={firstName}
              maxLength={40}
              autoComplete="given-name"
              placeholder={s.me.email.split('@')[0]}
              onChange={(e) => setFirstName(e.target.value)}
              aria-describedby="firstName-help"
              className={inputClass}
            />
            <p id="firstName-help" className="text-xs text-texte-2">
              Affiché sur les idées que tu ajoutes.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-[13px] font-semibold">Adresse de connexion</p>
            <p className="text-[15px] break-all">{s.me.email}</p>
          </div>

          <nav className="overflow-hidden rounded-[18px] border border-bordure bg-carte">
            <LinkRow to="/criteres">
              Critères et étiquettes <Chevron />
            </LinkRow>
            <LinkRow to="/corbeille">
              Corbeille
              <span className="flex items-center gap-2">
                {trashCount > 0 && (
                  <span className="rounded-[10px] bg-filtre px-2 py-0.5 text-xs font-semibold text-filtre-texte" aria-label={`${trashCount} dans la corbeille`}>
                    {trashCount}
                  </span>
                )}
                <Chevron />
              </span>
            </LinkRow>
          </nav>
        </div>
      </Screen>
    </form>
  )
}
