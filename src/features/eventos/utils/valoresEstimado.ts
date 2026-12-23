import type { Evento } from "@/shared/types/database.types"
import type { DatosEstimado } from "../services/eventos.service"
import { aNumero, conComa } from "./estimado"

/** Lo que hay escrito en los campos antes del evento. */
export interface ValoresEstimado {
  tipo: string | null
  personas: string
  exacto: boolean
  compran: number | null
  porPersona: string
}

/** Lo que se pregunta al cerrarlo. */
export interface ValoresCierre {
  llegaron: string
  agotado: boolean | null
}

export const valoresDe = (e?: Evento): ValoresEstimado => ({
  tipo: e?.tipo ?? null,
  personas: e?.personas ? String(e.personas) : "",
  exacto: e?.personas_exacto ?? false,
  compran: e?.compran_de_10 ?? null,
  porPersona: e?.fotos_por_persona ? conComa(e.fotos_por_persona) : "",
})

export const cierreDe = (e: Evento): ValoresCierre => ({
  llegaron: e.personas_reales ? String(e.personas_reales) : "",
  agotado: e.papel_agotado ?? null,
})

export const datosEstimado = (v: ValoresEstimado): DatosEstimado => ({
  tipo: v.tipo,
  personas: aNumero(v.personas),
  personas_exacto: v.exacto,
  compran_de_10: v.compran,
  fotos_por_persona: aNumero(v.porPersona),
})

export const datosCierre = (v: ValoresCierre): DatosEstimado => ({ personas_reales: aNumero(v.llegaron), papel_agotado: v.agotado })

/** Solo lo que cambió: sin la 006, un evento sin estos datos se sigue guardando igual. */
export function soloCambios(datos: DatosEstimado, antes?: Evento): DatosEstimado {
  return Object.fromEntries(
    Object.entries(datos).filter(([k, v]) => v !== (antes?.[k as keyof DatosEstimado] ?? (k === "personas_exacto" ? false : null))),
  )
}
