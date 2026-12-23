import { useState } from "react"
import { Ban, Banknote, Loader2, Minus, Plus, Smartphone } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares, usePaquetes } from "@/features/lugares/hooks/useLugares"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { Etiqueta } from "@/shared/components/app/Panel"
import { botonSecundario, campoClass } from "@/shared/components/app/estilos"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { fmtCRC, fmtHora, mensajeError } from "@/shared/lib/formato"
import type { MetodoPago } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import type { VentaVista } from "../unirVentas"
import { corregirVenta, type CambioVenta } from "../services/ventas.service"

const MAX = 500
const nombreMetodo = (m: MetodoPago) => (m === "sinpe" ? "SINPE" : "Efectivo")
const fotos = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`

/**
 * Corregir o anular una venta mal registrada. Nunca se borra: la vieja queda anulada con el
 * motivo y, si se corrige, se guarda una nueva. Va por la cola (sirve sin señal); si la venta
 * todavía no subió, sube primero y después se anula.
 */
export function CorregirVenta({ venta, onCerrar }: { venta: VentaVista | null; onCerrar: () => void }) {
  return (
    <Dialog open={!!venta} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-3xl">
        {venta && <Formulario key={venta.id} venta={venta} onCerrar={onCerrar} />}
      </DialogContent>
    </Dialog>
  )
}

function Formulario({ venta, onCerrar }: { venta: VentaVista; onCerrar: () => void }) {
  const usuarioId = useSesionStore((s) => s.perfil?.id ?? null)
  const [cantidad, setCantidad] = useState(venta.cantidad)
  const [metodo, setMetodo] = useState<MetodoPago>(venta.metodo)
  const [motivo, setMotivo] = useState("")
  // Anulada = el super admin la vuelve a poner (crea la correcta; la anulada queda en el registro)
  const recuperar = venta.anulada
  const [confirmarAnular, setConfirmarAnular] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const { data: lugares = [] } = useLugares()
  const { data: paquetesTodos = [] } = usePaquetes(venta.lugar_id)
  const lugarSesion = useSesionStore((s) => s.lugar)
  // sin la lista (ej. sin señal), el lugar guardado en la sesión sirve para calcular el precio
  const lugar = lugares.find((l) => l.id === venta.lugar_id) ?? (lugarSesion?.id === venta.lugar_id ? lugarSesion : undefined)
  const paquetes = paquetesTodos.filter((p) => p.activo && p.lugar_id === venta.lugar_id)
  const precio = cantidad === venta.cantidad ? venta.total : lugar ? calcularPrecio(lugar, paquetes, cantidad) : null

  const motivoLimpio = motivo.trim()
  const sinCambios = !recuperar && cantidad === venta.cantidad && metodo === venta.metodo

  const ejecutar = async (cambio: CambioVenta) => {
    if (!usuarioId || guardando) return
    const anular = cambio.cantidad === 0
    setGuardando(true)
    try {
      await corregirVenta({ venta, cambio, motivo: motivoLimpio || null, usuarioId })
      sileo.success({
        title: anular ? "Venta anulada" : recuperar ? "Venta puesta de nuevo" : "Venta corregida",
        description: anular ? "Queda en el registro con el motivo." : `${fotos(cambio.cantidad)} · ${fmtCRC(cambio.total)} · ${nombreMetodo(cambio.metodo)}`,
        duration: 1800,
      })
      onCerrar()
    } catch (e) {
      sileo.error({ title: anular ? "No se pudo anular" : "No se pudo corregir", description: mensajeError(e) })
    } finally {
      setGuardando(false)
    }
  }

  const cambiarCantidad = (n: number) => setCantidad(Math.min(MAX, Math.max(1, Math.floor(n) || 1)))

  return (
    <>
      <DialogHeader>
        <DialogTitle>{recuperar ? "Volver a poner esta venta" : "Corregir venta"}</DialogTitle>
        <DialogDescription>
          {fmtHora(venta.vendida_en)} · {recuperar ? "estaba anulada: " : "ahora dice: "}{fotos(venta.cantidad)} · {fmtCRC(venta.total)} · {nombreMetodo(venta.metodo)}
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-2.5">
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad - 1)}
          disabled={cantidad <= 1}
          aria-label="Una foto menos"
          className="flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition active:scale-95 disabled:opacity-40"
        >
          <Minus className="size-6" />
        </button>
        <div className="flex flex-col items-center">
          <input
            aria-label="Cantidad de fotos"
            inputMode="numeric"
            pattern="[0-9]*"
            value={cantidad}
            onChange={(e) => cambiarCantidad(Number(e.target.value.replace(/\D/g, "")))}
            onFocus={(e) => e.target.select()}
            className="titular cifra w-24 bg-transparent text-center text-4xl text-foreground outline-none"
          />
          <span className="text-xs text-muted-foreground">{cantidad === 1 ? "foto" : "fotos"}</span>
        </div>
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad + 1)}
          disabled={cantidad >= MAX}
          aria-label="Una foto más"
          className="flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition active:scale-95 disabled:opacity-40"
        >
          <Plus className="size-6" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["efectivo", "Efectivo", Banknote],
            ["sinpe", "SINPE", Smartphone],
          ] as [MetodoPago, string, typeof Banknote][]
        ).map(([valor, texto, Icono]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setMetodo(valor)}
            aria-pressed={metodo === valor}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition active:scale-95",
              metodo === valor
                ? "border-primary bg-primary/12 text-acento ring-1 ring-inset ring-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icono className="size-4" /> {texto}
          </button>
        ))}
      </div>

      <div>
        <Etiqueta htmlFor="motivo-correccion">¿Qué pasó?</Etiqueta>
        <input
          id="motivo-correccion"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="ej. eran 2 fotos, no 3 · se registró dos veces"
          className={campoClass}
        />
        <p className="mt-1 text-xs text-muted-foreground">{recuperar ? "Opcional." : "Opcional para corregir; obligatorio para anular."}</p>
      </div>

      <button
        type="button"
        disabled={sinCambios || precio === null || guardando}
        onClick={() => precio !== null && ejecutar({ cantidad, metodo, total: precio })}
        className="btn-primario flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold"
      >
        {guardando && <Loader2 className="size-4 animate-spin" />}
        {precio === null ? "Faltan los precios del lugar" : `${recuperar ? "Volver a ponerla" : "Guardar corrección"} · ${fmtCRC(precio)}`}
      </button>

      <div className={cn("grid gap-2", !recuperar && "grid-cols-2")}>
        <button type="button" className={botonSecundario} onClick={onCerrar}>
          Cancelar
        </button>
        {!recuperar && (
          <button
            type="button"
            disabled={guardando || !motivoLimpio}
            onClick={() => (confirmarAnular ? ejecutar({ cantidad: 0, metodo: venta.metodo, total: 0 }) : setConfirmarAnular(true))}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50",
              confirmarAnular ? "bg-destructive text-primary-foreground" : "text-destructive hover:bg-destructive/10",
            )}
          >
            <Ban className="size-4" /> {confirmarAnular ? "Sí, anularla" : "Anular venta"}
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Nada se borra: la venta queda en el registro como anulada, con el motivo y quién lo hizo. Al corregir se guarda una nueva
        con lo correcto. Funciona sin señal.
      </p>
    </>
  )
}
