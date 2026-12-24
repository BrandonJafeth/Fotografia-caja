import { describe, expect, it } from "vitest"
import type { FilaReporte } from "@/shared/types/database.types"
import { resumir, textoReporte, urlWhatsApp } from "./textoReporte"

const fila = (p: Partial<FilaReporte>): FilaReporte => ({
  evento_id: "e", evento: "Graduación", fecha: "2026-12-15", lugar_id: "l", lugar: "Nicoya",
  fotos: 10, ventas_total: 28000, efectivo: 18000, sinpe: 10000, papel_sucio: 2,
  costo_papel: 1200, gastos: 5000, ganancia: 21800, ...p,
})

describe("reporte", () => {
  it("suma las filas", () => {
    const r = resumir([fila({}), fila({ fotos: 5, ventas_total: 15000, ganancia: 15000 })])
    expect(r).toMatchObject({ eventos: 2, fotos: 15, ventas: 43000, ganancia: 36800 })
  })
  it("con muchos eventos junta por lugar y no crece sin fin", () => {
    const muchas = Array.from({ length: 200 }, (_, i) => fila({ lugar_id: "l" + (i % 50), lugar: "Lugar " + (i % 50) }))
    const t = textoReporte("Reporte", "Mes", muchas)
    expect(t).toContain("*LUGAR POR LUGAR*")
    expect(t).toContain("…y 40 lugares más")
    expect(urlWhatsApp(t).length).toBeLessThan(4000)
    expect(textoReporte("Reporte", "Mes", muchas.map((f) => ({ ...f, lugar_id: "l" })))).toContain("…y 190 eventos más")
  })
  it("arma el mensaje ordenado y lo codifica para wa.me", () => {
    const t = textoReporte("Nicoya", "Del 1 al 23 de diciembre de 2026", [fila({})])
    expect(t.split("\n").slice(0, 7)).toEqual([
      "*REPORTE DE VENTAS*", "*Graduación*", "Nicoya", "Del 1 al 23 de diciembre de 2026", "", "*GANANCIA: ₡21.800*", "",
    ])
    expect(t).toContain("Vendido: ₡28.000 (10 fotos)")
    expect(t).toContain("Papel: −₡1.200 (2 hojas salieron mal)")
    expect(urlWhatsApp(t)).toMatch(/^https:\/\/wa\.me\/\?text=\*REPORTE%20DE%20VENTAS\*%0A/)
  })
  it("dice pérdida cuando se perdió, y pone el lugar solo si hay varios", () => {
    const t = textoReporte("Todos los lugares", "Hoy", [fila({ ganancia: -50000 }), fila({ lugar_id: "m", lugar: "Hojancha", ganancia: 1000 })])
    expect(t).toContain("*PÉRDIDA: ₡49.000*")
    expect(t).toContain("*1. Graduación*\n15 dic · Nicoya\nVendido ₡28.000 · Se gastó ₡6.200\nPérdida ₡50.000")
    expect(textoReporte("Nicoya", "Hoy", [fila({}), fila({})])).toContain("*1. Graduación*\n15 dic\nVendido")
  })
})
