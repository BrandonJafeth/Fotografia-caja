import { AlertTriangle, CheckCircle2, Clock3 } from "lucide-react"
import { fmtCRC, fmtHora } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import type { VentaVista } from "../hooks/useVentas"

export function EstadoVentaBadge({ estado, anulada }: { estado: VentaVista["estado"]; anulada?: boolean }) {
  if (anulada)
    return <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[0.7rem] font-bold text-gray-600 dark:bg-white/10 dark:text-white/60">Anulada</span>
  if (estado === "subida")
    return (
      <span className="flex items-center gap-1 text-[0.7rem] font-bold text-[#6FA36A] dark:text-[#A7D878]">
        <CheckCircle2 className="size-3.5" /> Subida
      </span>
    )
  if (estado === "pendiente")
    return (
      <span className="flex items-center gap-1 text-[0.7rem] font-bold text-[#E9A03B] dark:text-[#F0A94A]">
        <Clock3 className="size-3.5" /> Pendiente
      </span>
    )
  return (
    <span className="flex items-center gap-1 text-[0.7rem] font-bold text-red-600 dark:text-red-400">
      <AlertTriangle className="size-3.5" /> Con error
    </span>
  )
}

export function VentaFila({ venta, accion }: { venta: VentaVista; accion?: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-3 px-4 py-3", venta.anulada && "opacity-60")}>
      <div className="w-14 shrink-0 text-sm tabular-nums text-gray-500 dark:text-white/50">{fmtHora(venta.vendida_en)}</div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold text-gray-900 dark:text-white", venta.anulada && "line-through")}>
          {venta.cantidad} {venta.cantidad === 1 ? "foto" : "fotos"} · {fmtCRC(venta.total)}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/50">
          <span className="font-medium uppercase">{venta.metodo === "sinpe" ? "SINPE" : "Efectivo"}</span>
          <EstadoVentaBadge estado={venta.estado} anulada={venta.anulada} />
        </div>
        {venta.anulada && venta.motivo_anulacion && (
          <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-white/50">Motivo: {venta.motivo_anulacion}</p>
        )}
        {venta.estado === "error" && venta.error && <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">{venta.error}</p>}
      </div>
      {accion}
    </li>
  )
}
