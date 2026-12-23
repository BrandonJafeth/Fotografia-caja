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
    expect(t).toContain("*Por lugar*")
    expect(t).toContain("…y 30 lugares más")
    expect(urlWhatsApp(t).length).toBeLessThan(4000)
    expect(textoReporte("Reporte", "Mes", muchas.map((f) => ({ ...f, lugar_id: "l" })))).toContain("…y 180 eventos más")
  })
  it("arma el texto con colones y lo codifica para wa.me", () => {
    const t = textoReporte("Reporte", "Hoy", [fila({})])
    expect(t).toContain("Ventas: ₡28.000")
    expect(t).toContain("*Ganancia: ₡21.800*")
    expect(urlWhatsApp(t)).toMatch(/^https:\/\/wa\.me\/\?text=\*Reporte\*%0AHoy/)
  })
})
