import { describe, expect, it } from "vitest"
import { calcularPeriodo, fechasCompletas } from "./periodo"

// miércoles 16 de diciembre de 2026
const HOY = new Date(2026, 11, 16, 15, 0)

describe("calcularPeriodo", () => {
  it("día: hoy, ayer y otros", () => {
    expect(calcularPeriodo("dia", 0, HOY)).toMatchObject({ desde: "2026-12-16", hasta: "2026-12-16", titulo: "Hoy", haySiguiente: false })
    expect(calcularPeriodo("dia", 1, HOY)).toMatchObject({ desde: "2026-12-15", titulo: "Ayer", haySiguiente: true })
    expect(calcularPeriodo("dia", 3, HOY).titulo).toBe("Dom 13 de diciembre")
  })

  it("semana de lunes a domingo, sin pasar de hoy", () => {
    expect(calcularPeriodo("semana", 0, HOY)).toMatchObject({ desde: "2026-12-14", hasta: "2026-12-16", titulo: "Esta semana" })
    expect(calcularPeriodo("semana", 1, HOY)).toMatchObject({ desde: "2026-12-07", hasta: "2026-12-13", titulo: "La semana pasada" })
    expect(calcularPeriodo("semana", 1, HOY).detalle).toBe("lun 7 dic al dom 13 dic")
  })

  it("semana cuando hoy es domingo", () => {
    expect(calcularPeriodo("semana", 0, new Date(2026, 11, 20))).toMatchObject({ desde: "2026-12-14", hasta: "2026-12-20" })
  })

  it("mes: actual hasta hoy, pasados completos, cruza de año", () => {
    expect(calcularPeriodo("mes", 0, HOY)).toMatchObject({ desde: "2026-12-01", hasta: "2026-12-16", titulo: "Este mes" })
    expect(calcularPeriodo("mes", 1, HOY)).toMatchObject({ desde: "2026-11-01", hasta: "2026-11-30", titulo: "El mes pasado" })
    expect(calcularPeriodo("mes", 12, HOY)).toMatchObject({ desde: "2025-12-01", hasta: "2025-12-31", titulo: "Diciembre 2025" })
  })

  it("febrero bisiesto", () => {
    expect(calcularPeriodo("mes", 0, new Date(2028, 2, 5)).desde).toBe("2028-03-01")
    expect(calcularPeriodo("mes", 1, new Date(2028, 2, 5)).hasta).toBe("2028-02-29")
  })
})

it("fechas completas para lo que se manda", () => {
  expect(fechasCompletas("2026-12-23", "2026-12-23")).toBe("23 de diciembre de 2026")
  expect(fechasCompletas("2026-12-01", "2026-12-23")).toBe("Del 1 al 23 de diciembre de 2026")
  expect(fechasCompletas("2026-11-30", "2026-12-06")).toBe("Del 30 de noviembre al 6 de diciembre de 2026")
  expect(fechasCompletas("2025-12-29", "2026-01-04")).toBe("Del 29 de diciembre de 2025 al 4 de enero de 2026")
})
