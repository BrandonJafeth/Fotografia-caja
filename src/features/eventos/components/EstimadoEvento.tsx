import { useLugares } from "@/features/lugares/hooks/useLugares"
import { fmtCRC } from "@/shared/lib/formato"
import { useHistorial } from "../hooks/useHistorial"
import type { EventoConTurnos } from "../services/eventos.service"
import { conComa, estimar, sugerir } from "../utils/estimado"

const num = (n: number) => n.toLocaleString("es-CR")
const gente = (n: number) => `${num(n)} ${n === 1 ? "persona" : "personas"}`

/** En la tarjeta del evento: lo que se calculó contra lo que va (o lo que al final se vendió). */
export function EstimadoEvento({ evento, fotos }: { evento: EventoConTurnos; fotos: number }) {
  const { data: lugares = [] } = useLugares()
  const { pasados, desperdicio } = useHistorial()
  const llegaron = evento.personas_reales ?? evento.personas
  if (!llegaron && !evento.papel_agotado) return null
  const margen = sugerir(pasados.filter((p) => p.id !== evento.id), {
    nombre: evento.nombre,
    lugar_id: evento.lugar_id,
    lugar: evento.lugares?.nombre ?? "",
    tipo: evento.tipo ?? null,
  })?.margen
  const e = estimar(
    { personas: evento.personas, exacto: evento.personas_exacto, compranDe10: evento.compran_de_10, fotosPorComprador: evento.fotos_por_persona },
    margen ?? null,
    lugares.find((l) => l.id === evento.lugar_id)?.costo_hoja ?? 0,
    desperdicio,
  )

  return (
    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
      {evento.cerrado ? (
        <>
          {llegaron && (
            <>
              {evento.personas_reales ? "Llegaron" : "Se esperaban"} {gente(llegaron)} y se vendieron <b className="font-semibold text-foreground">{num(fotos)} fotos</b> (
              {conComa(Math.round((fotos / llegaron) * 10) / 10)} por persona).
            </>
          )}
          {e && ` Se habían calculado ${num(e.fotos)}.`}
          {evento.papel_agotado && <span className="text-aviso"> Se acabó el papel.</span>}
        </>
      ) : e ? (
        <>
          Se esperan {evento.personas_exacto ? "" : "unas "}
          {gente(evento.personas!)}: llevar <b className="font-semibold text-foreground">{num(e.papel)} hojas</b> ({fmtCRC(e.costo)}). Van {num(fotos)} fotos; lo más probable son {num(e.fotos)}.
        </>
      ) : (
        llegaron && <>Se esperan {gente(llegaron)}. En Editar poné cuántos compran para calcular el papel.</>
      )}
    </p>
  )
}
