import { describe, expect, it } from "vitest"
import type { VentaVista } from "@/features/ventas/unirVentas"
import { cierreDeCaja, conCierre, porSubirPorTurno } from "./cajaCerrada"

const venta = (x: Partial<VentaVista>): VentaVista => ({
  id: "v", turno_id: "t1", lugar_id: "l", cantidad: 1, total: 3000, metodo: "efectivo",
  vendida_en: "2026-12-23T10:00:00Z", anulada: false, motivo_anulacion: null, estado: "subida", cajero_id: "yo", ...x,
})

describe("caja cerrada", () => {
  it("bloquea con la caja del turno completo o con un cierre viejo propio", () => {
    const cierres = [{ turno_id: "t1", cajero_id: "otro", turno_completo: false }, { turno_id: "t2", cajero_id: "yo", turno_completo: false }, { turno_id: "t3", cajero_id: "otro", turno_completo: true }]
    expect(cierreDeCaja(cierres, "t1", "yo")).toBeUndefined()
    expect(cierreDeCaja(cierres, "t2", "yo")).toBe(cierres[1])
    expect(cierreDeCaja(cierres, "t3", "yo")).toBe(cierres[2])
    expect(cierreDeCaja(cierres, null, "yo")).toBeUndefined()
  })

  it("agrega el cierre sin duplicarlo", () => {
    expect(conCierre([{ id: "a" }], { id: "b" })).toEqual([{ id: "b" }, { id: "a" }])
    expect(conCierre([{ id: "a" }], { id: "a" })).toEqual([{ id: "a" }])
  })

  it("cuenta ventas, correcciones y anulaciones por subir", () => {
    expect(porSubirPorTurno([venta({})]).get("t1")).toBe(0)
    expect(porSubirPorTurno([venta({ anulada: true })]).has("t1")).toBe(false)
    expect(porSubirPorTurno([venta({}), venta({ id: "b", estado: "pendiente" })]).get("t1")).toBe(1)
    // anulación en cola
    expect(porSubirPorTurno([venta({ anulada: true, corrigiendo: true })]).get("t1")).toBe(1)
    // corrección en cola: la vieja y la nueva cuentan como una
    expect(porSubirPorTurno([venta({ id: "n", estado: "pendiente" }), venta({ anulada: true, corrigiendo: true })]).get("t1")).toBe(1)
  })
})
