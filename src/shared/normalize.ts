/** Minuscules, sans accents ni espaces superflus : « Crème  Brûlée » → « creme brulee ». */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Nom réduit à ses lettres et chiffres, pour reconnaître un critère ou une étiquette précis
 * malgré un emoji ou de la ponctuation ajoutés par l'utilisateur : « 🍝 Plat » → « plat ».
 */
export const bare = (s: string): string =>
  normalize(s)
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
