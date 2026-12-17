import { describe, expect, it } from "vitest"
import {
  almacenEnMemoria,
  crearOutbox,
  MENSAJE_OTRO_USUARIO,
  type Enviador,
  type NuevaOperacion,
  type OpVenta,
} from "./outbox"
import { clasificarError } from "./clasificarError"

const USUARIO = "u-1"

function venta(id: string, cantidad = 1): NuevaOperacion {
  return {
    tipo: "venta",
    id,
    usuario_id: USUARIO,
    datos: { id, turno_id: "t-1", cantidad, metodo: "efectivo", vendida_en: new Date().toISOString() },
    extra: { lugar_id: "l-1", total: cantidad * 3000 },
  }
}

/** Servidor falso que se comporta como upsert(..., { onConflict: 'id', ignoreDuplicates: true }) */
function servidorFalso() {
  const filas = new Map<string, OpVenta["datos"]>()
  let llamadas = 0
  return {
    filas,
    get llamadas() {
      return llamadas
    },
    /** guarda la fila y aun así responde error de red la primera vez (respuesta perdida) */
    enviarQueFallaPrimeraVez(): Enviador {
      let primera = true
      return async (op) => {
        llamadas++
        if (op.tipo === "venta" && !filas.has(op.datos.id)) filas.set(op.datos.id, op.datos)
        if (primera) {
          primera = false
          return clasificarError({ message: "TypeError: Failed to fetch" }, 0)
        }
        return { ok: true }
      }
    },
  }
}

describe("outbox", () => {
  it("agrega operaciones en orden y las persiste", async () => {
    const almacen = almacenEnMemoria()
    const ob = crearOutbox(almacen)
    await ob.agregar(venta("a"))
    await ob.agregar(venta("b", 3))

    const otraInstancia = crearOutbox(almacen) // como al recargar la página
    const { pendientes, errores } = await otraInstancia.obtener()
    expect(pendientes.map((o) => o.id)).toEqual(["a", "b"])
    expect(pendientes[0].intentos).toBe(0)
    expect(errores).toEqual([])
  })

  it("si falla la red la primera vez, reintenta sin duplicar", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    const servidor = servidorFalso()
    const enviar = servidor.enviarQueFallaPrimeraVez()
    for (const id of ["v1", "v2", "v3", "v4", "v5"]) await ob.agregar(venta(id))

    const r1 = await ob.sincronizar(enviar, USUARIO)
    expect(r1.detenidaPorRed).toBe(true)
    expect(r1.subidas).toBe(0)
    expect(r1.pendientes).toBe(5) // la primera NO se quitó aunque el servidor la guardó
    const tras1 = await ob.obtener()
    expect(tras1.pendientes[0].intentos).toBe(1)

    const r2 = await ob.sincronizar(enviar, USUARIO)
    expect(r2.subidas).toBe(5)
    expect(r2.pendientes).toBe(0)
    expect(servidor.filas.size).toBe(5) // sin duplicados
    expect(servidor.llamadas).toBe(6)
  })

  it("un error no reintentable pasa a 'con error' y sigue con las demás", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("ok-1"))
    await ob.agregar(venta("mala"))
    await ob.agregar(venta("ok-2"))

    const enviar: Enviador = async (op) =>
      op.id === "mala"
        ? clasificarError({ message: "El turno ya estaba cerrado cuando se hizo la venta", code: "P0001" }, 400)
        : { ok: true }

    const r = await ob.sincronizar(enviar, USUARIO)
    expect(r).toMatchObject({ subidas: 2, conError: 1, pendientes: 0, detenidaPorRed: false })
    const { errores } = await ob.obtener()
    expect(errores).toHaveLength(1)
    expect(errores[0].id).toBe("mala")
    expect(errores[0].error).toMatch(/cerrado/)
  })

  it("una operación con error se puede reintentar", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("x"))
    await ob.sincronizar(async () => clasificarError({ message: "violates row-level security", code: "42501" }, 403), USUARIO)
    expect((await ob.obtener()).errores).toHaveLength(1)

    await ob.reintentarError("x", USUARIO)
    const r = await ob.sincronizar(async () => ({ ok: true }), USUARIO)
    expect(r.subidas).toBe(1)
    expect(await ob.obtener()).toEqual({ pendientes: [], errores: [] })
  })

  it("solo corre una sincronización a la vez", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    for (const id of ["a", "b", "c"]) await ob.agregar(venta(id))
    const enviados: string[] = []
    const enviar: Enviador = async (op) => {
      enviados.push(op.id)
      await new Promise((r) => setTimeout(r, 5))
      return { ok: true }
    }
    const [r1, r2] = await Promise.all([ob.sincronizar(enviar, USUARIO), ob.sincronizar(enviar, USUARIO)])
    expect(r1).toBe(r2)
    expect(enviados).toEqual(["a", "b", "c"])
  })

  it("no pierde ventas agregadas mientras sincroniza", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a"))
    let agregada = false
    const enviar: Enviador = async () => {
      if (!agregada) {
        agregada = true
        await ob.agregar(venta("durante"))
      }
      return { ok: true }
    }
    const r = await ob.sincronizar(enviar, USUARIO)
    expect(r.subidas).toBe(2)
    expect((await ob.obtener()).pendientes).toEqual([])
  })

  it("una operación de otro usuario no se sube a nombre del actual", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar({ ...venta("ajena"), usuario_id: "otro" } as NuevaOperacion)
    let llamadas = 0
    await ob.sincronizar(async () => {
      llamadas++
      return { ok: true }
    }, USUARIO)
    expect(llamadas).toBe(0)
    const { errores } = await ob.obtener()
    expect(errores[0].error).toBe(MENSAJE_OTRO_USUARIO)
  })

  it("un enviador que lanza excepción se trata como reintentable", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a"))
    const r = await ob.sincronizar(async () => {
      throw new Error("Load failed")
    }, USUARIO)
    expect(r.detenidaPorRed).toBe(true)
    expect((await ob.obtener()).pendientes).toHaveLength(1)
  })
})

