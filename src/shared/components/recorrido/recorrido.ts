/**
 * Recorrido guiado por pantalla (driver.js, se carga solo cuando se usa).
 * Los pasos apuntan a elementos con data-tour="…"; los que no están visibles se saltan.
 */
import { sileo } from "sileo"

type Lado = "top" | "bottom" | "left" | "right"
interface Paso {
  /** uno o varios data-tour; se usa el primero que esté visible */
  en: string | string[]
  titulo: string
  texto: string
  lado?: Lado
}

const MENU: Paso = {
  en: ["menu", "abrir-menu"],
  titulo: "El menú",
  texto: "Aquí están todas las pantallas. En el teléfono se abre con este botón.",
  lado: "right",
}
const CUENTA: Paso = {
  en: "cuenta",
  titulo: "Tu cuenta",
  texto: "Aquí cerrás sesión y podés volver a ver este recorrido cuando quieras.",
  lado: "bottom",
}
const PENDIENTES: Paso = {
  en: "pendientes",
  titulo: "Ventas por subir",
  texto: "Este número son ventas guardadas en el teléfono que todavía no suben. Se suben solas cuando vuelve la señal.",
  lado: "bottom",
}

const PASOS: Record<string, Paso[]> = {
  "/app/panel": [
    { en: "total-hoy", titulo: "Lo vendido hoy", texto: "La suma de todos los lugares. Se actualiza sola cada minuto.", lado: "bottom" },
    { en: "revisar", titulo: "Para revisar", texto: "Si algo se quedó abierto o falta un encargado, aparece aquí en amarillo.", lado: "bottom" },
    { en: "tareas", titulo: "¿Qué querés hacer?", texto: "Cada botón te lleva directo a esa tarea. No hace falta buscar en el menú.", lado: "top" },
    { en: "lugares", titulo: "Tus lugares", texto: "Tocá uno para ver su turno, sus ventas y su corte de papel.", lado: "top" },
    { en: "lugar", titulo: "Lugar que estás viendo", texto: "Cambiá entre un lugar o “Todos” para ver ventas, eventos y gastos de cada uno.", lado: "bottom" },
    MENU,
    PENDIENTES,
    CUENTA,
  ],
  "/app/vender": [
    { en: "turno", titulo: "El turno", texto: "Las ventas se anotan en este turno. Si hay varios abiertos, “Cambiar” elige otro.", lado: "bottom" },
    { en: "paquetes", titulo: "¿Cuántas fotos?", texto: "Tocá el paquete. El precio ya viene calculado.", lado: "bottom" },
    { en: "cantidad", titulo: "Otra cantidad", texto: "Con − y + o escribiendo el número, para cantidades que no son paquete.", lado: "top" },
    { en: "metodo", titulo: "¿Cómo pagó?", texto: "Efectivo o SINPE. Se queda elegido para la próxima venta.", lado: "top" },
    { en: "registrar", titulo: "Registrar", texto: "Guarda la venta aunque no haya señal. Cuando vuelve, se sube sola.", lado: "top" },
    { en: "ultima-venta", titulo: "¿Te equivocaste?", texto: "Tocá Corregir para cambiar las fotos o la forma de pago, o para anularla con un motivo.", lado: "top" },
    PENDIENTES,
    MENU,
  ],
}

const visible = (sel: string) => {
  const el = document.querySelector<HTMLElement>(`[data-tour="${sel}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

const CLAVE = "fotografia-caja-recorridos"

function vistos(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as string[]
  } catch {
    return []
  }
}

/** Abre el recorrido de la ruta. `aPedido` = lo pidió el usuario (avisa si no hay). */
export async function iniciarRecorrido(ruta: string, aPedido = false) {
  const pasos = (PASOS[ruta] ?? [MENU, CUENTA])
    .map((p) => {
      const el = (Array.isArray(p.en) ? p.en : [p.en]).map(visible).find(Boolean)
      return el ? { p, el } : null
    })
    .filter((x) => x !== null)

  if (pasos.length === 0) {
    if (aPedido) sileo.info({ title: "Esta pantalla no tiene recorrido" })
    return
  }

  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")])
  const d = driver({
    showProgress: true,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Listo",
    popoverClass: "recorrido",
    stagePadding: 6,
    stageRadius: 14,
    smoothScroll: true,
    steps: pasos.map(({ p, el }) => ({
      element: el,
      popover: { title: p.titulo, description: p.texto, side: p.lado, align: "start" as const },
    })),
  })
  d.drive()
}

/** La primera vez que alguien abre esta pantalla, arranca solo (una vez por usuario). */
export function recorridoPrimeraVez(ruta: string, usuarioId: string) {
  const clave = `${usuarioId}:${ruta}`
  const lista = vistos()
  if (lista.includes(clave) || !PASOS[ruta]) return
  localStorage.setItem(CLAVE, JSON.stringify([...lista, clave]))
  void iniciarRecorrido(ruta)
}
