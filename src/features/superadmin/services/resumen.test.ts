import { describe, expect, it } from "vitest"
import { resumirPorLugar } from "./resumen"

describe("resumen del panel global", () => {
  it("suma ventas, fotos y método por lugar", () => {
    const r = resumirPorLugar([
      { lugar_id: "a", cantidad: 2, total: 5000, metodo: "efectivo" },
      { lugar_id: "a", cantidad: 1, total: 3000, metodo: "sinpe" },
      { lugar_id: "b", cantidad: 4, total: 9000, metodo: "efectivo" },
    ])
    expect(r.get("a")).toEqual({ total: 8000, fotos: 3, ventas: 2, efectivo: 5000, sinpe: 3000 })
    expect(r.get("b")).toEqual({ total: 9000, fotos: 4, ventas: 1, efectivo: 9000, sinpe: 0 })
    expect(r.get("c")).toBeUndefined()
  })

  it("sin ventas da un mapa vacío", () => {
    expect(resumirPorLugar([]).size).toBe(0)
  })
})
