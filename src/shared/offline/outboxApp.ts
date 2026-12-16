import { create } from "zustand"
import { createStore, get, set } from "idb-keyval"
import { crearOutbox, type AlmacenOutbox, type Operacion } from "./outbox"

// Base propia (idb-keyval no permite dos stores en la misma base)
const idb = createStore("fotografia-caja-outbox", "keyval")
const CLAVE = "estado"

const almacenIdb: AlmacenOutbox = {
  leer: () => get(CLAVE, idb),
  guardar: (e) => set(CLAVE, e, idb),
}

export const outbox = crearOutbox(almacenIdb)

interface OutboxUI {
  pendientes: Operacion[]
  errores: Operacion[]
  sincronizando: boolean
  ultimaSync: string | null
  cargado: boolean
}

/** Copia del outbox para la UI (contadores, totales con pendientes, lista de errores). */
export const useOutboxStore = create<OutboxUI>(() => ({
  pendientes: [],
  errores: [],
  sincronizando: false,
  ultimaSync: null,
  cargado: false,
}))

outbox.suscribir((e) => useOutboxStore.setState({ pendientes: e.pendientes, errores: e.errores }))
void outbox.obtener().then((e) => useOutboxStore.setState({ ...e, cargado: true }))

export function nuevoId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  // Respaldo para navegadores viejos: UUID v4 con getRandomValues
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
