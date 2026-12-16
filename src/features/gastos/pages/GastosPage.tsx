import { useMemo, useState, type FormEvent } from "react"
import { Clock3, Loader2, Plus, Trash2, Wallet } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useEventos } from "@/features/eventos/hooks/useEventos"
import { Dato, Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, campoClass, panelClass, pildora, textoNaranja } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFecha, mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useAgregarGasto, useBorrarGasto, useGastos, type GastoVista } from "../hooks/useGastos"

const SUGERENCIAS = ["Impresor", "Cajero", "Transporte", "Comida"]

export default function GastosPage() {
  const usuarioId = useSesionStore((s) => s.perfil!.id)
  const lugarActivo = useLugarActivo()
  const { data: eventos = [], isLoading: cargandoEventos } = useEventos(lugarActivo)
  const [elegido, setElegido] = useState<string | null>(null)
  const evento = useMemo(
    () => eventos.find((e) => e.id === elegido) ?? eventos.find((e) => !e.cerrado) ?? eventos[0] ?? null,
    [eventos, elegido],
  )

  const { gastos, total, isLoading } = useGastos(evento?.id ?? null)
  const agregar = useAgregarGasto()
  const borrar = useBorrarGasto()
  const [concepto, setConcepto] = useState("")
  const [monto, setMonto] = useState("")
  const [aBorrar, setABorrar] = useState<GastoVista | null>(null)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const m = Number(monto)
    if (!evento || !concepto.trim() || !(m > 0)) return
    try {
      await agregar.mutateAsync({ eventoId: evento.id, lugarId: evento.lugar_id, concepto: concepto.trim(), monto: Math.round(m), usuarioId })
      sileo.success({ title: `${concepto.trim()} · ${fmtCRC(m)}`, duration: 1500 })
      setConcepto("")
      setMonto("")
    } catch (err) {
      sileo.error({ title: "No se guardó el gasto", description: mensajeError(err) })
    }
  }

  return (
    <Pagina>
      <PageHeader titulo="Gastos" subtitulo="Por evento" />
      {!cargandoEventos && eventos.length === 0 ? (
        <Vacio icono={<Wallet className="size-6" />} titulo="Primero creá un evento" />
      ) : (
        <>
          <div>
            <Etiqueta htmlFor="evento">Evento</Etiqueta>
            <select id="evento" value={evento?.id ?? ""} onChange={(e) => setElegido(e.target.value)} className={campoClass}>
              {eventos.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.nombre} ({fmtFecha(ev.fecha)}){!lugarActivo && ev.lugares ? ` — ${ev.lugares.nombre}` : ""}
                  {ev.cerrado ? " · cerrado" : ""}
                </option>
              ))}
            </select>
          </div>

          <Panel>
            <form onSubmit={enviar} className="grid gap-3">
              <div>
                <Etiqueta htmlFor="concepto">Concepto</Etiqueta>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SUGERENCIAS.map((s) => (
                    <button key={s} type="button" onClick={() => setConcepto(s)} className={cn(pildora(concepto === s), "border border-border/50 py-1.5")}>
                      {s}
                    </button>
                  ))}
                </div>
                <input id="concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="ej. Transporte" className={campoClass} required />
              </div>
              <div>
                <Etiqueta htmlFor="monto">Monto (₡)</Etiqueta>
                <input
                  id="monto"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))}
                  placeholder="0"
                  className={cn(campoClass, "text-xl font-bold")}
                  required
                />
              </div>
              <button type="submit" className={botonPrimario} disabled={!evento || agregar.isPending || !concepto.trim() || !(Number(monto) > 0)}>
                {agregar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Agregar gasto
              </button>
            </form>
          </Panel>

          <Dato titulo="Total de gastos del evento" valor={fmtCRC(total)} color={textoNaranja} />

          {isLoading && gastos.length === 0 ? (
            <div className={cn(panelClass, "h-24 animate-pulse")} />
          ) : gastos.length === 0 ? (
            <Vacio titulo="Sin gastos en este evento" />
          ) : (
            <ul className={cn(panelClass, "divide-y divide-border/50 overflow-hidden")}>
              {gastos.map((g) => (
                <li key={g.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">{g.concepto}</p>
                    {g.estado !== "subido" && (
                      <p className={cn("flex items-center gap-1 text-xs font-semibold", g.estado === "error" ? "text-red-600" : textoNaranja)}>
                        <Clock3 className="size-3.5" /> {g.estado === "error" ? `Con error: ${g.error ?? ""}` : "Pendiente de subir"}
                      </p>
                    )}
                  </div>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-white">{fmtCRC(g.monto)}</span>
                  {g.estado === "subido" && (
                    <button type="button" onClick={() => setABorrar(g)} aria-label="Borrar gasto" className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ConfirmModal
        open={!!aBorrar}
        onOpenChange={(o) => !o && setABorrar(null)}
        onConfirm={async () => {
          if (!aBorrar) return
          try {
            await borrar.mutateAsync(aBorrar.id)
          } catch (e) {
            sileo.error({ title: "No se pudo borrar", description: mensajeError(e) })
          }
          setABorrar(null)
        }}
        title="¿Borrar este gasto?"
        description={aBorrar ? `${aBorrar.concepto} · ${fmtCRC(aBorrar.monto)}` : undefined}
        confirmText="Borrar"
        variant="destructive"
      />
    </Pagina>
  )
}
