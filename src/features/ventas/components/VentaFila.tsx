import { AlertTriangle, CheckCircle2, Clock3 } from "lucide-react"
import { fmtCRC, fmtHora } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import type { VentaVista } from "../hooks/useVentas"
import { fueCorregida } from "../unirVentas"

export function EstadoVentaBadge({ estado, anulada, corregida }: { estado: VentaVista["estado"]; anulada?: boolean; corregida?: boolean }) {
  if (anulada)
    return (
      <span className="rounded-full bg-secondary px-2 py-0.5 text-[0.7rem] font-bold text-muted-foreground">{corregida ? "Corregida" : "Anulada"}</span>
    )
  if (estado === "subida")
    return (
      <span className="flex items-center gap-1 text-[0.7rem] font-bold text-exito">
        <CheckCircle2 className="size-3.5" /> Subida
      </span>
    )
  if (estado === "pendiente")
    return (
      <span className="flex items-center gap-1 text-[0.7rem] font-bold text-aviso">
        <Clock3 className="size-3.5" /> Pendiente
      </span>
    )
  return (
    <span className="flex items-center gap-1 text-[0.7rem] font-bold text-destructive">
      <AlertTriangle className="size-3.5" /> Con error
    </span>
  )
}

/** `accionAbajo`: en el teléfono los botones van en su propia línea (si son más de uno o largos). */
export function VentaFila({ venta, accion, accionAbajo, vendedor }: { venta: VentaVista; accion?: React.ReactNode; accionAbajo?: boolean; vendedor?: string }) {
  return (
    <li className={cn("flex items-center gap-x-3 px-4 py-3", accionAbajo && "flex-wrap sm:flex-nowrap", venta.anulada && "apagado")}>
      <div className="w-[4.4rem] shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground sm:w-[5.25rem] sm:text-sm">{fmtHora(venta.vendida_en)}</div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold text-foreground", venta.anulada && "line-through")}>
          {venta.cantidad} {venta.cantidad === 1 ? "foto" : "fotos"} · {fmtCRC(venta.total)}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium uppercase">{venta.metodo === "sinpe" ? "SINPE" : "Efectivo"}</span>
          <EstadoVentaBadge estado={venta.estado} anulada={venta.anulada} corregida={fueCorregida(venta)} />
        </div>
        {vendedor && <p className="mt-0.5 break-words text-sm text-muted-foreground">Vendió {vendedor}</p>}
        {venta.anulada && venta.motivo_anulacion && (
          <p className="mt-0.5 break-words text-xs text-muted-foreground">
            {fueCorregida(venta) ? "Ya no cuenta: vale la de arriba · " : "Motivo: "}
            {venta.motivo_anulacion}
          </p>
        )}
        {venta.estado === "error" && venta.error && <p className="mt-0.5 text-xs text-destructive">{venta.error}</p>}
      </div>
      {accionAbajo && accion ? <div className="-mb-1.5 flex w-full justify-end sm:mb-0 sm:w-auto">{accion}</div> : accion}
    </li>
  )
}
