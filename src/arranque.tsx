import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"
import { ThemeProvider } from "@/shared/components/theme-provider"
import { CACHE_MAX_AGE, queryClient, queryPersister } from "@/shared/lib/queryClient"
import { escucharInstalacion, pedirAlmacenamientoPersistente } from "@/shared/components/pwa/plataforma"
import App from "./App.tsx"

/** Arranca la app (main.tsx revisa antes que estén las variables de entorno). */

// Que el navegador no borre la cola de ventas ni el caché por falta de espacio
void pedirAlmacenamientoPersistente()
// Android/Chrome: guardar el aviso de "Instalar app" para mostrar nuestro botón
escucharInstalacion()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: queryPersister, maxAge: CACHE_MAX_AGE, buster: "fotografia-caja-v1" }}
    >
      <ThemeProvider defaultTheme="dark" storageKey="fotografia-caja-tema">
        <App />
      </ThemeProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
)
