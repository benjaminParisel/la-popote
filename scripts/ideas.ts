// Idées de départ du propriétaire (21/12/2026), importées par `npm run db:import`.
// [nom, critères, étiquettes] : les noms doivent exister dans scripts/defaults.ts.
const R = 'Rapide (-15 min)'
const L = 'Long (+30 min)'

export const IDEAS: [string, string[], string[]][] = [
  ['Tarte au Langres', ['Plat', 'Four', 'Moyen', 'Végétarien', 'Lourd', 'Hiver'], []],
  ['Tarte à la tomate', ['Plat', 'Four', 'Moyen', 'Végétarien', 'Été'], []],
  ['Filet mignon', ['Plat', 'Four', L], []],
  ['Galettes', ['Plat', 'Plaque', R], ['Soir']],
  ['Fajitas', ['Plat', 'Plaque', 'Moyen'], ['Entre amis']],
  ['Tagliatelles courgette oignon rouge feta salade (citron vinaigre)', ['Plat', 'Plaque', 'Moyen', 'Végétarien', 'Été'], []],
  ['Gaufres', ['Dessert', 'Moyen', 'Végétarien'], []],
  ['Magret sauce au bleu', ['Plat', 'Plaque', 'Moyen', 'Lourd', 'Hiver'], ['Entre amis']],
  ['Œuf cocotte', ['Entrée', 'Four', R, 'Végétarien', 'Sans gluten'], []],
  ['Gougères', ['Apéro', 'Four', 'Moyen', 'Végétarien'], ['Entre amis', 'Fête']],
  ['Gyoza', ['Apéro', 'Entrée', 'Plaque', L], []],
  ['Risotto', ['Plat', 'Plaque', 'Moyen', 'Sans gluten'], []],
  ['Pâtes maison', ['Plat', L], []],
  ['Fondue', ['Plat', 'Lourd', 'Hiver'], ['Soir', 'Entre amis']],
  ['Poke bowl', ['Plat', 'Moyen', 'Léger', 'Été'], []],
  ['Bo bun', ['Plat', 'Plaque', 'Moyen', 'Léger', 'Été'], []],
  ['Wraps', ['Plat', R], ['Soir']],
  ['Quiche', ['Plat', 'Four', 'Moyen'], []],
  ['Tarte', ['Four'], []],
  ['Pavé de bœuf beurre persillé', ['Plat', 'Plaque', R, 'Sans gluten'], []],
  ['Polenta', ['Plat', 'Plaque', 'Moyen', 'Végétarien', 'Sans gluten'], []],
  ['Bibimbap', ['Plat', 'Plaque', 'Moyen'], []],
  ['Tarte poireaux chèvre', ['Plat', 'Four', 'Moyen', 'Végétarien', 'Automne', 'Hiver'], []],
  ['Plat Marion courgette poulet', ['Plat', 'Été'], []],
  ['Sushi', ['Plat', L, 'Léger'], ['Entre amis']],
  ['Ravioles', ['Plat', R, 'Végétarien'], []],
  ['Courgettes feta', ['Plat', 'Four', 'Végétarien', 'Léger', 'Été', 'Sans gluten'], []],
]
