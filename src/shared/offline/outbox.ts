/**
 * Cola de operaciones (outbox) para trabajar sin señal.
 *
 * - Las operaciones se guardan en orden (IndexedDB en la app, memoria en pruebas).
 * - Una operación sale de "pendientes" solo cuando el servidor la confirmó.
 * - Si el servidor la rechaza (no reintentable) pasa a "errores"; nunca se borra sola.
 * - Si falla por red se detiene la vuelta (para respetar el orden) y se reintenta luego.
 * - Solo corre un proceso de sincronización a la vez.
 */
import type { MetodoPago } from "@/shared/types/database.types"

interface OpBase {
  /** id de la operación (para ventas y gastos es el mismo id de la fila) */
  id: string
  /** usuario que la registró en este teléfono */
  usuario_id: string
  creada_en: string
  intentos: number
  error?: string
}

export interface OpVenta extends OpBase {
  tipo: "venta"
  datos: { id: string; turno_id: string; cantidad: number; metodo: MetodoPago; vendida_en: string }
  /** solo para mostrar en pantalla mientras no se sube (el servidor recalcula total) */
  extra: { lugar_id: string; total: number }
}

export interface OpGasto extends OpBase {
  tipo: "gasto"
  datos: { id: string; evento_id: string; concepto: string; monto: number }
  extra: { lugar_id: string }
}

export interface OpCorte extends OpBase {
  tipo: "corte"
  datos: {
    p_turno: string
    p_papel_inicial: number | null
    p_papel_sucio: number | null
    p_papel_final: number | null
    p_cerrar: boolean
  }
}

/**
 * Corrige una venta que ya subió: el servidor la anula y crea `p_nueva` con lo correcto
 * (rpc corregir_venta). Con p_cantidad = 0 solo la anula.
 */
export interface OpCorreccion extends OpBase {
  tipo: "correccion"
  datos: { p_venta: string; p_nueva: string; p_cantidad: number; p_metodo: MetodoPago; p_motivo: string | null }
  /** para mostrar mientras no sube */
  extra: { lugar_id: string; turno_id: string; vendida_en: string; total: number; antes: { cantidad: number; total: number; metodo: MetodoPago } }
}

export type Operacion = OpVenta | OpGasto | OpCorte | OpCorreccion
type SinControl<T> = Omit<T, "intentos" | "creada_en" | "error">
export type NuevaOperacion = SinControl<OpVenta> | SinControl<OpGasto> | SinControl<OpCorte> | SinControl<OpCorreccion>

/** Resultado de tocar una venta que todavía no subió. */
export type ResultadoCambioLocal = "ok" | "subiendo" | "no-existe"

export interface EstadoOutbox {
  pendientes: Operacion[]
  errores: Operacion[]
}

export interface AlmacenOutbox {
  leer(): Promise<EstadoOutbox | undefined>
  guardar(estado: EstadoOutbox): Promise<void>
}

export type ResultadoEnvio = { ok: true } | { ok: false; reintentable: boolean; mensaje: string }
export type Enviador = (op: Operacion) => Promise<ResultadoEnvio>

export interface ResultadoSync {
  subidas: number
  conError: number
  pendientes: number
  /** true si la vuelta se detuvo por un error de red */
  detenidaPorRed: boolean
}

export const MENSAJE_OTRO_USUARIO = "Registrada por otro usuario en este teléfono"

export function almacenEnMemoria(inicial?: EstadoOutbox): AlmacenOutbox {
  let dato: EstadoOutbox | undefined = inicial ? structuredClone(inicial) : undefined
  return {
    leer: async () => (dato ? structuredClone(dato) : undefined),
    guardar: async (e) => {
      dato = structuredClone(e)
    },
  }
}

