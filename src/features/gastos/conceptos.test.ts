import { describe, expect, it } from "vitest"
import { fmtCRC } from "@/shared/lib/formato"
import { conceptoPersonal } from "./conceptos"

describe("conceptoPersonal", () => {
  it("una persona: solo el rol", () => {
    expect(conceptoPersonal("Impresor", 1, 15000, "")).toBe("Impresor")
  })
  it("varias: cantidad × pago, en plural, con nota", () => {
    expect(conceptoPersonal("Ayudantes", 3, 10000, " Juan, Ana, Luis ")).toBe(`Ayudantes · 3 × ${fmtCRC(10000)} · Juan, Ana, Luis`)
    expect(conceptoPersonal("Cajero", 2, 12000, "")).toBe(`Cajeros · 2 × ${fmtCRC(12000)}`)
  })
})
