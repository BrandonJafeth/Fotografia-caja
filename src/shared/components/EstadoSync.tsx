import { CloudOff, CloudUpload, Loader2, CheckCircle2 } from "lucide-react"
import { sileo } from "sileo"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { panelClass } from "@/shared/components/app/estilos"
import { cn } from "@/shared/utils"

function etiqueta(n: number, ventas: number) {
  if (n === ventas) return `${n} ${n === 1 ? "venta" : "ventas"} por subir`
  return `${n} ${n === 1 ? "operación" : "operaciones"} por subir`
}

/** "N ventas por subir" + botón Sincronizar */
export function EstadoSync({ className }: { className?: string }) {
  const pendientes = useOutboxStore((s) => s.pendientes)
  const sincronizando = useOutboxStore((s) => s.sincronizando)
  const { isOnline } = useNetwork()
  const n = pendientes.length
  const ventas = pendientes.filter((o) => o.tipo === "venta").length

  const sincronizar = async () => {
    if (!navigator.onLine) {
      sileo.warning({ title: "Sin señal", description: "Se sube solo cuando vuelva la conexión.", duration: 2000 })
      return
    }
    const r = await sincronizarAhora()
    if (!r) sileo.warning({ title: "No se pudo conectar", description: "Se reintenta en 30 s.", duration: 2000 })
    else if (r.detenidaPorRed) sileo.warning({ title: "Conexión inestable", description: `Quedan ${r.pendientes} por subir.`, duration: 2000 })
    else if (r.conError > 0) sileo.error({ title: `${r.conError} con error`, description: "El encargado las ve en Ventas.", duration: 3000 })
    else sileo.success({ title: r.subidas ? `${r.subidas} subidas` : "Todo al día", duration: 1500 })
  }

  return (
    <div className={cn(panelClass, "flex items-center justify-between gap-3 px-4 py-3", className)}>
      <div className="flex min-w-0 items-center gap-2 text-sm">
        {!isOnline ? (
          <CloudOff className="size-5 shrink-0 text-[#E9A03B] dark:text-[#F0A94A]" />
        ) : n > 0 ? (
          <CloudUpload className="size-5 shrink-0 text-[#E9A03B] dark:text-[#F0A94A]" />
        ) : (
          <CheckCircle2 className="size-5 shrink-0 text-[#6FA36A] dark:text-[#A7D878]" />
        )}
        <span className="truncate font-medium text-gray-700 dark:text-white/80">
          {n > 0 ? etiqueta(n, ventas) : "Todo subido"}
          {!isOnline && <span className="text-gray-400 dark:text-white/40"> · sin señal</span>}
        </span>
      </div>
      <button
        type="button"
        onClick={sincronizar}
        disabled={sincronizando || n === 0}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#708C3E]/15 px-3 py-2 text-sm font-semibold text-[#5B732E] transition hover:bg-[#708C3E]/25 disabled:opacity-50 dark:bg-[#A7D878]/15 dark:text-[#A7D878]"
      >
        {sincronizando && <Loader2 className="size-4 animate-spin" />}
        Sincronizar
      </button>
    </div>
  )
}
