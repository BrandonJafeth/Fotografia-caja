import { Etiqueta } from "@/shared/components/app/Panel"
import { campoClass } from "@/shared/components/app/estilos"
import { fmtFecha } from "@/shared/lib/formato"
import type { TurnoConEvento } from "../services/eventos.service"

export function SelectorTurno({
  turnos,
  valor,
  onCambio,
  mostrarLugar,
}: {
  turnos: TurnoConEvento[]
  valor: string | null
  onCambio: (id: string) => void
  mostrarLugar?: boolean
}) {
  return (
    <div>
      <Etiqueta htmlFor="turno">Turno</Etiqueta>
      <select id="turno" value={valor ?? ""} onChange={(e) => onCambio(e.target.value)} className={campoClass}>
        {turnos.map((t) => (
          <option key={t.id} value={t.id}>
            {t.estado === "abierto" ? "● " : ""}
            {t.eventos?.nombre} · {t.nombre}
            {t.eventos ? ` (${fmtFecha(t.eventos.fecha)})` : ""}
            {mostrarLugar && t.lugares ? ` — ${t.lugares.nombre}` : ""}
          </option>
        ))}
      </select>
    </div>
  )
}
