// Remplit la base LOCALE avec les critères par défaut, des idées et des repas d'exemple.
// Refuse toute base distante : la prod ne se remplit jamais par ce script.
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as s from '../src/worker/schema'
import { normalize } from '../src/shared/normalize'
import { addDays, mondayOf, today } from '../src/shared/dates'
import { insertDefaults } from './defaults'

const url = process.env.DB_URL ?? 'http://127.0.0.1:8080'
if (!/^(http:\/\/(127\.0\.0\.1|localhost)(:\d+)?|file:)/.test(url)) {
  console.error(`Refus : ${url} n'est pas une base locale.`)
  process.exit(1)
}
const db = drizzle(createClient({ url }), { schema: s })

const USERS = [
  { email: process.env.DEV_USER_EMAIL ?? 'moi@exemple.fr', firstName: null },
  { email: 'julie@exemple.fr', firstName: 'Julie' },
  { email: 'marc@exemple.fr', firstName: 'Marc' },
  { email: 'lea@exemple.fr', firstName: 'Léa' },
]
// [nom, critères, étiquettes, origine?, note?]
const IDEAS: [string, string[], string[], string?, string?][] = [
  ['Poulet croustillant au paprika', ['Plat', 'Air Fryer', 'Rapide (-15 min)'], ['Soir']],
  ['Falafels maison', ['Plat', 'Air Fryer', 'Végétarien'], []],
  ['Saumon teriyaki', ['Plat', 'Air Fryer', 'Four'], ['Entre amis'], 'https://www.instagram.com/p/exemple/'],
  ['Frites de patate douce', ['Plat', 'Air Fryer'], ['Soir']],
  ['Ailes de poulet laquées', ['Plat', 'Air Fryer'], ['Fête']],
  ['Lasagnes aux épinards', ['Plat', 'Four', 'Cookomix', 'Végétarien', 'Long (+30 min)'], ['Entre amis'], 'https://www.marmiton.org/recettes/lasagnes-epinards', "Doubler la béchamel.\nÉpinards frais plutôt que surgelés, ça rend moins d'eau."],
  ['Velouté de potiron', ['Entrée', 'Cookomix', 'Automne', 'Léger'], []],
  ['Quiche lorraine', ['Plat', 'Four', 'Moyen'], []],
  ['Tiramisu speculoos', ['Dessert'], ['Fête'], 'Livre « Simple », p. 112'],
  ['Croque-monsieur', ['Plat', 'Four', 'Rapide (-15 min)'], ['Soir']],
  ['Omelette aux herbes', ['Plat', 'Plaque', 'Rapide (-15 min)', 'Végétarien', 'Sans gluten'], []],
  ['Pancakes à la banane', ['Dessert', 'Plaque', 'Rapide (-15 min)', 'Végétarien'], ['à tester']],
  ['Crème brûlée', ['Dessert', 'Four', 'Long (+30 min)', 'Sans gluten'], ['Fête'], undefined, 'Cassonade au dernier moment.'],
  ['Houmous de betterave', ['Apéro', 'Végétarien', 'Léger'], ['Entre amis']],
  ['Brochettes de bœuf mariné', ['Plat', 'Barbecue', 'Été'], ['Entre amis']],
  ['Gaspacho', ['Entrée', 'Été', 'Léger'], ['à tester']],
  ['Œufs Bénédicte', ['Entrée', 'Plaque', 'Moyen'], ['Entre amis']],
  ['Blanquette de veau', ['Plat', 'Cookomix', 'Long (+30 min)', 'Hiver', 'Lourd'], []],
  ['Curry de pois chiches', ['Plat', 'Plaque', 'Végétarien', 'Sans gluten'], []],
  ['Tarte tatin', ['Dessert', 'Four', 'Automne'], ['Fête']],
  ['Gougères', ['Apéro', 'Four'], ['Entre amis', 'Fête']],
  ['Tartiflette', ['Plat', 'Four', 'Hiver', 'Lourd', 'Long (+30 min)'], ['Soir', 'Entre amis']],
]

const norm = normalize
const DAY = 86_400_000

await db.batch([
  db.delete(s.meals),
  db.delete(s.dayLabels),
  db.delete(s.ideaCriteria),
  db.delete(s.ideaTags),
  db.delete(s.ideas),
  db.delete(s.criteria),
  db.delete(s.categories),
  db.delete(s.tags),
  db.delete(s.users),
])

const users = await db.insert(s.users).values(USERS).returning()
await insertDefaults(db)
const criteriaByName = new Map((await db.select().from(s.criteria)).map((c) => [c.name, c.id]))
const tagByName = new Map((await db.select().from(s.tags)).map((t) => [t.name, t.id]))
// Garde-fou : une idée d'exemple qui cite un critère ou une étiquette absent des valeurs par défaut.
for (const [name, crits, tags] of IDEAS)
  for (const x of [...crits.filter((c) => !criteriaByName.has(c)), ...tags.filter((t) => !tagByName.has(t))])
    throw new Error(`Seed : « ${x} » (idée « ${name} ») n'existe pas dans scripts/defaults.ts`)

const now = Date.now()
const ideaIds: number[] = []
for (const [i, [name, crits, tags, origin, note]] of IDEAS.entries()) {
  const at = now - (IDEAS.length - i) * DAY // la dernière de la liste est la plus récente
  const [idea] = await db
    .insert(s.ideas)
    .values({
      name, nameNorm: norm(name), origin, note, noteNorm: note ? norm(note) : null,
      createdBy: users[i % users.length]!.id, createdAt: at, updatedAt: at,
    })
    .returning()
  ideaIds.push(idea!.id)
  if (crits.length) await db.insert(s.ideaCriteria).values(crits.map((c) => ({ ideaId: idea!.id, criterionId: criteriaByName.get(c)! })))
  if (tags.length) await db.insert(s.ideaTags).values(tags.map((t) => ({ ideaId: idea!.id, tagId: tagByName.get(t)! })))
}

// Deux idées dans la corbeille
const julie = users[1]!.id
await db.insert(s.ideas).values([
  { name: 'Croque-madame', nameNorm: norm('Croque-madame'), createdBy: julie, deletedAt: now - 3 * DAY, deletedBy: julie },
  { name: 'Clafoutis', nameNorm: norm('Clafoutis'), createdBy: julie, deletedAt: now - 26 * DAY, deletedBy: users[2]!.id },
])

const mon = mondayOf(today())
const by = users[0]!.id
await db.insert(s.meals).values([
  { date: mon, slot: 'midi', freeText: 'Restes', createdBy: by },
  { date: mon, slot: 'soir', ideaId: ideaIds[2], createdBy: julie },
  { date: addDays(mon, 1), slot: 'soir', ideaId: ideaIds[0], createdBy: by },
  { date: addDays(mon, 2), slot: 'midi', freeText: 'Resto', label: 'Avec les collègues', createdBy: by },
  { date: addDays(mon, 3), slot: 'soir', ideaId: ideaIds[4], label: 'Avec Paul et Marie', createdBy: julie },
  { date: addDays(mon, 4), slot: 'midi', freeText: 'Chez mamie', createdBy: by },
  { date: addDays(mon, -4), slot: 'soir', ideaId: ideaIds[5], createdBy: by },
])
await db.insert(s.dayLabels).values({ date: addDays(mon, 3), label: 'Anniversaire de Léa' })

console.log(`Seed OK : ${IDEAS.length} idées, ${users.length} utilisateurs, semaine du ${mon}.`)