export function crearOutbox(almacen: AlmacenOutbox) {
  let cadena: Promise<unknown> = Promise.resolve()
  let syncEnCurso: Promise<ResultadoSync> | null = null
  /** id de la operación que se está mandando ahora mismo (no se puede tocar) */
  let enviando: string | null = null
  const oyentes = new Set<(e: EstadoOutbox) => void>()

  const vacio = (): EstadoOutbox => ({ pendientes: [], errores: [] })

  /** Serializa lecturas-escrituras para no perder operaciones agregadas durante una sync. */
  function mutar<T>(fn: (e: EstadoOutbox) => T): Promise<T> {
    const p = cadena.then(async () => {
      const estado = (await almacen.leer()) ?? vacio()
      const r = fn(estado)
      await almacen.guardar(estado)
      oyentes.forEach((o) => o(structuredClone(estado)))
      return r
    })
    cadena = p.catch(() => undefined)
    return p
  }

  async function obtener(): Promise<EstadoOutbox> {
    await cadena
    return (await almacen.leer()) ?? vacio()
  }

  function agregar(op: NuevaOperacion): Promise<Operacion> {
    const completa = { ...op, intentos: 0, creada_en: new Date().toISOString() } as Operacion
    return mutar((e) => {
      e.pendientes.push(completa)
      return completa
    })
  }

  function moverAErrores(id: string, mensaje: string) {
    return mutar((e) => {
      const i = e.pendientes.findIndex((o) => o.id === id)
      if (i < 0) return
      const [op] = e.pendientes.splice(i, 1)
      e.errores.push({ ...op, intentos: op.intentos + 1, error: mensaje })
    })
  }

  function quitar(id: string) {
    return mutar((e) => {
      e.pendientes = e.pendientes.filter((o) => o.id !== id)
    })
  }

  function marcarIntento(id: string, mensaje: string) {
    return mutar((e) => {
      const op = e.pendientes.find((o) => o.id === id)
      if (op) {
        op.intentos += 1
        op.error = mensaje
      }
    })
  }

  async function correrSync(enviar: Enviador, usuarioId: string): Promise<ResultadoSync> {
    let subidas = 0
    let conError = 0
    let detenidaPorRed = false
    const vistos = new Set<string>()

    for (;;) {
      const { pendientes } = await obtener()
      const op = pendientes.find((o) => !vistos.has(o.id))
      if (!op) break
      vistos.add(op.id)

      if (op.usuario_id !== usuarioId) {
        await moverAErrores(op.id, MENSAJE_OTRO_USUARIO)
        conError++
        continue
      }

      let r: ResultadoEnvio
      enviando = op.id
      try {
        r = await enviar(op)
      } catch (err) {
        r = { ok: false, reintentable: true, mensaje: err instanceof Error ? err.message : String(err) }
      } finally {
        enviando = null
      }

      if (r.ok) {
        await quitar(op.id)
        subidas++
      } else if (r.reintentable) {
        await marcarIntento(op.id, r.mensaje)
        detenidaPorRed = true
        break
      } else {
        await moverAErrores(op.id, r.mensaje)
        conError++
      }
    }

    const { pendientes } = await obtener()
    return { subidas, conError, pendientes: pendientes.length, detenidaPorRed }
  }

  /** Un solo proceso a la vez: si ya hay uno corriendo devuelve ese mismo. */
  function sincronizar(enviar: Enviador, usuarioId: string): Promise<ResultadoSync> {
    if (!syncEnCurso) {
      syncEnCurso = correrSync(enviar, usuarioId).finally(() => {
        syncEnCurso = null
      })
    }
    return syncEnCurso
  }

  /** Devuelve una operación con error a la cola (a nombre del usuario actual). */
  function reintentarError(id: string, usuarioId: string) {
    return mutar((e) => {
      const i = e.errores.findIndex((o) => o.id === id)
      if (i < 0) return
      const [op] = e.errores.splice(i, 1)
      e.pendientes.push({ ...op, usuario_id: usuarioId, error: undefined })
    })
  }

  /**
   * Cambia cantidad/método de una venta que todavía no subió (pendiente o con error).
   * No toca la que se está mandando en este momento: el servidor ya podría tenerla.
   */
  function editarVenta(
    id: string,
    cambios: { cantidad: number; metodo: MetodoPago; total: number },
  ): Promise<ResultadoCambioLocal> {
    return mutar((e) => {
      if (enviando === id) return "subiendo"
      const op = [...e.pendientes, ...e.errores].find((o) => o.id === id)
      if (!op || op.tipo !== "venta") return "no-existe"
      op.datos.cantidad = cambios.cantidad
      op.datos.metodo = cambios.metodo
      op.extra.total = cambios.total
      return "ok"
    })
  }

  /** Borra una venta que todavía no subió (ej. se registró dos veces). */
  function quitarVenta(id: string): Promise<ResultadoCambioLocal> {
    return mutar((e) => {
      if (enviando === id) return "subiendo"
      const antes = e.pendientes.length + e.errores.length
      const esVenta = (o: Operacion) => !(o.id === id && o.tipo === "venta")
      e.pendientes = e.pendientes.filter(esVenta)
      e.errores = e.errores.filter(esVenta)
      return e.pendientes.length + e.errores.length < antes ? "ok" : "no-existe"
    })
  }

  function descartarError(id: string) {
    return mutar((e) => {
      e.errores = e.errores.filter((o) => o.id !== id)
    })
  }

  function suscribir(oyente: (e: EstadoOutbox) => void) {
    oyentes.add(oyente)
    return () => {
      oyentes.delete(oyente)
    }
  }

  return {
    agregar,
    obtener,
    sincronizar,
    reintentarError,
    descartarError,
    editarVenta,
    quitarVenta,
    suscribir,
    get sincronizando() {
      return syncEnCurso !== null
    },
  }
}

export type Outbox = ReturnType<typeof crearOutbox>
