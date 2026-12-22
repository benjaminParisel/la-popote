// Contrat JSON entre l'API et l'interface.

export type Slot = 'midi' | 'soir'
export const SLOTS: Slot[] = ['midi', 'soir']

export interface Me {
  id: number
  email: string
  firstName: string | null
  displayName: string
}

export interface Idea {
  id: number
  name: string
  origin: string | null
  note: string | null
  createdByName: string
  createdAt: number
  updatedAt: number
  criteria: number[]
  tags: number[]
}

export interface TrashedIdea {
  id: number
  name: string
  deletedAt: number
  deletedByName: string
}

export interface Criterion {
  id: number
  categoryId: number
  name: string
  position: number
  /** Proposé dans « Au hasard » (n'a d'effet que dans la catégorie du tirage). */
  inDraw: boolean
  count: number
}

export interface Category {
  id: number
  name: string
  position: number
  isDraw: boolean
  emoji: string | null
  criteria: Criterion[]
}

export interface Tag {
  id: number
  name: string
  count: number
}

export interface Catalog {
  categories: Category[]
  tags: Tag[]
}

/** Corps de POST/PATCH /api/ideas : étiquettes par nom, créées à la volée. */
export interface IdeaInput {
  name: string
  origin?: string | null
  note?: string | null
  criteria: number[]
  tags: string[]
}

export interface Meal {
  date: string
  slot: Slot
  ideaId: number | null
  /** Nom de l'idée liée (y compris si elle est dans la corbeille). */
  ideaName: string | null
  ideaDeleted: boolean
  freeText: string | null
  label: string | null
  createdByName: string
  /** Sert au contrôle de concurrence (expectedUpdatedAt). */
  updatedAt: number
}

export interface MealInput {
  ideaId?: number | null
  freeText?: string | null
  label?: string | null
  /**
   * État attendu de la case : null = vide, nombre = updatedAt du repas affiché.
   * Si la case a changé entre-temps (autre utilisateur), l'API répond 409 au lieu d'écraser.
   */
  expectedUpdatedAt?: number | null
}

export interface DayLabel {
  date: string
  label: string
}

export interface Week {
  meals: Meal[]
  days: DayLabel[]
}

export const IDEA_NAME_MAX = 120
export const TAG_NAME_MAX = 40
export const TRASH_DAYS = 30

export const displayName = (u: { email: string; firstName: string | null }): string =>
  u.firstName?.trim() || u.email.split('@')[0]!
