import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { fmtFecha } from "@/shared/lib/formato"
import type { TurnoConEvento } from "../services/eventos.service"

/** Elegir turno tocándolo: abiertos primero, los demás con "Ver todos". */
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
  const ordenados = [...turnos].sort((a, b) => Number(b.estado === "abierto") - Number(a.estado === "abierto"))
  return (
    <ElegirLista
      etiqueta="Turno"
      tour="elegir-turno"
      que="turnos"
      sinResultado="No está entre los últimos turnos. Los más viejos se abren desde Reportes."
      valor={valor}
      onCambio={onCambio}
      opciones={ordenados.map((t) => ({
        id: t.id,
        titulo: `${t.eventos?.nombre ?? "Evento"} · ${t.nombre}`,
        detalle: [t.eventos && fmtFecha(t.eventos.fecha), mostrarLugar && t.lugares?.nombre].filter(Boolean).join(" · "),
        marca: t.estado === "abierto" ? <span className="text-exito">abierto</span> : <span className="text-muted-foreground">cerrado</span>,
        apagada: t.estado !== "abierto",
      }))}
    />
  )
}
