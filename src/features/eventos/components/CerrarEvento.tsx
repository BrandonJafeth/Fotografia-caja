import { useState } from "react"
import { Loader2 } from "lucide-react"
import { sileo } from "sileo"
import { botonPrimario, botonSecundario } from "@/shared/components/app/estilos"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { mensajeError } from "@/shared/lib/formato"
import { useCerrarEvento } from "../hooks/useEventos"
import type { EventoConTurnos } from "../services/eventos.service"
import { cierreDe, datosCierre, soloCambios } from "../utils/valoresEstimado"
import { CamposCierre } from "./CamposCierre"

/** Confirmar el cierre y anotar lo que pasó (las dos preguntas se pueden saltar). */
export function CerrarEvento({ evento, abierto, onCerrar }: { evento: EventoConTurnos; abierto: boolean; onCerrar: () => void }) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-3xl">{abierto && <Formulario evento={evento} onCerrar={onCerrar} />}</DialogContent>
    </Dialog>
  )
}

function Formulario({ evento, onCerrar }: { evento: EventoConTurnos; onCerrar: () => void }) {
  const cerrar = useCerrarEvento()
  const [valores, setValores] = useState(() => cierreDe(evento))
  const abiertos = evento.turnos.filter((t) => t.estado === "abierto").length

  const confirmar = async () => {
    try {
      await cerrar.mutateAsync({ id: evento.id, cerrado: true, datos: soloCambios(datosCierre(valores), evento) })
      sileo.success({ title: "Evento cerrado", duration: 1500 })
      onCerrar()
    } catch (e) {
      sileo.error({ title: "No se pudo cerrar", description: mensajeError(e), duration: 5000 })
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="titular text-xl">¿Cerrar el evento?</DialogTitle>
        <DialogDescription>
          {abiertos > 0
            ? `Todavía tiene ${abiertos === 1 ? "1 turno abierto" : `${abiertos} turnos abiertos`}. Cerralos en Corte de papel para cuadrar el papel.`
            : "Ya no se le van a poder agregar turnos. Se puede reabrir."}
        </DialogDescription>
      </DialogHeader>
      <CamposCierre id={`cierre-${evento.id}`} valores={valores} onCambio={setValores} esperadas={evento.personas} />
      <p className="text-sm text-muted-foreground">Con esto la app calcula mejor el papel del próximo evento. Si no sabés, cerralo así.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={onCerrar}>
          Cancelar
        </button>
        <button type="button" className={botonPrimario} disabled={cerrar.isPending} onClick={confirmar}>
          {cerrar.isPending && <Loader2 className="size-4 animate-spin" />} Cerrar evento
        </button>
      </div>
    </>
  )
}
