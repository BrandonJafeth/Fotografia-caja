import { normalizar } from "@/shared/lib/buscar"

/** Qué se celebra. Se guarda la clave; agregar uno acá no necesita cambiar la base. */
export const TIPOS_EVENTO = [
  { clave: "graduacion", nombre: "Graduación", pista: "gradua" },
  { clave: "bautizo", nombre: "Bautizo", pista: "bauti" },
  { clave: "comunion", nombre: "Primera comunión", pista: "comunion" },
  { clave: "confirma", nombre: "Confirma", pista: "confirma" },
  { clave: "boda", nombre: "Boda", pista: "boda" },
  { clave: "quince", nombre: "Quince años", pista: "quince" },
  { clave: "acto", nombre: "Acto escolar", pista: "acto" },
  { clave: "otro", nombre: "Otro", pista: null },
] as const

/** Hojas que salen mal cuando todavía no hay historia para saberlo. */
export const DESPERDICIO_INICIAL = 0.05
/** Con menos fotos que estas, el desperdicio real todavía no dice nada. */
const FOTOS_PARA_DESPERDICIO = 100
/** Con menos eventos que estos no se sabe cuánto varían entre sí. */
const EVENTOS_PARA_MARGEN = 3
/** Cuánto puede variar la venta cuando no hay historia para medirlo. */
export const MARGEN_SIN_HISTORIA = 0.25
/** "Unos 200" puede ser 170 o 230. */
export const MARGEN_APROXIMADO = 0.15

export interface EventoPasado {
  id: string
  lugar_id: string
  lugar: string
  nombre: string
  tipo: string | null
  /** las que llegaron; si no se anotó, las que se esperaban */
  personas: number | null
  fotos: number
  /** cada venta se cuenta como una persona que compró */
  ventas: number
  papel_sucio: number
  /** faltó papel: se pudo vender más de lo que se vendió */
  papel_agotado: boolean
}

export interface EventoNuevo {
  nombre: string
  lugar_id: string
  lugar: string
  tipo: string | null
}

export interface Sugerencia {
  compranDe10: number
  fotosPorComprador: number
  eventos: number
  base: "parecidos" | "lugar"
  /** cuánto menos y cuánto más se ha vendido respecto al promedio (0.2 = 20 %) */
  margen: { bajo: number; alto: number }
  /** solo hay eventos donde faltó papel: el número se queda corto */
  corto: boolean
}

const entre = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const unDecimal = (n: number) => Math.round(n * 10) / 10
/** Hacia arriba, sin que 1.1 × 10 = 11.000000000000002 sume una hoja. */
const haciaArriba = (n: number) => Math.ceil(Math.round(n * 1e6) / 1e6)
const suma = (lista: number[]) => lista.reduce((a, b) => a + b, 0)

/** Valor por debajo del cual queda la parte `p` de la lista (0.8 = 8 de cada 10). */
function percentil(lista: number[], p: number) {
  const o = [...lista].sort((a, b) => a - b)
  const i = (o.length - 1) * p
  const abajo = Math.floor(i)
  return o[abajo] + ((o[abajo + 1] ?? o[abajo]) - o[abajo]) * (i - abajo)
}

/** El tipo elegido o, en eventos viejos sin tipo, el que se nota en el nombre. */
function tipoDe(e: { tipo: string | null; nombre: string }): string | null {
  if (e.tipo) return e.tipo === "otro" ? null : e.tipo
  const palabras = normalizar(e.nombre).split(/[^a-z0-9ñ]+/)
  return TIPOS_EVENTO.find((t) => t.pista && palabras.some((p) => p.startsWith(t.pista)))?.clave ?? null
}

/**
 * Eventos pasados que sirven de ejemplo. Del mismo tipo antes que del mismo lugar: un bautizo se
 * parece más a otro bautizo que a la boda del mismo salón. Si en el lugar ya hubo bastantes de ese
 * tipo, solo esos.
 */
function comparables(utiles: EventoPasado[], evento: EventoNuevo): { lista: EventoPasado[]; base: Sugerencia["base"] } | null {
  const tipo = tipoDe(evento)
  const parecidos = tipo ? utiles.filter((p) => tipoDe(p) === tipo) : []
  const deAca = parecidos.filter((p) => p.lugar_id === evento.lugar_id)
  if (deAca.length >= EVENTOS_PARA_MARGEN) return { lista: deAca, base: "parecidos" }
  if (parecidos.length > 0) return { lista: parecidos, base: "parecidos" }
  const delLugar = utiles.filter((p) => p.lugar_id === evento.lugar_id)
  return delLugar.length > 0 ? { lista: delLugar, base: "lugar" } : null
}

/**
 * Si faltó papel, lo vendido es menos de lo que se pudo vender: ese evento solo cuenta
 * cuando igual vendió más que el promedio de los demás. Si no, se aprendería a llevar poco.
 */
function sinLosCortos(lista: EventoPasado[], medida: (p: EventoPasado) => number) {
  const completos = lista.filter((p) => !p.papel_agotado)
  if (completos.length === 0) return { lista, corto: true }
  const promedio = suma(completos.map(medida)) / completos.length
  return { lista: lista.filter((p) => !p.papel_agotado || medida(p) > promedio), corto: false }
}

