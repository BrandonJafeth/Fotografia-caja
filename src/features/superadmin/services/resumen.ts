import type { Venta } from "@/shared/types/database.types"

export type VentaResumen = Pick<Venta, "lugar_id" | "cantidad" | "total" | "metodo">

export interface ResumenLugar {
  total: number
  fotos: number
  ventas: number
  efectivo: number
  sinpe: number
}

export function resumirPorLugar(ventas: VentaResumen[]): Map<string, ResumenLugar> {
  const porLugar = new Map<string, ResumenLugar>()
  for (const v of ventas) {
    const r = porLugar.get(v.lugar_id) ?? { total: 0, fotos: 0, ventas: 0, efectivo: 0, sinpe: 0 }
    r.total += v.total
    r.fotos += v.cantidad
    r.ventas += 1
    if (v.metodo === "sinpe") r.sinpe += v.total
    else r.efectivo += v.total
    porLugar.set(v.lugar_id, r)
  }
  return porLugar
}
