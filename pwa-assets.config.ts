import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config"

// Genera public/pwa-64x64.png, pwa-192x192.png, pwa-512x512.png,
// maskable-icon-512x512.png, apple-touch-icon-180x180.png y favicon.ico
export default defineConfig({
  headLinkOptions: { preset: "2023" },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, padding: 0.1, resizeOptions: { background: "#3F521F" } },
    apple: { ...minimal2023Preset.apple, padding: 0.1, resizeOptions: { background: "#3F521F" } },
  },
  images: ["public/logo.svg"],
})
