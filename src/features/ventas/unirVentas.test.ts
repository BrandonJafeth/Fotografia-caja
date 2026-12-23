import { describe, expect, it } from "vitest"
import type { OpCorreccion, OpVenta } from "@/shared/offline/outbox"
import { calcularTotales, corregibleDeAnulada, fueCorregida, MOTIVO_CORRECCION_LOCAL, porVendedor, sePuedeCorregir, unirVentas, type VentaServidor } from "./unirVentas"

const servidor: VentaServidor = {
  id: "v1",
  turno_id: "t1",
  lugar_id: "l1",
  cantidad: 3,
  total: 7000,
  metodo: "efectivo",
  vendida_en: "2026-12-16T18:00:00.000Z",
  anulada: false,
  motivo_anulacion: null,
  cajero_id: "u1",
}

describe("quién vendió", () => {
  it("suma por persona y no cuenta las anuladas", () => {
    const vs = unirVentas([servidor, { ...servidor, id: "v3", cajero_id: "u2", total: 9000 }, { ...servidor, id: "v4", anulada: true }], [pendiente], [], () => true)
    expect(porVendedor(vs).map((f) => [f.cajero_id, f.ventas, f.total])).toEqual([["u1", 2, 10000], ["u2", 1, 9000]])
  })

  it("una corrección hecha por otro sigue siendo de quien vendió", () => {
    const vs = unirVentas([servidor], [], [], () => true, [{ ...correccion(1, 3000), usuario_id: "jefe" }])
    expect(vs.find((v) => v.id === "v1b")?.cajero_id).toBe("u1")
  })
})

const pendiente: OpVenta = {
  tipo: "venta",
  id: "v2",
  usuario_id: "u1",
  creada_en: "2026-12-16T18:05:00.000Z",
  intentos: 0,
  datos: { id: "v2", turno_id: "t1", cantidad: 1, metodo: "sinpe", vendida_en: "2026-12-16T18:05:00.000Z" },
  extra: { lugar_id: "l1", total: 3000 },
}

function correccion(cantidad: number, total: number): OpCorreccion {
  return {
    tipo: "correccion",
    id: "c1",
    usuario_id: "u1",
    creada_en: "2026-12-16T18:10:00.000Z",
    intentos: 0,
    datos: { p_venta: "v1", p_nueva: "v1b", p_cantidad: cantidad, p_metodo: "sinpe", p_motivo: null },
    extra: {
      lugar_id: "l1",
      turno_id: "t1",
      vendida_en: servidor.vendida_en,
      total,
      antes: { cantidad: 3, total: 7000, metodo: "efectivo" },
    },
  }
}

const delTurno = (o: { turno_id: string }) => o.turno_id === "t1"

describe("unirVentas", () => {
  it("ya subida la corrección: la vigente va arriba de la corregida aunque tengan la misma hora", () => {
    // el servidor puede devolverlas en cualquier orden (mismo vendida_en, desempata por id)
    const vieja = { ...servidor, id: "zzz", anulada: true, motivo_anulacion: "Corregida: antes 3 fotos, efectivo" }
    const nueva = { ...servidor, id: "aaa", cantidad: 2, total: 5000 }
    for (const orden of [[vieja, nueva], [nueva, vieja]]) {
      const lista = unirVentas(orden, [], [], () => true)
      expect(lista.map((v) => v.id)).toEqual(["aaa", "zzz"])
    }
    expect(fueCorregida(vieja)).toBe(true)
    expect(fueCorregida({ ...vieja, motivo_anulacion: "Se registró dos veces (antes 3 fotos, efectivo)" })).toBe(false)
  })

  it("junta servidor y cola sin duplicar", () => {
    const ventas = unirVentas([servidor, { ...servidor, id: "v2" }], [pendiente], [], delTurno)
    expect(ventas.map((v) => v.id).sort()).toEqual(["v1", "v2"])
  })

  it("una corrección pendiente anula la vieja y suma la nueva", () => {
    const ventas = unirVentas([servidor], [pendiente], [], delTurno, [correccion(2, 5000)])
    const vieja = ventas.find((v) => v.id === "v1")!
    expect(vieja).toMatchObject({ anulada: true, motivo_anulacion: MOTIVO_CORRECCION_LOCAL, corrigiendo: true })
    expect(sePuedeCorregir(vieja)).toBe(false)
    expect(ventas.find((v) => v.id === "v1b")).toMatchObject({ cantidad: 2, total: 5000, estado: "pendiente", metodo: "sinpe" })
    expect(calcularTotales(ventas)).toMatchObject({ ventas: 2, fotos: 3, total: 8000, sinpe: 8000, efectivo: 0 })
  })

  it("anular (cantidad 0) deja la venta en la lista, anulada, y fuera de los totales", () => {
    const ventas = unirVentas([servidor], [], [], delTurno, [correccion(0, 0)])
    expect(ventas).toHaveLength(1)
    expect(ventas[0]).toMatchObject({ id: "v1", anulada: true })
    expect(calcularTotales(ventas).total).toBe(0)
  })

  it("anular una venta que todavía no subió también la deja registrada", () => {
    const anulaPendiente = { ...correccion(0, 0), datos: { ...correccion(0, 0).datos, p_venta: "v2" } }
    const ventas = unirVentas([], [pendiente], [], delTurno, [anulaPendiente])
    expect(ventas).toHaveLength(1)
    expect(ventas[0]).toMatchObject({ id: "v2", anulada: true, estado: "pendiente", corrigiendo: true })
    expect(calcularTotales(ventas).ventas).toBe(0)
  })

  it("super admin: desde la corregida se abre la vigente; una anulada se puede volver a poner", () => {
    const vieja = { ...servidor, anulada: true, motivo_anulacion: "Corregida: antes 3 fotos, efectivo" }
    const nueva = { ...servidor, id: "v1b", cantidad: 2, total: 5000 }
    const lista = unirVentas([vieja, nueva], [], [], delTurno)
    expect(corregibleDeAnulada(lista.find((v) => v.id === "v1")!, lista)?.id).toBe("v1b")
    expect(corregibleDeAnulada(lista.find((v) => v.id === "v1b")!, lista)).toBeNull()

    // se corrigió y después se anuló: se recupera desde la última, no desde la primera
    const anulada = { ...nueva, anulada: true, motivo_anulacion: "error (antes 2 fotos, efectivo)" }
    const lista2 = unirVentas([vieja, anulada], [], [], delTurno)
    expect(corregibleDeAnulada(lista2.find((v) => v.id === "v1")!, lista2)).toBeNull()
    expect(corregibleDeAnulada(lista2.find((v) => v.id === "v1b")!, lista2)?.id).toBe("v1b")
  })

  it("recuperar una anulada: mientras sube, suma la nueva y no deja repetirlo", () => {
    const anulada = { ...servidor, anulada: true, motivo_anulacion: "error (antes 3 fotos, efectivo)" }
    const lista = unirVentas([anulada], [], [], delTurno, [correccion(2, 5000)])
    const vieja = lista.find((v) => v.id === "v1")!
    expect(vieja).toMatchObject({ corrigiendo: true, motivo_anulacion: anulada.motivo_anulacion })
    expect(calcularTotales(lista)).toMatchObject({ ventas: 1, total: 5000 })
  })

  it("una venta rechazada por el servidor no se corrige (se reintenta o descarta)", () => {
    const [v] = unirVentas([], [], [pendiente], delTurno)
    expect(sePuedeCorregir(v)).toBe(false)
  })
})
