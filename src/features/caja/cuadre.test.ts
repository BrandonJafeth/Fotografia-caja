import { describe, expect, it } from "vitest"
import { cuadre } from "./cuadre"

describe("cuadre de caja", () => {
  it("cuadra, sobra o falta", () => {
    expect(cuadre(0)).toEqual({ tipo: "cuadra" })
    expect(cuadre(2000)).toEqual({ tipo: "sobra", monto: 2000 })
    expect(cuadre(-5000)).toEqual({ tipo: "falta", monto: 5000 })
  })
})
