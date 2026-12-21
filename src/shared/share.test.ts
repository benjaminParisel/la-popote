import { expect, test } from 'vitest'
import { parseShare } from './share'

test('partage : url et titre', () => {
  expect(parseShare({ title: 'Lasagnes', url: 'https://ex.fr/l' })).toEqual({ name: 'Lasagnes', origin: 'https://ex.fr/l' })
})
test('partage : URL cachée dans le texte (Instagram, Chrome…)', () => {
  expect(parseShare({ text: 'Super recette https://instagram.com/p/abc' })).toEqual({ name: 'Super recette', origin: 'https://instagram.com/p/abc' })
  expect(parseShare({ title: '', text: 'https://ex.fr/x', url: '' })).toEqual({ name: '', origin: 'https://ex.fr/x' })
})
