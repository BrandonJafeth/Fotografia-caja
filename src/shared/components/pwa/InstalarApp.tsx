import { useState, useSyncExternalStore } from "react"
import { Download, EllipsisVertical, PlusSquare, Share, X } from "lucide-react"
import { cn } from "@/shared/utils"
import { esAndroid, esIOS, esSafariIOS, esStandalone, hayInstalador, instalarApp, suscribirInstalacion } from "./plataforma"

const CLAVE = "fotografia-caja-aviso-instalar"

/**
 * Aviso para instalar la app (PWA):
 * - Android/Chrome: botón que abre el instalador nativo, o el camino por el menú ⋮.
 * - iPhone: Safari → Compartir → Agregar a pantalla de inicio.
 * No aparece si ya está instalada.
 */
export function InstalarApp({ variante = "tarjeta" }: { variante?: "tarjeta" | "login" }) {
  const [oculto, setOculto] = useState(() => sessionStorage.getItem(CLAVE) === "1")
  const conInstalador = useSyncExternalStore(suscribirInstalacion, hayInstalador, () => false)

  const ios = esIOS()
  const android = esAndroid()
  if (oculto || esStandalone() || (!ios && !android && !conInstalador)) return null

  const cerrar = () => {
    sessionStorage.setItem(CLAVE, "1")
    setOculto(true)
  }

  const titulo = ios ? "Instalá la app en este iPhone" : "Instalá la app en este teléfono"

  return (
    <aside
      aria-label="Instalar la app"
      className={cn(
        "relative rounded-2xl border p-4 text-left",
        variante === "login" ? "border-primary/30 bg-card text-foreground" : "border-primary/40 bg-card text-foreground",
      )}
    >
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar aviso"
        className="absolute right-1.5 top-1.5 rounded-full p-2 text-muted-foreground transition hover:text-foreground"
      >
        <X className="size-4" />
      </button>
      <p className="pr-8 text-sm font-semibold">{titulo}</p>

      {conInstalador ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">Abre sola, a pantalla completa, y funciona sin señal.</p>
          <button
            type="button"
            onClick={() => void instalarApp()}
            className="btn-primario mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <Download className="size-4" /> Instalar app
          </button>
        </>
      ) : ios ? (
        <ol className="mt-2 space-y-1.5 text-sm">
          {!esSafariIOS() && <li>1. Abrí esta página en <b>Safari</b></li>}
          <li className="flex items-center gap-1.5">
            {esSafariIOS() ? "1." : "2."} Tocá <Share className="inline size-4 text-acento" /> <b>Compartir</b>
          </li>
          <li className="flex items-center gap-1.5">
            {esSafariIOS() ? "2." : "3."} Elegí <PlusSquare className="inline size-4 text-acento" /> <b>Agregar a pantalla de inicio</b>
          </li>
        </ol>
      ) : (
        <ol className="mt-2 space-y-1.5 text-sm">
          <li>1. Abrí esta página en <b>Chrome</b></li>
          <li className="flex items-center gap-1.5">
            2. Tocá el menú <EllipsisVertical className="inline size-4 text-acento" /> arriba a la derecha
          </li>
          <li>
            3. Elegí <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>
          </li>
        </ol>
      )}

      {ios ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Al abrirla desde el ícono, entrá otra vez con tu usuario y PIN: el iPhone no pasa la sesión de Safari a la app. Si tenés ventas sin subir, subilas
          antes. Sin instalarla, el iPhone puede borrar las ventas guardadas sin señal si la página no se abre por unos días.
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          ¿Se queda en “Instalando…”? Revisá que Chrome tenga permiso de crear accesos directos (Ajustes → Apps → Chrome → Permisos) y que Play Store
          esté al día.
        </p>
      )}
    </aside>
  )
}
