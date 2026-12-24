import { beforeEach, describe, expect, it, vi } from "vitest"
import { almacenEnMemoria, crearOutbox, type OpCorreccion, type OpVenta } from "./outbox"

const upsert = vi.fn()
const rpc = vi.fn()
vi.mock("@/shared/lib/supabase", () => ({ supabase: { from: () => ({ upsert }), rpc } }))
vi.mock("@/shared/lib/queryClient", () => ({ queryClient: { invalidateQueries: vi.fn() } }))
const caja = { outbox: crearOutbox(almacenEnMemoria()) }
vi.mock("./outboxApp", () => ({
  get outbox() {
    return caja.outbox
  },
  useOutboxStore: { setState: vi.fn() },
}))
const { enviarOperacion } = await import("./sync")
const { reportarRechazadas } = await import("./rechazadas")

const venta = (id: string): OpVenta => ({
  tipo: "venta", id, usuario_id: "caja", creada_en: "2026-12-23T18:00:00Z", intentos: 1, error: "El turno ya estaba cerrado",
  datos: { id, turno_id: "t", cantidad: 2, metodo: "efectivo", vendida_en: "2026-12-23T18:00:00Z", cobrado: 6000 },
  extra: { lugar_id: "l", total: 6000 },
})
const correccion: OpCorreccion = {
  tipo: "correccion", id: "c", usuario_id: "caja", creada_en: "2026-12-23T18:00:00Z", intentos: 0,
  datos: { p_venta: "a", p_nueva: "b", p_cantidad: 1, p_metodo: "sinpe", p_motivo: null, p_cobrado: 3000 },
  extra: { lugar_id: "l", turno_id: "t", vendida_en: "2026-12-23T18:00:00Z", total: 3000, antes: { cantidad: 2, total: 6000, metodo: "efectivo" } },
}
const bien = { error: null, status: 201 }

beforeEach(() => {
  upsert.mockReset()
  rpc.mockReset()
})

describe("precio cobrado", () => {
  it("manda lo que cobró el teléfono", async () => {
    upsert.mockResolvedValue(bien)
    expect(await enviarOperacion(venta("a"))).toEqual({ ok: true })
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert.mock.calls[0][0].cobrado).toBe(6000)
  })
  it("base sin el SQL 009: la venta y la corrección suben igual, sin ese dato", async () => {
    upsert.mockResolvedValueOnce({ error: { code: "PGRST204", message: "Could not find the 'cobrado' column" }, status: 400 }).mockResolvedValueOnce(bien)
    expect(await enviarOperacion(venta("a"))).toEqual({ ok: true })
    expect(JSON.parse(JSON.stringify(upsert.mock.calls[1][0]))).not.toHaveProperty("cobrado")
    rpc.mockResolvedValueOnce({ error: { code: "PGRST202", message: "Could not find the function" }, status: 404 }).mockResolvedValueOnce(bien)
    expect(await enviarOperacion(correccion)).toEqual({ ok: true })
    expect(JSON.parse(JSON.stringify(rpc.mock.calls[1][1]))).not.toHaveProperty("p_cobrado")
  })
})

describe("reportarRechazadas", () => {
  const conErrores = (...ids: string[]) => {
    caja.outbox = crearOutbox(almacenEnMemoria({ pendientes: [], errores: ids.map(venta) }))
  }
  it("avisa de cada una y quita solo las que ya se resolvieron", async () => {
    conErrores("a", "b")
    rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null })
    expect(await reportarRechazadas()).toBe(1)
    expect(rpc.mock.calls[0]).toEqual(["reportar_rechazada", expect.objectContaining({ p_id: "a", p_cajero: "caja", p_total: 6000 })])
    expect((await caja.outbox.obtener()).errores.map((o) => o.id)).toEqual(["b"])
  })
  it("si falla (sin señal o sin SQL 009) no se pierde ninguna", async () => {
    conErrores("a")
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "x" } })
    expect(await reportarRechazadas()).toBe(0)
    expect((await caja.outbox.obtener()).errores).toHaveLength(1)
  })
})