describe("outbox: corregir ventas que no subieron", () => {
  it("edita cantidad, método y total de una pendiente", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a", 1))
    expect(await ob.editarVenta("a", { cantidad: 3, metodo: "sinpe", total: 7000 })).toBe("ok")
    const op = (await ob.obtener()).pendientes[0] as OpVenta
    expect(op.datos).toMatchObject({ cantidad: 3, metodo: "sinpe" })
    expect(op.extra.total).toBe(7000)
  })

  it("edita una venta con error y se puede reintentar", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a", 1))
    await ob.sincronizar(async () => ({ ok: false, reintentable: false, mensaje: "rechazada" }), USUARIO)
    expect(await ob.editarVenta("a", { cantidad: 2, metodo: "efectivo", total: 5000 })).toBe("ok")
    expect(((await ob.obtener()).errores[0] as OpVenta).datos.cantidad).toBe(2)
  })

  it("borra una pendiente y no la sube", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a"))
    await ob.agregar(venta("b"))
    expect(await ob.quitarVenta("a")).toBe("ok")
    expect(await ob.quitarVenta("zzz")).toBe("no-existe")
    const subidas: string[] = []
    await ob.sincronizar(async (op) => (subidas.push(op.id), { ok: true }), USUARIO)
    expect(subidas).toEqual(["b"])
  })

  it("no deja tocar la venta que se está subiendo en ese momento", async () => {
    const ob = crearOutbox(almacenEnMemoria())
    await ob.agregar(venta("a", 1))
    let soltar!: () => void
    const enviada = new Promise<void>((r) => (soltar = r))
    let recibida: OpVenta["datos"] | null = null
    const sync = ob.sincronizar(async (op) => {
      if (op.tipo === "venta") recibida = { ...op.datos }
      await enviada
      return { ok: true }
    }, USUARIO)
    await new Promise((r) => setTimeout(r, 0))
    expect(await ob.editarVenta("a", { cantidad: 9, metodo: "sinpe", total: 1 })).toBe("subiendo")
    expect(await ob.quitarVenta("a")).toBe("subiendo")
    soltar()
    await sync
    expect(recibida!.cantidad).toBe(1)
    expect((await ob.obtener()).pendientes).toEqual([])
  })
})

describe("clasificarError", () => {
  it("red y 5xx son reintentables; rechazos del servidor no", () => {
    expect(clasificarError(null)).toEqual({ ok: true })
    expect(clasificarError({ message: "TypeError: Load failed" }, 0)).toMatchObject({ reintentable: true })
    expect(clasificarError({ message: "upstream" }, 503)).toMatchObject({ reintentable: true })
    expect(clasificarError({ message: "JWT expired", code: "PGRST303" }, 401)).toMatchObject({ reintentable: true })
    expect(clasificarError({ message: "new row violates row-level security policy", code: "42501" }, 403)).toMatchObject({
      reintentable: false,
    })
    expect(clasificarError({ message: "Turno no existe", code: "P0001" }, 400)).toMatchObject({ reintentable: false })
  })
})
