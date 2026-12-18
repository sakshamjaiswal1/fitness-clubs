import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const local = (...parts: string[]) => resolve(import.meta.dirname, ...parts)

export default defineConfig(({ mode }) => {
  const id = ['development', 'production'].includes(mode)
    ? 'all-fitness'
    : /^(?:dev|prod)\.([a-z0-9-]+)$/.exec(mode)?.[1]
  if (!id) throw Error('Use dev.<client> or prod.<client>')
  const config = local('../../libs/config/src/clients', id + '.json')
  const client = JSON.parse(readFileSync(config, 'utf8'))
  const theme = local('../../libs/theme/src/clients', id)
  const extraAssets = Object.values((client.extraPhotos ?? {}) as Record<string, { file: string }>).map((p) => p.file)
  const assets = new Set<string>([client.logo, client.icon, client.cover, 'campaign.jpg', ...extraAssets])
  const file = local('../../.env')
  const env = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  const get = (key: string) => process.env[key] || env[key] || ''
  const url = get('VITE_SUPABASE_URL')
  const key = get('VITE_SUPABASE_PUBLISHABLE_KEY')
  if (process.env.VERCEL && (!url || !key)) throw Error('Missing public Supabase configuration for deployment')
  if (!!url !== !!key) throw Error('Incomplete Supabase configuration')
  return {
    envDir: false,
    define: {
      'import.meta.env.VITE_CLUB_SLUG': JSON.stringify(id),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(key),
    },
    build: { outDir: local('../../dist', id), emptyOutDir: true },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'club-brand',
        transformIndexHtml: (html: string) =>
          html
            .replaceAll('CLUB_NAME', client.name)
            .replace('CLUB_ICON', client.icon)
            .replace('CLUB_COVER', client.cover),
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const name = req.url?.split('?')[0].slice(1)
            if (!name || !assets.has(name)) return next()
            res.setHeader(
              'Content-Type',
              name.endsWith('.jpg') || name.endsWith('.jpeg')
                ? 'image/jpeg'
                : name.endsWith('.webp')
                  ? 'image/webp'
                  : name.endsWith('.svg')
                    ? 'image/svg+xml'
                    : 'image/png',
            )
            res.end(readFileSync(resolve(theme, name)))
          })
        },
        generateBundle() {
          for (const fileName of assets)
            this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve(theme, fileName)) })
        },
      },
    ],
    resolve: {
      alias: {
        '@clubs': local('../../libs'),
        '@': local('src'),
        '@modules': local('../../libs/modules/src'),
        '@config': local('../../libs/config/src'),
        '#client': config,
        '#theme-client': resolve(theme, 'brand.css'),
      },
    },
    server: { port: 5180, fs: { allow: [local('.'), local('../../libs'), local('../../node_modules')] } },
  }
})