/** Cuántos compran y cuántas fotos se llevan, según eventos pasados como este. */
export function sugerir(pasados: EventoPasado[], evento: EventoNuevo): Sugerencia | null {
  const porPersona = (p: EventoPasado) => p.fotos / p.personas!
  const c = comparables(
    pasados.filter((p) => !!p.personas && p.fotos > 0 && p.ventas > 0),
    evento,
  )
  if (!c) return null
  const { lista, corto } = sinLosCortos(c.lista, porPersona)
  const personas = suma(lista.map((p) => p.personas!))
  const promedio = suma(lista.map((p) => p.fotos)) / personas
  const compranDe10 = entre(Math.round((suma(lista.map((p) => p.ventas)) / personas) * 10), 1, 10)
  const cada = lista.map(porPersona)
  return {
    compranDe10,
    // con el "de cada 10" ya redondeado, para que los dos juntos den el promedio real
    fotosPorComprador: entre(unDecimal((promedio * 10) / compranDe10), 0.1, 99.9),
    eventos: lista.length,
    base: c.base,
    margen:
      lista.length >= EVENTOS_PARA_MARGEN
        ? { bajo: entre(1 - percentil(cada, 0.2) / promedio, 0, 1), alto: Math.max(0, percentil(cada, 0.8) / promedio - 1) }
        : { bajo: MARGEN_SIN_HISTORIA, alto: MARGEN_SIN_HISTORIA },
    corto,
  }
}

/** Qué parte del papel sale mal, según lo que ha pasado de verdad. */
export function desperdicioReal(pasados: EventoPasado[]) {
  const fotos = suma(pasados.map((p) => p.fotos))
  if (fotos < FOTOS_PARA_DESPERDICIO) return DESPERDICIO_INICIAL
  return suma(pasados.map((p) => p.papel_sucio)) / fotos
}

export interface Estimado {
  /** lo más probable */
  fotos: number
  bajo: number
  alto: number
  /** hojas de más por las que salen mal */
  extra: number
  /** para un buen día: que falte papel cuesta mucho más que traer hojas de vuelta */
  papel: number
  costo: number
}

function armar(fotos: number, bajo: number, alto: number, costoHoja: number, desperdicio: number): Estimado {
  const arriba = haciaArriba(alto)
  const extra = haciaArriba(arriba * desperdicio)
  return { fotos: haciaArriba(fotos), bajo: Math.floor(bajo), alto: arriba, extra, papel: arriba + extra, costo: (arriba + extra) * costoHoja }
}

export interface DatosDelEvento {
  personas: number | null
  exacto: boolean
  /** null = no se dijo: se cuentan todos */
  compranDe10: number | null
  fotosPorComprador: number | null
}

export function estimar(d: DatosDelEvento, margen: Sugerencia["margen"] | null, costoHoja: number, desperdicio: number): Estimado | null {
  if (!d.personas || !d.fotosPorComprador) return null
  const fotos = ((d.personas * (d.compranDe10 ?? 10)) / 10) * d.fotosPorComprador
  const venta = margen ?? { bajo: MARGEN_SIN_HISTORIA, alto: MARGEN_SIN_HISTORIA }
  const gente = d.exacto ? 0 : MARGEN_APROXIMADO
  // son dos dudas aparte (cuántos llegan, cuánto compran): rara vez fallan las dos a la vez
  return armar(fotos, fotos * (1 - Math.min(1, Math.hypot(venta.bajo, gente))), fotos * (1 + Math.hypot(venta.alto, gente)), costoHoja, desperdicio)
}

/** No se sabe cuánta gente viene: lo que se ha vendido en total en eventos como este. */
export function estimarSinPersonas(
  pasados: EventoPasado[],
  evento: EventoNuevo,
  costoHoja: number,
  desperdicio: number,
): (Estimado & { eventos: number; base: Sugerencia["base"] }) | null {
  const c = comparables(pasados.filter((p) => p.fotos > 0), evento)
  if (!c) return null
  const fotos = sinLosCortos(c.lista, (p) => p.fotos).lista.map((p) => p.fotos)
  const promedio = suma(fotos) / fotos.length
  const [bajo, alto] =
    fotos.length >= EVENTOS_PARA_MARGEN
      ? [percentil(fotos, 0.2), Math.max(promedio, percentil(fotos, 0.8))]
      : [promedio * (1 - MARGEN_SIN_HISTORIA), promedio * (1 + MARGEN_SIN_HISTORIA)]
  return { ...armar(promedio, bajo, alto, costoHoja, desperdicio), eventos: fotos.length, base: c.base }
}

/** "2,5" o "2.5" → 2.5. Vacío o cero → null. */
export function aNumero(t: string): number | null {
  const n = Number(t.replace(",", "."))
  return t.trim() && Number.isFinite(n) && n > 0 ? n : null
}

export const conComa = (n: number) => String(n).replace(".", ",")
