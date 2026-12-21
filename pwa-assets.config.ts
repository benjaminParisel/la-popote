import { defineConfig, minimal2023Preset as p } from '@vite-pwa/assets-generator/config'

// Le SVG source a déjà un fond moutarde plein et un dessin centré dans la zone de sécurité :
// pas de marge ajoutée, y compris pour l'icône « maskable ».
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...p,
    transparent: { ...p.transparent, padding: 0 },
    maskable: { ...p.maskable, padding: 0, resizeOptions: { background: '#E8B523' } },
    apple: { ...p.apple, padding: 0, resizeOptions: { background: '#E8B523' } },
  },
  images: ['public/favicon.svg'],
})
