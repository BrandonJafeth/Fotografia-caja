import { describe, expect, it } from "vitest"
import { traerTodo } from "./traerTodo"

/** Simula PostgREST: corta cada respuesta al rango pedido. */
const servidor = (total: number) => {
  const filas = Array.from({ length: total }, (_, i) => i)
  const pedidos: [number, number][] = []
  const pedir = async (desde: number, hasta: number) => {
    pedidos.push([desde, hasta])
    return { data: filas.slice(desde, hasta + 1), error: null }
  }
  return { pedir, pedidos }
}

describe("traerTodo (más de 1000 filas)", () => {
  it("trae 2500 filas en 3 páginas", async () => {
    const { pedir, pedidos } = servidor(2500)
    const filas = await traerTodo(pedir)
    expect(filas).toHaveLength(2500)
    expect(filas.at(-1)).toBe(2499)
    expect(pedidos).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it("justo 1000 filas: pide una página más y para", async () => {
    const { pedir, pedidos } = servidor(1000)
    expect(await traerTodo(pedir)).toHaveLength(1000)
    expect(pedidos).toHaveLength(2)
  })

  it("sin filas", async () => {
    expect(await traerTodo(servidor(0).pedir)).toEqual([])
  })

  it("propaga el error", async () => {
    await expect(traerTodo(async () => ({ data: null, error: new Error("sin señal") }))).rejects.toThrow("sin señal")
  })
})
