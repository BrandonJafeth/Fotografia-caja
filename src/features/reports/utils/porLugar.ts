import type { FilaReporte } from "@/shared/types/database.types"

export interface ResumenDeLugar {
  lugar_id: string
  lugar: string
  eventos: number
  fotos: number
  ventas: number
  /** papel + gastos */
  gastado: number
  ganancia: number
}

/** Junta las filas del reporte por lugar; el que más vendió va primero. */
export function agruparPorLugar(filas: FilaReporte[]): ResumenDeLugar[] {
  const m = new Map<string, ResumenDeLugar>()
  for (const f of filas) {
    const r = m.get(f.lugar_id) ?? { lugar_id: f.lugar_id, lugar: f.lugar, eventos: 0, fotos: 0, ventas: 0, gastado: 0, ganancia: 0 }
    r.eventos += 1
    r.fotos += f.fotos
    r.ventas += f.ventas_total
    r.gastado += f.costo_papel + f.gastos
    r.ganancia += f.ganancia
    m.set(f.lugar_id, r)
  }
  return [...m.values()].sort((a, b) => b.ventas - a.ventas || a.lugar.localeCompare(b.lugar))
}
