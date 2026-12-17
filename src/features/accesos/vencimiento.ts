/** Igual que la Edge Function crear-acceso: un acceso temporal dura como mucho 7 días desde ahora. */
export const MAX_HORAS = 24 * 7

/**
 * Sumar horas a un acceso. Si ya venció, se cuenta desde ahora
 * (así "+2 h" a un vencido le da 2 horas de verdad, no 2 horas en el pasado).
 */
export function sumarHoras(expiraEn: string | null, horas: number, ahora = new Date()): Date {
  const base = expiraEn && new Date(expiraEn) > ahora ? new Date(expiraEn) : ahora
  return limitar(new Date(base.getTime() + horas * 3_600_000), ahora)
}

/** No antes de ahora + 5 min ni después del máximo. */
export function limitar(fecha: Date, ahora = new Date()): Date {
  const min = ahora.getTime() + 5 * 60_000
  const max = ahora.getTime() + MAX_HORAS * 3_600_000
  return new Date(Math.min(Math.max(fecha.getTime(), min), max))
}

/** Para <input type="datetime-local">: "YYYY-MM-DDTHH:mm" en hora local. */
export function aInputLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** "en 3 h 20 min", "en 2 días", "venció hace 40 min" */
export function cuantoFalta(expiraEn: string, ahora = new Date()): string {
  const min = Math.round((new Date(expiraEn).getTime() - ahora.getTime()) / 60_000)
  const texto = (m: number) => {
    if (m < 60) return `${m} min`
    if (m < 48 * 60) {
      const h = Math.floor(m / 60)
      const r = m % 60
      return r ? `${h} h ${r} min` : `${h} h`
    }
    return `${Math.round(m / 1440)} días`
  }
  return min >= 0 ? `en ${texto(min)}` : `venció hace ${texto(-min)}`
}
