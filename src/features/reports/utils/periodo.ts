import { hoyISO } from "@/shared/lib/formato"

export type Modo = "dia" | "semana" | "mes"

export interface Periodo {
  desde: string
  hasta: string
  /** dicho como lo diría una persona: "Hoy", "Esta semana", "Diciembre 2026" */
  titulo: string
  /** las fechas exactas, para no dudar: "lun 14 al dom 20 dic" */
  detalle: string
  /** ¿se puede ir al siguiente? (no hay reportes del futuro) */
  haySiguiente: boolean
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]
const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const corto = (d: Date) => `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`

/**
 * Período del reporte: un día, una semana (lunes a domingo) o un mes,
 * `atras` pasos hacia atrás desde hoy (0 = el actual). Nunca pasa de hoy.
 */
export function calcularPeriodo(modo: Modo, atras: number, hoy = new Date()): Periodo {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())

  if (modo === "dia") {
    const d = new Date(base)
    d.setDate(d.getDate() - atras)
    const titulo = atras === 0 ? "Hoy" : atras === 1 ? "Ayer" : mayus(`${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`)
    return { desde: hoyISO(d), hasta: hoyISO(d), titulo, detalle: `${d.getDate()} de ${MESES[d.getMonth()]} ${d.getFullYear()}`, haySiguiente: atras > 0 }
  }

  if (modo === "semana") {
    const lunes = new Date(base)
    lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7) - atras * 7)
    const domingo = new Date(lunes)
    domingo.setDate(domingo.getDate() + 6)
    const fin = domingo > base ? base : domingo
    const titulo = atras === 0 ? "Esta semana" : atras === 1 ? "La semana pasada" : `Semana del ${lunes.getDate()} de ${MESES[lunes.getMonth()]}`
    return { desde: hoyISO(lunes), hasta: hoyISO(fin), titulo, detalle: `${corto(lunes)} al ${corto(fin)}`, haySiguiente: atras > 0 }
  }

  const inicio = new Date(base.getFullYear(), base.getMonth() - atras, 1)
  const ultimo = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0)
  const fin = ultimo > base ? base : ultimo
  const titulo = atras === 0 ? "Este mes" : atras === 1 ? "El mes pasado" : mayus(`${MESES[inicio.getMonth()]} ${inicio.getFullYear()}`)
  return {
    desde: hoyISO(inicio),
    hasta: hoyISO(fin),
    titulo,
    detalle: `${mayus(MESES[inicio.getMonth()])} ${inicio.getFullYear()} · del 1 al ${fin.getDate()}`,
    haySiguiente: atras > 0,
  }
}

const partes = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number)
  return { a, m, d, mes: MESES[m - 1] }
}

/** "23 dic", para listas */
export function fechaCorta(iso: string): string {
  const { d, mes } = partes(iso)
  return `${d} ${mes.slice(0, 3)}`
}

/** Fechas dichas completas, para lo que se manda: "Del 1 al 23 de diciembre de 2026" */
export function fechasCompletas(desde: string, hasta: string): string {
  const i = partes(desde)
  const f = partes(hasta)
  const fin = `${f.d} de ${f.mes} de ${f.a}`
  if (desde === hasta) return fin
  if (i.a !== f.a) return `Del ${i.d} de ${i.mes} de ${i.a} al ${fin}`
  return i.m === f.m ? `Del ${i.d} al ${fin}` : `Del ${i.d} de ${i.mes} al ${fin}`
}
