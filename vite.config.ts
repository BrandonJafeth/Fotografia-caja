import { defineConfig } from "vite"
import react from "@vitejs/plugin-react-swc"
import tailwindcss from "@tailwindcss/vite"
import { VitePWA } from "vite-plugin-pwa"
import path from "path"

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.ico", "apple-touch-icon-180x180.png", "marca/*"],
      manifest: {
        name: "Fotografía Caja — Photographic Chaguí",
        short_name: "Foto Caja",
        description: "Venta de fotos impresas en eventos, con o sin señal.",
        lang: "es-CR",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        theme_color: "#111111",
        background_color: "#111111",
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell completo en caché para abrir sin señal
        globPatterns: ["**/*.{js,css,html,svg,png,webp,ico,woff2,ttf}"],
        // Solo letras latinas de las fuentes; las demás no se usan
        // y los extras de jsPDF (html a PDF) que el reporte no usa
        globIgnores: ["**/*-cyrillic*", "**/*-vietnamese*", "**/*-greek*", "**/html2canvas*", "**/purify.es*", "**/index.es-*"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          supabase: ["@supabase/supabase-js"],
          radix: ["radix-ui"],
          query: ["@tanstack/react-query", "@tanstack/react-query-persist-client", "@tanstack/query-async-storage-persister", "idb-keyval"],
        },
      },
    },
  },
})
