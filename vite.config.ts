import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/**
 * Adds a <meta> CSP at build time that names the exact Supabase origin from the
 * env var. vercel.json cannot read env vars, so its header allows *.supabase.co;
 * browsers enforce both, which leaves only this project's origin reachable.
 */
function cspMeta(supabaseUrl: string | undefined): Plugin {
  return {
    name: 'bk-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
        )
        const origin = supabaseUrl ? new URL(supabaseUrl).origin : ''
        const csp = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          `img-src 'self' data: blob: ${origin}`,
          "font-src 'self'",
          `connect-src 'self' ${origin}`,
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ]
          .map((d) => d.trim())
          .join('; ')
        return html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
        )
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  return {
    define: { __APP_VERSION__: JSON.stringify(version) },
    plugins: [
      react(),
      tailwindcss(),
      cspMeta(env.VITE_SUPABASE_URL),
      VitePWA({
        // A new version waits for the owner: src/lib/pwa.ts registers and asks.
        registerType: 'prompt',
        injectRegister: false,
        manifest: {
          id: '/',
          name: 'Bkodyssey',
          short_name: 'Bkodyssey',
          description: 'Client management for Bkodyssey',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#FAF8F3',
          theme_color: '#FAF8F3',
          icons: [
            { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          // Long-press on the icon (Android).
          shortcuts: [
            { name: 'New project', url: '/projects/new', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
            { name: 'Reminders', url: '/reminders', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
          ],
        },
        // App shell only: build output is precached, Supabase responses never are.
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
          // Export libraries are fetched only when a file is made (the last three are
          // optional parts of jsPDF that are never used).
          globIgnores: ['**/{pdf,xlsx,jspdf.es.min,html2canvas,purify.es,index.es}-*.js', '**/report-logo-*', '**/Archivo-{Regular,SemiBold}-*'],
          navigateFallback: '/index.html',
        },
      }),
    ],
    build: {
      assetsInlineLimit: 0,
      sourcemap: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|cookie|set-cookie-parser)[\\/]/ },
              { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/ },
              { name: 'vendor-radix', test: /node_modules[\\/](radix-ui|@radix-ui|@floating-ui|react-remove-scroll|aria-hidden)[\\/]/ },
              { name: 'vendor-query', test: /node_modules[\\/]@tanstack[\\/]/ },
              { name: 'vendor-dates', test: /node_modules[\\/]date-fns[\\/]/ },
            ],
          },
        },
      },
    },
    test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts'], environment: 'node' },
  }
})
