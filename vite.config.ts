import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'
import { loadSideStories } from './scripts/verify-side-story-media.mjs'

export default defineConfig(() => {
  const root = process.cwd()
  const privatePreview = process.env.VITE_PRIVATE_COMIC_PREVIEW === '1'
  const { stories, privateAssets } = loadSideStories(root, privatePreview)
  const privateDist = path.resolve(root, '.private-comic-preview/dist')

  return {
    base: '/',
    define: { __COMIC_SIDE_STORIES__: JSON.stringify(stories) },
    plugins: [
      ...(process.env.GITHUB_ACTIONS ? [react()] : [inspectAttr(), react()]),
      {
        name: 'comic-preview-media',
        configResolved(config) {
          if (privatePreview && config.command === 'build' && path.resolve(config.root, config.build.outDir) !== privateDist) {
            throw new Error('Private comic builds must write to .private-comic-preview/dist')
          }
        },
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const file = (req.url ?? '').split('?')[0].replace(/^\//, '')
            const bytes = privateAssets.get(file)
            if (!bytes) return next()
            res.setHeader('Content-Type', file.endsWith('.pdf') ? 'application/pdf' : 'image/webp')
            res.setHeader('Cache-Control', 'no-store')
            res.end(bytes)
          })
        },
        generateBundle() {
          for (const [fileName, source] of privateAssets) this.emitFile({ type: 'asset', fileName, source })
        },
      },
    ],
    server: {
      port: 3000,
      // Preserve Vite's default exclusions and deny raw overlay URLs in every mode.
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.private-comic-preview/**'] },
    },
    build: {
      sourcemap: true,
      outDir: privatePreview ? privateDist : 'dist',
    },
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
  }
})
