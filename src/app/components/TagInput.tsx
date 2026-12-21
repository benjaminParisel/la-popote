import { useState } from 'react'
import { normalize } from '../../shared/normalize'
import { TAG_NAME_MAX } from '../../shared/types'
import { useStore } from '../store'

/** Étiquettes choisies (par nom), autocomplétion sur l'existant, « Créer l'étiquette … » sinon. */
export function TagInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { catalog } = useStore()
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const chosen = new Set(value.map(normalize))
  const q = normalize(text)

  const suggestions = catalog.tags.filter((t) => !chosen.has(normalize(t.name)) && (!q || normalize(t.name).includes(q))).slice(0, 6)
  const exact = catalog.tags.find((t) => normalize(t.name) === q)
  const canCreate = q.length > 0 && !exact && !chosen.has(q)

  const add = (name: string) => {
    const n = name.trim().slice(0, TAG_NAME_MAX)
    if (n && !chosen.has(normalize(n))) onChange([...value, n])
    setText('')
  }

  return (
    <div className="relative">
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-[14px] border border-bordure bg-carte px-2.5 py-2 focus-within:border-accent">
        {value.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={`Retirer l'étiquette ${name}`}
            onClick={() => onChange(value.filter((v) => v !== name))}
            className="hit rounded-xl border border-dashed border-texte-2 px-2.5 py-1 text-[13px]"
          >
            #{name} ×
          </button>
        ))}
        <input
          value={text}
          maxLength={TAG_NAME_MAX}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (q) add(exact?.name ?? text)
            } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          placeholder="Ajouter…"
          aria-label="Ajouter une étiquette"
          className="h-8 min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-texte-2"
        />
      </div>
      {focused && (suggestions.length > 0 || canCreate) && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-[14px] border border-bordure bg-carte shadow-lg">
          {suggestions.map((t) => (
            <li key={t.id}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(t.name)} className="flex h-11 w-full items-center px-3.5 text-left text-[15px]">
                #{t.name}
              </button>
            </li>
          ))}
          {canCreate && (
            <li>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(text)} className="flex h-11 w-full items-center px-3.5 text-left text-[15px] font-semibold">
                Créer l’étiquette « {text.trim()} »
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
