import type { CierreCaja, Venta } from "@/shared/types/database.types"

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

export type CierreFalta = Pick<CierreCaja, "turno_id" | "lugar_id" | "diferencia" | "creado_en">
export type VentaCambiada = Pick<Venta, "turno_id" | "lugar_id" | "cajero_id" | "anulada_por" | "vendida_en">

export interface AvisoPlata {
  turno_id: string
  lugar_id: string
  /** colones que faltaron al cerrar la caja */
  falta: number
  /** ventas propias que cambió o anuló un mismo cajero (0 si fueron pocas) */
  cambios: number
}

/** Equivocarse una o dos veces en un turno es normal; de aquí en adelante se avisa. */
export const MUCHOS_CAMBIOS = 3

/** Un aviso por turno: cajas con faltante y cajeros que cambiaron muchas ventas suyas. */
export function juntarAvisos(cierres: CierreFalta[], cambiadas: VentaCambiada[], yo: string | null): AvisoPlata[] {
  const m = new Map<string, AvisoPlata>()
  const de = (x: { turno_id: string; lugar_id: string }) => {
    const a = m.get(x.turno_id) ?? { turno_id: x.turno_id, lugar_id: x.lugar_id, falta: 0, cambios: 0 }
    m.set(x.turno_id, a)
    return a
  }
  for (const c of cierres) if (c.diferencia < 0) de(c).falta -= c.diferencia
  // corregir dos veces la misma venta (misma hora) cuenta una vez
  const porCajero = new Map<string, { venta: VentaCambiada; horas: Set<string> }>()
  for (const v of cambiadas) {
    if (!v.cajero_id || v.cajero_id !== v.anulada_por || v.cajero_id === yo) continue
    const clave = `${v.turno_id}|${v.cajero_id}`
    const g = porCajero.get(clave) ?? { venta: v, horas: new Set<string>() }
    g.horas.add(v.vendida_en)
    porCajero.set(clave, g)
  }
  for (const { venta, horas } of porCajero.values()) {
    if (horas.size < MUCHOS_CAMBIOS) continue
    const a = de(venta)
    a.cambios = Math.max(a.cambios, horas.size)
  }
  return [...m.values()].sort((a, b) => b.falta - a.falta || b.cambios - a.cambios)
}
