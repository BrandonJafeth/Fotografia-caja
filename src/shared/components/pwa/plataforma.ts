export function esIOS(): boolean {
  if (typeof navigator === "undefined") return false
  const ua = navigator.userAgent
  // iPadOS se presenta como Mac con pantalla táctil
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
}

export function esStandalone(): boolean {
  if (typeof window === "undefined") return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches
}

/** Pide que el navegador no borre IndexedDB/localStorage por falta de espacio. */
export async function pedirAlmacenamientoPersistente() {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export function esAndroid(): boolean {
  return typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)
}

/** En iPhone solo Safari puede instalar (Chrome, Firefox o el navegador de WhatsApp no). */
export function esSafariIOS(): boolean {
  if (!esIOS()) return false
  const ua = navigator.userAgent
  return /safari/i.test(ua) && !/crios|fxios|edgios|opios|gsa\/|fban|fbav|instagram|whatsapp/i.test(ua)
}

// ---------- Instalación en Android / Chrome (evento beforeinstallprompt) ----------

interface EventoInstalar extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

let eventoInstalar: EventoInstalar | null = null
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

/** Llamar una vez al arrancar: Chrome dispara el evento temprano y se pierde si nadie escucha. */
export function escucharInstalacion() {
  if (typeof window === "undefined") return
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    eventoInstalar = e as EventoInstalar
    avisar()
  })
  window.addEventListener("appinstalled", () => {
    eventoInstalar = null
    avisar()
  })
}

export function suscribirInstalacion(f: () => void) {
  oyentes.add(f)
  return () => {
    oyentes.delete(f)
  }
}

export const hayInstalador = () => eventoInstalar !== null

/** Abre el diálogo nativo de Chrome. Devuelve true si la persona aceptó. */
export async function instalarApp(): Promise<boolean> {
  const e = eventoInstalar
  if (!e) return false
  await e.prompt()
  const { outcome } = await e.userChoice
  eventoInstalar = null
  avisar()
  return outcome === "accepted"
}
