import { expect, it } from "vitest"
import type { Evento } from "@/shared/types/database.types"
import { cierreDe, datosCierre, datosEstimado, soloCambios, valoresDe } from "./valoresEstimado"

// como llega de una base donde todavía no se corrió la 006
const viejo = { id: "e", lugar_id: "l", nombre: "x", fecha: "2026-01-01", cerrado: false } as Evento

it("sin tocar nada no manda columnas nuevas (la 006 puede faltar)", () => {
  expect(soloCambios(datosEstimado(valoresDe()))).toEqual({})
  expect(soloCambios(datosEstimado(valoresDe(viejo)), viejo)).toEqual({})
  expect(soloCambios(datosCierre(cierreDe(viejo)), viejo)).toEqual({})
})

it("manda solo lo que cambió, y null al borrar", () => {
  const e = { ...viejo, tipo: "boda", personas: 200, personas_exacto: true, compran_de_10: 6, fotos_por_persona: 1.5 }
  expect(soloCambios(datosEstimado(valoresDe(e)), e)).toEqual({})
  expect(soloCambios(datosEstimado({ ...valoresDe(e), personas: "", porPersona: "2,5" }), e)).toEqual({ personas: null, fotos_por_persona: 2.5 })
})

it("'no se acabó el papel' también se guarda", () => {
  expect(soloCambios(datosCierre({ llegaron: "180", agotado: false }), viejo)).toEqual({ personas_reales: 180, papel_agotado: false })
})
