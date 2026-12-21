import { expect, test } from 'vitest'
import { parseShare } from './share'

test('partage : url et titre', () => {
  expect(parseShare({ title: 'Lasagnes', url: 'https://ex.fr/l' })).toEqual({ name: 'Lasagnes', origin: 'https://ex.fr/l' })
})
test('partage : URL cachée dans le texte (Instagram, Chrome…)', () => {
  expect(parseShare({ text: 'Super recette https://instagram.com/p/abc' })).toEqual({ name: 'Super recette', origin: 'https://instagram.com/p/abc' })
  expect(parseShare({ title: '', text: 'https://ex.fr/x', url: '' })).toEqual({ name: '', origin: 'https://ex.fr/x' })
})
test('partage : titre réduit au nom du site (Cookomix) → texte, sinon adresse', () => {
  const url = 'https://www.cookomix.com/recettes/curry-de-boeuf-thermomix/'
  expect(parseShare({ title: 'Cookomix', url }).name).toBe('Curry de boeuf')
  expect(parseShare({ title: 'Cookomix', text: `Curry de boeuf au Thermomix ${url}` }).name).toBe('Curry de boeuf')
  expect(parseShare({ title: 'Curry de boeuf au Thermomix - Cookomix', url })).toEqual({ name: 'Curry de boeuf', origin: url })
  expect(parseShare({ title: 'Cookomix', text: url })).toEqual({ name: 'Curry de boeuf', origin: url })
})
test('partage : adresse sans nom lisible', () => {
  expect(parseShare({ title: 'Marmiton', url: 'https://www.marmiton.org/' }).name).toBe('')
  expect(parseShare({ title: 'Tarte | Marmiton', url: 'https://www.marmiton.org/recettes/x' }).name).toBe('Tarte')
})
