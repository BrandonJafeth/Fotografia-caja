import { useState } from "react"
import { Banknote, Loader2, Minus, Plus, Smartphone, Trash2 } from "lucide-react"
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
import { borrarVentaLocal, corregirVentaSubida, editarVentaLocal, type CambioVenta } from "../services/ventas.service"

const MAX = 500
const nombreMetodo = (m: MetodoPago) => (m === "sinpe" ? "SINPE" : "Efectivo")
const fotos = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`

/**
 * Corregir una venta mal registrada.
 * - Si todavía no subió: se cambia o se borra en este teléfono.
 * - Si ya subió: se manda una corrección (el servidor anula la vieja y guarda la nueva).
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
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const { data: lugares = [] } = useLugares()
  const { data: paquetesTodos = [] } = usePaquetes(venta.lugar_id)
  const lugar = lugares.find((l) => l.id === venta.lugar_id)
  const paquetes = paquetesTodos.filter((p) => p.activo && p.lugar_id === venta.lugar_id)
  const precio = cantidad === venta.cantidad ? venta.total : lugar ? calcularPrecio(lugar, paquetes, cantidad) : null

  const local = venta.estado !== "subida"
  const sinCambios = cantidad === venta.cantidad && metodo === venta.metodo

  const ejecutar = async (cambio: CambioVenta, borrar: boolean) => {
    if (!usuarioId || guardando) return
    setGuardando(true)
    try {
      if (local) {
        const r = borrar ? await borrarVentaLocal(venta.id) : await editarVentaLocal(venta.id, cambio)
        if (r === "subiendo") {
          sileo.warning({ title: "Se está subiendo en este momento", description: "Probá de nuevo en unos segundos." })
          return
        }
        if (r === "no-existe") {
          sileo.warning({ title: "Esa venta ya subió", description: "Abrila otra vez para corregirla." })
          onCerrar()
          return
        }
      } else {
        await corregirVentaSubida({ venta, cambio, motivo: motivo.trim() || null, usuarioId })
      }
      sileo.success({
        title: borrar ? "Venta borrada" : "Venta corregida",
        description: borrar ? undefined : `${fotos(cambio.cantidad)} · ${fmtCRC(cambio.total)} · ${nombreMetodo(cambio.metodo)}`,
        duration: 1800,
      })
      onCerrar()
    } catch (e) {
      sileo.error({ title: "No se pudo corregir", description: mensajeError(e) })
    } finally {
      setGuardando(false)
    }
  }

  const cambiarCantidad = (n: number) => setCantidad(Math.min(MAX, Math.max(1, Math.floor(n) || 1)))

  return (
    <>
      <DialogHeader>
        <DialogTitle>Corregir venta</DialogTitle>
        <DialogDescription>
          {fmtHora(venta.vendida_en)} · antes: {fotos(venta.cantidad)} · {fmtCRC(venta.total)} · {nombreMetodo(venta.metodo)}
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

      {!local && (
        <div>
          <Etiqueta htmlFor="motivo-correccion">¿Qué pasó? (opcional)</Etiqueta>
          <input
            id="motivo-correccion"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="ej. eran 2 fotos, no 3"
            className={campoClass}
          />
        </div>
      )}

      <button
        type="button"
        disabled={sinCambios || precio === null || guardando}
        onClick={() => precio !== null && ejecutar({ cantidad, metodo, total: precio }, false)}
        className="btn-primario flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold"
      >
        {guardando && <Loader2 className="size-4 animate-spin" />}
        {precio === null ? "Faltan los precios del lugar" : `Guardar · ${fmtCRC(precio)}`}
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={onCerrar}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={guardando}
          onClick={() => (confirmarBorrar ? ejecutar({ cantidad: 0, metodo: venta.metodo, total: 0 }, true) : setConfirmarBorrar(true))}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-60",
            confirmarBorrar ? "bg-destructive text-white" : "text-destructive hover:bg-destructive/10",
          )}
        >
          <Trash2 className="size-4" /> {confirmarBorrar ? "Sí, borrarla" : "Borrar venta"}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        {local
          ? "Todavía no subió: el cambio queda solo en este teléfono hasta que haya señal."
          : "Ya subió: la venta vieja queda anulada con el motivo y se guarda la correcta. Sirve sin señal."}
      </p>
    </>
  )
}
