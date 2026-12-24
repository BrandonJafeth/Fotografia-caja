import { describe, expect, it } from "vitest"
import { cambiosPropios, senalesPapel } from "./senales"
import type { VentaVista } from "./unirVentas"

const v = (x: Partial<VentaVista>): VentaVista => ({
  id: "a", turno_id: "t1", lugar_id: "l1", cantidad: 2, total: 6000, metodo: "efectivo", vendida_en: "2026-12-16T18:00:00.000Z",
  anulada: false, motivo_anulacion: null, estado: "subida", cajero_id: "caja", anulada_por: null, ...x,
})
const vieja = v({ anulada: true, anulada_por: "caja" })

describe("cambiosPropios", () => {
  it("efectivo pasado a SINPE: todo ese efectivo dejó de entregarse", () => {
    expect(cambiosPropios([vieja, v({ id: "b", metodo: "sinpe" })], "jefe")).toEqual([{ cajero_id: "caja", ventas: 1, menosEfectivo: 6000 }])
  })
  it("bajar fotos cuenta solo la resta, y anular cuenta todo", () => {
    const otra = "2026-12-16T19:00:00.000Z"
    const r = cambiosPropios([vieja, v({ id: "b", total: 3000, cantidad: 1 }), v({ id: "c", anulada: true, anulada_por: "caja", vendida_en: otra })], null)
    expect(r).toEqual([{ cajero_id: "caja", ventas: 2, menosEfectivo: 9000 }])
  })
  it("corregida dos veces es una sola venta", () => {
    const r = cambiosPropios([vieja, v({ id: "b", total: 9000, anulada: true, anulada_por: "caja" }), v({ id: "c", total: 3000 })], null)
    expect(r).toEqual([{ cajero_id: "caja", ventas: 1, menosEfectivo: 6000 }])
  })
  it("subir fotos no quita efectivo", () => {
    expect(cambiosPropios([vieja, v({ id: "b", total: 9000 })], null)[0].menosEfectivo).toBe(0)
  })
  it("no cuenta lo que cambió el encargado ni lo de quien mira", () => {
    expect(cambiosPropios([v({ anulada: true, anulada_por: "jefe" })], null)).toEqual([])
    expect(cambiosPropios([vieja], "caja")).toEqual([])
  })
})

describe("senalesPapel", () => {
  const t = { id: "t2", evento_id: "e", abierto_en: "2026-12-16T18:00:00Z", papel_inicial: 100, papel_sucio: 2, papel_final: 50 }
  const antes = { ...t, id: "t1", abierto_en: "2026-12-16T12:00:00Z", papel_final: 110 }
  it("papel que cuadra no avisa nada", () => {
    expect(senalesPapel(t, [t], 48)).toEqual({ faltan: 0, malas: null, recibido: null })
  })
  it("faltan hojas = fotos sin anotar; si sobran no avisa", () => {
    expect(senalesPapel(t, [t], 44).faltan).toBe(4)
    expect(senalesPapel(t, [t], 60).faltan).toBe(0)
  })
  it("muchas hojas malas", () => {
    expect(senalesPapel({ ...t, papel_sucio: 12 }, [t], 38).malas).toEqual({ hojas: 12, impresas: 50 })
    expect(senalesPapel({ ...t, papel_sucio: 4, papel_final: 90 }, [t], 6).malas).toBeNull()
  })
  it("empezó con menos papel del que dejó el turno anterior del mismo evento", () => {
    expect(senalesPapel(t, [t, antes], 48).recibido).toEqual({ dejaron: 110, empezo: 100 })
    expect(senalesPapel(t, [t, { ...antes, evento_id: "otro" }], 48).recibido).toBeNull()
  })
  it("sin contar todavía no avisa", () => {
    expect(senalesPapel({ ...t, papel_final: null }, [t], 10)).toEqual({ faltan: 0, malas: null, recibido: null })
  })
})
