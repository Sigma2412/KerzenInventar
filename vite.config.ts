/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages liefert die App unter /<repo-name>/ aus. Der Workflow setzt BASE_PATH
// passend zum Repository-Namen, damit auch Forks mit anderem Namen funktionieren.
// Lokal (yarn dev / yarn preview) läuft die App unter "/".
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  // Wird im Menü angezeigt, damit erkennbar ist, ob ein Gerät die neueste Version hat
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: {
    // Visual Studio sperrt Dateien in .vs, das Überwachen führt dort zu EBUSY-Meldungen
    watch: { ignored: ['**/.vs/**'] },
  },
  plugins: [
    svelte(),
    VitePWA({
      // Neue Versionen werden nicht automatisch geladen, sondern per Hinweis angeboten,
      // damit nicht mitten in einer Eingabe neu geladen wird.
      registerType: 'prompt',
      injectRegister: false,
      // Icons (Favicon, Android, iOS) werden beim Build aus dieser SVG erzeugt.
      pwaAssets: {
        image: 'public/icon.svg',
        preset: 'minimal-2023',
        overrideManifestIcons: true,
      },
      manifest: {
        name: 'KerzenInventar',
        short_name: 'Inventar',
        description: 'Privates Inventar mit Offline-Nutzung und Sync über Google Drive',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbf7f1',
        theme_color: '#7a4a1f',
      },
      workbox: {
        // Das Manifest fügt das Plugin selbst hinzu, daher nicht in der Liste.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
