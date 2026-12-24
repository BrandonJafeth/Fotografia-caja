import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Ban, ListChecks, Loader2 } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useRolMenu } from "@/features/auth/store/useSesionStore"
import { useTurnosConElegido } from "@/features/eventos/hooks/useEventos"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { BotonVolver } from "@/shared/components/app/BotonVolver"
import { Dato, Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonSecundario, campoClass, panelClass } from "@/shared/components/app/estilos"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useAnularVenta, useVentasTurno, type VentaVista } from "../hooks/useVentas"
import { VentaFila } from "../components/VentaFila"
import { BotonCorregir } from "../components/BotonCorregir"
import { CorregirVenta } from "../components/CorregirVenta"
import { corregibleDeAnulada, sePuedeCorregir } from "../unirVentas"
import { OperacionesConError } from "../components/OperacionesConError"
import { SelectorTurno } from "@/features/eventos/components/SelectorTurno"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { porSubirPorTurno } from "@/features/caja/cajaCerrada"
import { useNombres } from "@/features/accesos/hooks/useAccesos"
import { HistorialCambios } from "../components/HistorialCambios"
import { ParaRevisar } from "../components/ParaRevisar"
import { VentasRechazadas } from "../components/VentasRechazadas"
import { VendidoPorPersona } from "../components/VendidoPorPersona"
import { CierresTurno } from "@/features/caja/components/CierresTurno"

/** Super admin: corregir otra vez una ya corregida, o volver a poner una anulada por error. */
function CorregirAnulada({ venta, ventas, onElegir }: { venta: VentaVista; ventas: VentaVista[]; onElegir: (v: VentaVista) => void }) {
  const destino = corregibleDeAnulada(venta, ventas)
  if (!destino) return null
  return <BotonCorregir texto={destino.anulada ? "Volver a poner" : "Corregir otra vez"} onClick={() => onElegir(destino)} />
}

