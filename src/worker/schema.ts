import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Dates techniques : millisecondes depuis l'epoch. Dates de planning : 'YYYY-MM-DD' (jour local).
const now = sql`(cast(unixepoch('subsec') * 1000 as integer))`

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  firstName: text('first_name'),
  createdAt: integer('created_at').notNull().default(now),
})

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    nameNorm: text('name_norm').notNull().unique(),
    position: integer('position').notNull().default(0),
    isDraw: integer('is_draw', { mode: 'boolean' }).notNull().default(false),
    /** Emoji affiché sur la carte de la catégorie (accueil), choisi par l'utilisateur. */
    emoji: text('emoji'),
  },
  (t) => [uniqueIndex('categories_single_draw').on(t.isDraw).where(sql`${t.isDraw} = 1`)],
)

export const criteria = sqliteTable(
  'criteria',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    nameNorm: text('name_norm').notNull(),
    position: integer('position').notNull().default(0),
    /** Proposé comme onglet dans « Au hasard » (critères de la catégorie du tirage). */
    inDraw: integer('in_draw', { mode: 'boolean' }).notNull().default(true),
  },
  (t) => [uniqueIndex('criteria_category_name').on(t.categoryId, t.nameNorm)],
)

export const tags = sqliteTable('tags', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  nameNorm: text('name_norm').notNull().unique(),
  createdAt: integer('created_at').notNull().default(now),
})

export const ideas = sqliteTable(
  'ideas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    nameNorm: text('name_norm').notNull(),
    origin: text('origin'),
    note: text('note'),
    noteNorm: text('note_norm'),
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now),
    deletedAt: integer('deleted_at'),
    deletedBy: integer('deleted_by').references(() => users.id),
  },
  (t) => [index('ideas_deleted_at').on(t.deletedAt)],
)

export const ideaCriteria = sqliteTable(
  'idea_criteria',
  {
    ideaId: integer('idea_id')
      .notNull()
      .references(() => ideas.id, { onDelete: 'cascade' }),
    criterionId: integer('criterion_id')
      .notNull()
      .references(() => criteria.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.criterionId] })],
)

export const ideaTags = sqliteTable(
  'idea_tags',
  {
    ideaId: integer('idea_id')
      .notNull()
      .references(() => ideas.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.tagId] })],
)

export const meals = sqliteTable(
  'meals',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    slot: text('slot', { enum: ['midi', 'soir'] }).notNull(),
    ideaId: integer('idea_id').references(() => ideas.id, { onDelete: 'set null' }),
    freeText: text('free_text'),
    label: text('label'),
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('meals_date_slot').on(t.date, t.slot),
    check('meals_slot', sql`${t.slot} in ('midi', 'soir')`),
    check('meals_idea_xor_text', sql`not (${t.ideaId} is not null and ${t.freeText} is not null)`),
    check('meals_not_empty', sql`coalesce(${t.ideaId}, ${t.freeText}, ${t.label}) is not null`),
  ],
)

export const dayLabels = sqliteTable('day_labels', {
  date: text('date').primaryKey(),
  label: text('label').notNull(),
})
