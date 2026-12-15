import { defineConfig, loadEnv } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig(({ mode }) => {
  const { CF_PAGES_URL } = loadEnv(mode, '.', 'CF_PAGES_URL')
  const image = '/devshop-share.png'
  return {
    plugins: [
      svelte(),
      {
        name: 'share-image',
        transformIndexHtml() {
          const content = CF_PAGES_URL ? new URL(image, CF_PAGES_URL).href : image
          return [{ tag: 'meta', attrs: { property: 'og:image', content }, injectTo: 'head-prepend' }]
        },
      },
    ],
    server: { host: '127.0.0.1' },
  }
})
