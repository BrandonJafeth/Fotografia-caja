import { AlertTriangle } from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { fmtCRC } from "@/shared/lib/formato"
import { cambiosPropios, senalesPapel } from "../senales"
import type { VentaVista } from "../unirVentas"

/** Encargado / super admin: lo que conviene preguntar de este turno. No acusa: da el dato. */
export function ParaRevisar({ turno, turnos, ventas, fotos, nombre }: { turno: TurnoConEvento; turnos: TurnoConEvento[]; ventas: VentaVista[]; fotos: number; nombre: (id: string | null) => string }) {
  const yo = useSesionStore((s) => s.perfil?.id ?? null)
  const cambios = cambiosPropios(ventas, yo).filter((c) => c.menosEfectivo > 0)
  const papel = senalesPapel(turno, turnos, fotos)
  if (cambios.length === 0 && !papel.faltan && !papel.malas && !papel.recibido) return null
  const fuerte = "font-semibold text-foreground"

  return (
    <section aria-label="Para revisar" data-tour="revisar-turno" className="rounded-2xl border border-aviso/40 bg-aviso/10 px-4 py-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-aviso">
        <AlertTriangle className="size-4" aria-hidden /> Para revisar
      </h2>
      <ul className="mt-2 space-y-2.5 break-words text-[0.95rem] leading-relaxed text-foreground/85">
        {cambios.map((c) => (
          <li key={c.cajero_id}>
            <b className={fuerte}>{nombre(c.cajero_id)}</b> cambió {c.ventas === 1 ? "1 venta suya" : `${c.ventas} ventas suyas`}: entrega{" "}
            <b className={fuerte}>{fmtCRC(c.menosEfectivo)}</b> menos en efectivo. Preguntale por qué.
          </li>
        ))}
        {papel.faltan > 0 && (
          <li>
            {papel.faltan === 1 ? "Falta" : "Faltan"} <b className={fuerte}>{papel.faltan === 1 ? "1 hoja" : `${papel.faltan} hojas`}</b>. Pudieron ser fotos vendidas sin anotar.
          </li>
        )}
        {papel.malas && (
          <li>
            Salieron malas <b className={fuerte}>{papel.malas.hojas} hojas</b> de {papel.malas.impresas}. Es mucho: pedí que te las enseñen.
          </li>
        )}
        {papel.recibido && (
          <li>
            El turno anterior dejó {papel.recibido.dejaron} hojas y este empezó con {papel.recibido.empezo}:{" "}
            <b className={fuerte}>{papel.recibido.dejaron - papel.recibido.empezo} menos</b>.
          </li>
        )}
      </ul>
    </section>
  )
}
