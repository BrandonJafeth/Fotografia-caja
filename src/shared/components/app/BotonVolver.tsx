import { ChevronLeft } from "lucide-react"
import { useNavigate, useSearchParams } from "react-router-dom"

const ORIGENES: Record<string, [string, string]> = {
  reporte: ["Volver al reporte", "/app/reportes"],
  eventos: ["Volver a eventos", "/app/eventos"],
  resumen: ["Volver al resumen", "/app/panel"],
}

/**
 * Sale solo si se llegó desde otra pantalla (?de=reporte). En la app instalada
 * del iPhone no hay botón de atrás, así que la vuelta tiene que estar a la vista.
 */
export function BotonVolver() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const origen = ORIGENES[params.get("de") ?? ""]
  if (!origen) return null
  const [texto, ruta] = origen
  const volver = () => {
    const hayAtras = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
    if (hayAtras) navigate(-1)
    else navigate(ruta, { replace: true })
  }
  return (
    <button
      type="button"
      onClick={volver}
      className="-mb-2 -ml-2 flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 text-base font-semibold text-acento hover:bg-accent"
    >
      <ChevronLeft className="size-5" /> {texto}
    </button>
  )
}
