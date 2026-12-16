const crc = new Intl.NumberFormat("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 })

/** ₡15 000 → se usa "₡15.000" en textos para WhatsApp */
export const fmtCRC = (v: number) => crc.format(v)
export const fmtCRCTexto = (v: number) => `₡${Math.round(v).toLocaleString("de-DE")}`

export const fmtHora = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit" })

export const fmtFechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-CR", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })

/** fecha "YYYY-MM-DD" (columna date) sin corrimiento de zona */
export const fmtFecha = (fecha: string) =>
  new Date(`${fecha}T12:00:00`).toLocaleDateString("es-CR", { weekday: "short", day: "numeric", month: "short" })

/** YYYY-MM-DD local */
export function hoyISO(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function inicioDelDia(d: Date = new Date()): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function mensajeError(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message)
  return "Intentá de nuevo."
}
