import { useState } from "react"
import { Share, PlusSquare, X } from "lucide-react"
import { esIOS, esStandalone } from "./plataforma"

const CLAVE = "fotografia-caja-aviso-instalar"

/** Aviso para instalar la PWA en iPhone (Safari → Compartir → Agregar a pantalla de inicio). */
export function InstalarIphone({ variante = "tarjeta" }: { variante?: "tarjeta" | "login" }) {
  const [oculto, setOculto] = useState(() => sessionStorage.getItem(CLAVE) === "1")
  if (oculto || !esIOS() || esStandalone()) return null

  const cerrar = () => {
    sessionStorage.setItem(CLAVE, "1")
    setOculto(true)
  }

  return (
    <div
      className={
        variante === "login"
          ? "relative rounded-2xl border border-white/30 bg-white/85 p-4 text-left text-[#33361D] shadow-lg"
          : "relative rounded-2xl border border-[#E9A03B]/40 bg-[#E9A03B]/10 p-4 text-left text-gray-800 dark:text-white"
      }
    >
      <button type="button" onClick={cerrar} aria-label="Cerrar aviso" className="absolute right-2 top-2 rounded-full p-1.5 opacity-60 hover:opacity-100">
        <X className="size-4" />
      </button>
      <p className="pr-6 text-sm font-bold">Instalá la app en este iPhone</p>
      <ol className="mt-2 space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          1. Abrí esta página en <b>Safari</b>
        </li>
        <li className="flex items-center gap-2">
          2. Tocá <Share className="inline size-4" /> <b>Compartir</b>
        </li>
        <li className="flex items-center gap-2">
          3. Elegí <PlusSquare className="inline size-4" /> <b>Agregar a pantalla de inicio</b>
        </li>
      </ol>
      <p className="mt-2 text-xs opacity-75">
        Sin instalarla, iOS puede borrar las ventas guardadas sin señal si no se abre la página por unos días.
      </p>
    </div>
  )
}
