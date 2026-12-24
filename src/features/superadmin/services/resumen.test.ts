import { describe, expect, it } from "vitest"
import { juntarAvisos, resumirPorLugar } from "./resumen"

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

describe("juntarAvisos", () => {
  const venta = (h: number, x = {}) => ({ turno_id: "t1", lugar_id: "l1", cajero_id: "c", anulada_por: "c", vendida_en: `2026-12-16T1${h}:00:00Z`, ...x })
  const cierre = (turno_id: string, diferencia: number) => ({ turno_id, lugar_id: "l1", diferencia, creado_en: "2026-12-16T20:00:00Z" })

  it("un aviso por turno, el faltante más grande primero", () => {
    expect(juntarAvisos([cierre("t1", -2000), cierre("t2", -9000), cierre("t3", 500)], [venta(1), venta(2), venta(3)], null)).toEqual([
      { turno_id: "t2", lugar_id: "l1", falta: 9000, cambios: 0 },
      { turno_id: "t1", lugar_id: "l1", falta: 2000, cambios: 3 },
    ])
  })
  it("pocos cambios, la misma venta varias veces, los del encargado y los míos no avisan", () => {
    expect(juntarAvisos([], [venta(1), venta(2)], null)).toEqual([])
    expect(juntarAvisos([], [venta(1), venta(1), venta(1)], null)).toEqual([])
    expect(juntarAvisos([], [1, 2, 3].map((h) => venta(h, { anulada_por: "jefe" })), null)).toEqual([])
    expect(juntarAvisos([], [venta(1), venta(2), venta(3)], "c")).toEqual([])
  })
})
