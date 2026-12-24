import { describe, expect, it } from "vitest"
import type { FilaReporte } from "@/shared/types/database.types"
import { agruparPorLugar } from "./porLugar"

const fila = (lugar_id: string, ventas_total: number, ganancia: number): FilaReporte => ({
  evento_id: `${lugar_id}-${ventas_total}`, evento: "Ev", fecha: "2026-12-20", lugar_id, lugar: lugar_id.toUpperCase(),
  fotos: 2, ventas_total, efectivo: ventas_total, sinpe: 0, papel_sucio: 0, costo_papel: 100, gastos: 50, ganancia,
})

describe("agruparPorLugar", () => {
  it("suma los eventos de cada lugar y ordena por lo vendido", () => {
    const r = agruparPorLugar([fila("a", 1000, 500), fila("b", 9000, -100), fila("a", 2000, 700)])
    expect(r.map((x) => x.lugar_id)).toEqual(["b", "a"])
    expect(r[1]).toMatchObject({ eventos: 2, fotos: 4, ventas: 3000, gastado: 300, ganancia: 1200 })
  })
})