export default function VentasPage() {
  const lugarActivo = useLugarActivo()
  const esSuper = useRolMenu() === "super_admin"
  // ?turno=… viene de Eventos (tocar un turno abre sus ventas)
  const [params] = useSearchParams()
  const [elegido, setElegido] = useState<string | null>(() => params.get("turno"))
  const { turnos, isLoading: cargandoTurnos } = useTurnosConElegido(lugarActivo, elegido)
  const turnoId = useMemo(() => {
    if (cargandoTurnos) return null
    if (elegido && turnos.some((t) => t.id === elegido)) return elegido
    return (turnos.find((t) => t.estado === "abierto") ?? turnos[0])?.id ?? null
  }, [elegido, turnos, cargandoTurnos])

  const { ventas, totales, isLoading } = useVentasTurno(turnoId)
  const turno = turnos.find((t) => t.id === turnoId)
  const pagosSinpe = ventas.filter((v) => !v.anulada && v.metodo === "sinpe" && v.estado !== "error").length
  const lista = useDeAPoco(ventas, turnoId)
  const nombre = useNombres(ventas.map((v) => v.cajero_id))
  const [anulando, setAnulando] = useState<VentaVista | null>(null)
  const [corrigiendo, setCorrigiendo] = useState<VentaVista | null>(null)
  const [motivo, setMotivo] = useState("")
  const anular = useAnularVenta()

  const confirmarAnular = async () => {
    if (!anulando || !motivo.trim()) return
    try {
      await anular.mutateAsync({ id: anulando.id, motivo: motivo.trim() })
      sileo.success({ title: "Venta anulada", duration: 1500 })
      setAnulando(null)
      setMotivo("")
    } catch (e) {
      sileo.error({ title: "No se pudo anular", description: mensajeError(e) })
    }
  }

  return (
    <Pagina>
      <BotonVolver />
      <PageHeader
        titulo="Ventas"
        ayuda={
          esSuper
            ? "Elegí el turno y ves quién hizo cada venta. Si vos tenés la plata, cerrá la caja aquí. Corregir cambia las fotos o la forma de pago, las veces que haga falta. Si una se anuló por error, tocá Volver a poner. Nada se borra."
            : "Todas las ventas de un turno y quién las hizo. Si vos tenés la plata, cerrá la caja aquí. Corregir cambia las fotos o la forma de pago; Anular la deja sin efecto y pide un motivo. Nada se borra: siempre queda el registro."
        }
      />
      <OperacionesConError />

      {!cargandoTurnos && turnos.length === 0 ? (
        <Vacio icono={<ListChecks className="size-6" />} titulo="Todavía no hay turnos" texto="Creá un evento y un turno en Eventos." />
      ) : (
        <>
          <SelectorTurno turnos={turnos} valor={turnoId} onCambio={setElegido} mostrarLugar={!lugarActivo} />
          {turnoId && <VentasRechazadas turnoId={turnoId} />}
          <div data-tour="totales" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Dato titulo="Ventas" valor={totales.ventas} />
            <Dato titulo="Fotos" valor={totales.fotos} />
            <div className="col-span-2 sm:col-span-1">
              <Dato titulo="Total del turno" valor={fmtCRC(totales.total)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Dato titulo="Efectivo" valor={fmtCRC(totales.efectivo)} pequeño />
            <Dato titulo="SINPE" valor={fmtCRC(totales.sinpe)} pequeño />
          </div>
          {pagosSinpe > 0 && (
            <p className="-mt-1 text-sm text-muted-foreground">
              Compará con el banco: {pagosSinpe === 1 ? "tiene que haber llegado 1 SINPE" : `tienen que haber llegado ${pagosSinpe} SINPE`} por {fmtCRC(totales.sinpe)}.
            </p>
          )}
          <EstadoSync />
          {turno && !isLoading && <ParaRevisar turno={turno} turnos={turnos} ventas={ventas} fotos={totales.fotos} nombre={nombre} />}
          {turnoId && <CierresTurno turnoId={turnoId} hayVentas={totales.ventas > 0} porSubir={porSubirPorTurno(ventas).get(turnoId) ?? 0} />}
          <VendidoPorPersona ventas={ventas} nombre={nombre} />

          {isLoading && ventas.length === 0 ? (
            <div className={cn(panelClass, "h-40 animate-pulse")} />
          ) : ventas.length === 0 ? (
            <Vacio titulo="Sin ventas en este turno" />
          ) : (
            <ul data-tour="lista-ventas" className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
              {lista.visibles.map((v) => (
                <VentaFila
                  key={v.id}
                  venta={v}
                  vendedor={nombre(v.cajero_id)}
                  accionAbajo
                  accion={
                    sePuedeCorregir(v) ? (
                      <div className="flex shrink-0 items-center">
                        <BotonCorregir onClick={() => setCorrigiendo(v)} />
                        {v.estado === "subida" && (
                          <button
                            type="button"
                            onClick={() => setAnulando(v)}
                            className="flex items-center gap-1 rounded-xl min-h-11 px-2.5 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10"
                          >
                            <Ban className="size-4" /> Anular
                          </button>
                        )}
                      </div>
                    ) : esSuper ? (
                      <CorregirAnulada venta={v} ventas={ventas} onElegir={setCorrigiendo} />
                    ) : null
                  }
                />
              ))}
            </ul>
          )}
          <VerMas quedan={lista.quedan} onClick={lista.verMas} />
          {esSuper && turno && <HistorialCambios turnoId={turno.id} eventoId={turno.evento_id} />}
        </>
      )}

      <CorregirVenta venta={corrigiendo} onCerrar={() => setCorrigiendo(null)} />

      <Dialog open={!!anulando} onOpenChange={(o) => !o && setAnulando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular venta</DialogTitle>
            <DialogDescription>
              {anulando && `${anulando.cantidad} fotos · ${fmtCRC(anulando.total)}. Deja de contar en totales y en el corte.`}
            </DialogDescription>
          </DialogHeader>
          <div>
            <Etiqueta htmlFor="motivo">Motivo</Etiqueta>
            <input id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ej. se registró dos veces" className={campoClass} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={botonSecundario} onClick={() => setAnulando(null)}>
              Cancelar
            </button>
            <button type="button" className="inline-flex items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground" disabled={!motivo.trim() || anular.isPending} onClick={confirmarAnular}>
              {anular.isPending && <Loader2 className="size-4 animate-spin" />} Anular
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </Pagina>
  )
}
