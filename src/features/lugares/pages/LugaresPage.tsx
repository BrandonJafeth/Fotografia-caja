import { useMemo, useState, type FormEvent } from "react"
import { ChevronLeft, ChevronRight, Loader2, MapPin, Plus, Save } from "lucide-react"
import { sileo } from "sileo"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { BotonRecorrido, Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import type { Lugar, ModoExtra, Paquete } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useGuardarLugar, useGuardarPaquete, useLugares, usePaquetes } from "../hooks/useLugares"

const num = (s: string) => Math.max(0, Math.floor(Number(s.replace(/\D/g, ""))) || 0)

/** Paquetes que crea la base al hacer un lugar nuevo (trigger lugar_paquetes_iniciales). */
const PAQUETES_INICIALES = [
  { cantidad: 1, precio: 3000, activo: true },
  { cantidad: 2, precio: 6000, activo: true },
  { cantidad: 3, precio: 9000, activo: true },
  { cantidad: 4, precio: 10000, activo: true },
]

function CampoNumero({
  id,
  etiqueta,
  ayuda,
  valor,
  onCambio,
}: {
  id: string
  etiqueta: string
  ayuda?: string
  valor: string
  onCambio: (v: string) => void
}) {
  return (
    <div className="min-w-0">
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        value={valor}
        onChange={(e) => onCambio(e.target.value.replace(/\D/g, ""))}
        aria-describedby={ayuda ? `${id}-ayuda` : undefined}
        className={campoClass}
      />
      {ayuda && (
        <p id={`${id}-ayuda`} className="mt-1 text-xs leading-snug text-muted-foreground">
          {ayuda}
        </p>
      )}
    </div>
  )
}

/** Una de las dos formas de cobrar cuando llevan más fotos que el paquete más grande, con su ejemplo. */
function OpcionModo({ activa, titulo, ejemplo, onElegir }: { activa: boolean; titulo: string; ejemplo: string; onElegir: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activa}
      onClick={onElegir}
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition active:scale-[0.99]",
        activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
          activa ? "border-primary" : "border-muted-foreground",
        )}
      >
        {activa && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0">
        <span className={cn("block font-semibold", activa ? "text-acento" : "text-foreground")}>{titulo}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{ejemplo}</span>
      </span>
    </button>
  )
}

function FormLugar({ lugar, onGuardado }: { lugar: Lugar | null; onGuardado: (l: Lugar) => void }) {
  const guardar = useGuardarLugar()
  const { data: paquetesLugar = [] } = usePaquetes(lugar?.id ?? null, !!lugar)
  const [nombre, setNombre] = useState(lugar?.nombre ?? "")
  const [precioFoto, setPrecioFoto] = useState(String(lugar?.precio_foto ?? 3000))
  const [precioExtra, setPrecioExtra] = useState(String(lugar?.precio_extra ?? 2500))
  const [modo, setModo] = useState<ModoExtra>(lugar?.modo_extra ?? "por_foto")
  const [costoHoja, setCostoHoja] = useState(String(lugar?.costo_hoja ?? 0))
  const [activo, setActivo] = useState(lugar?.activo ?? true)

  // Ejemplo en vivo: 2 fotos más que el paquete más grande
  const paquetes = lugar ? paquetesLugar.filter((p) => p.lugar_id === lugar.id) : PAQUETES_INICIALES
  const activosPaq = paquetes.filter((p) => p.activo)
  const mayor = activosPaq.reduce((m, p) => (p.cantidad > m.cantidad ? p : m), {
    cantidad: 0,
    precio: 0,
  })
  const nEj = mayor.cantidad + 2
  const reglas = {
    precio_foto: num(precioFoto),
    precio_extra: num(precioExtra),
  }
  const ejPorFoto = calcularPrecio({ ...reglas, modo_extra: "por_foto" }, paquetes, nEj)
  const ejRepetir = calcularPrecio({ ...reglas, modo_extra: "repetir_paquetes" }, paquetes, nEj)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || num(precioFoto) <= 0) return
    try {
      const l = await guardar.mutateAsync({
        id: lugar?.id,
        datos: {
          nombre: nombre.trim(),
          precio_foto: num(precioFoto),
          precio_extra: num(precioExtra),
          modo_extra: modo,
          costo_hoja: num(costoHoja),
          activo,
        },
      })
      sileo.success({
        title: lugar ? "Lugar guardado" : "Lugar creado",
        description: lugar ? undefined : "Con paquetes 1, 2, 3 y 4 fotos",
        duration: 2000,
      })
      onGuardado(l)
    } catch (err) {
      sileo.error({
        title: "No se pudo guardar",
        description: mensajeError(err),
      })
    }
  }

  return (
    <form onSubmit={enviar} data-tour="form-lugar" className="grid gap-3">
      <div>
        <Etiqueta htmlFor="lg-nombre">Nombre del lugar</Etiqueta>
        <input id="lg-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={campoClass} required />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoNumero
          id="lg-foto"
          etiqueta="Precio de una foto suelta (₡)"
          ayuda="Lo que se cobra por foto cuando la cantidad no es un paquete."
          valor={precioFoto}
          onCambio={setPrecioFoto}
        />
        <CampoNumero
          id="lg-hoja"
          etiqueta="Lo que te cuesta cada hoja (₡)"
          ayuda="El papel que se usa. Sirve para calcular la ganancia; el cliente no lo ve."
          valor={costoHoja}
          onCambio={setCostoHoja}
        />
      </div>
      {mayor.cantidad > 0 && (
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-1 text-sm font-medium text-foreground">
            Si llevan más de {mayor.cantidad} fotos (tu paquete más grande), ¿cómo se cobra?
          </legend>
          <div role="radiogroup" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <OpcionModo
              activa={modo === "por_foto"}
              onElegir={() => setModo("por_foto")}
              titulo="Paquete grande + cada foto de más"
              ejemplo={`Ej.: ${nEj} fotos = paquete de ${mayor.cantidad} (${fmtCRC(mayor.precio)}) + 2 × ${fmtCRC(reglas.precio_extra)} = ${fmtCRC(ejPorFoto)}`}
            />
            <OpcionModo
              activa={modo === "repetir_paquetes"}
              onElegir={() => setModo("repetir_paquetes")}
              titulo="Volver a contar por paquetes"
              ejemplo={`Ej.: ${nEj} fotos = paquete de ${mayor.cantidad} + lo que cuestan 2 fotos = ${fmtCRC(ejRepetir)}`}
            />
          </div>
        </fieldset>
      )}
      {modo === "por_foto" && (
        <CampoNumero
          id="lg-extra"
          etiqueta="Precio de cada foto de más (₡)"
          ayuda={`Cada foto que pasa de ${mayor.cantidad || "el paquete más grande"}.`}
          valor={precioExtra}
          onCambio={setPrecioExtra}
        />
      )}
      {lugar && (
        <label className="flex items-center gap-2 text-sm font-medium text-foreground/85">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="size-5 accent-primary" />
          Lugar activo
        </label>
      )}
      <button type="submit" className={botonPrimario} disabled={guardar.isPending || !nombre.trim()}>
        {guardar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {lugar ? "Guardar lugar" : "Crear lugar"}
      </button>
    </form>
  )
}

function FilaPaquete({ paquete }: { paquete: Paquete }) {
  const guardar = useGuardarPaquete()
  const [cantidad, setCantidad] = useState(String(paquete.cantidad))
  const [precio, setPrecio] = useState(String(paquete.precio))
  const cambiado = num(cantidad) !== paquete.cantidad || num(precio) !== paquete.precio

  const guardarCambios = async (activo = paquete.activo) => {
    if (num(cantidad) <= 0 || num(precio) <= 0) return
    try {
      await guardar.mutateAsync({
        id: paquete.id,
        lugar_id: paquete.lugar_id,
        cantidad: num(cantidad),
        precio: num(precio),
        activo,
      })
      sileo.success({
        title: activo ? "Paquete guardado" : "Paquete desactivado",
        duration: 1200,
      })
    } catch (e) {
      sileo.error({
        title: "No se pudo guardar",
        description: mensajeError(e),
      })
    }
  }

  return (
    <li className={cn("grid grid-cols-[5rem_1fr_auto] items-center gap-2 px-3 py-2", !paquete.activo && "apagado [&_input]:text-muted-foreground")}>
      <input
        aria-label="Cantidad"
        inputMode="numeric"
        value={cantidad}
        onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))}
        className={cn(campoClass, "px-2 py-2 text-center")}
      />
      <input
        aria-label="Precio"
        inputMode="numeric"
        value={precio}
        onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
        className={cn(campoClass, "py-2")}
      />
      <div className="flex gap-1">
        {cambiado ? (
          <button
            type="button"
            onClick={() => guardarCambios()}
            disabled={guardar.isPending}
            className="btn-primario rounded-xl px-3 py-2 text-xs font-semibold"
          >
            Guardar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => guardarCambios(!paquete.activo)}
            disabled={guardar.isPending}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {paquete.activo ? "Desactivar" : "Activar"}
          </button>
        )}
      </div>
    </li>
  )
}

function Paquetes({ lugar }: { lugar: Lugar }) {
  const { data: paquetes = [] } = usePaquetes(lugar.id)
  const guardar = useGuardarPaquete()
  const [cantidad, setCantidad] = useState("")
  const [precio, setPrecio] = useState("")
  const [ejemplo, setEjemplo] = useState("6")
  const propios = useMemo(() => paquetes.filter((p) => p.lugar_id === lugar.id), [paquetes, lugar.id])
  const nEjemplo = Math.min(500, Math.max(1, num(ejemplo) || 1))

  const agregar = async (e: FormEvent) => {
    e.preventDefault()
    if (num(cantidad) <= 0 || num(precio) <= 0) return
    try {
      await guardar.mutateAsync({
        lugar_id: lugar.id,
        cantidad: num(cantidad),
        precio: num(precio),
        activo: true,
      })
      setCantidad("")
      setPrecio("")
    } catch (err) {
      sileo.error({
        title: "No se pudo agregar",
        description: mensajeError(err),
      })
    }
  }

  return (
    <div className="grid gap-3">
      <div data-tour="probar-precio" className={cn(panelClass, "p-4 text-center")}>
        <p className="mb-2 text-sm text-muted-foreground">Probá cuánto se cobra: escribí cuántas fotos</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            aria-label="Cuántas fotos (para probar el precio)"
            inputMode="numeric"
            value={ejemplo}
            onChange={(e) => setEjemplo(e.target.value.replace(/\D/g, ""))}
            className="cifra w-16 rounded-xl border border-input bg-background px-2 py-1 text-center text-2xl font-bold text-foreground"
          />
          <span className="text-xl font-bold text-foreground">fotos =</span>
          <span className={cn("text-2xl font-bold", textoVerde)}>{fmtCRC(calcularPrecio(lugar, propios, nEjemplo))}</span>
        </div>
      </div>

      <div data-tour="paquetes" className={cn(panelClass, "overflow-hidden")}>
        <div className="grid grid-cols-[5rem_1fr_auto] gap-2 border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">
          <span>Fotos</span>
          <span>Precio (₡)</span>
          <span />
        </div>
        <ul className="divide-y divide-border">
          {propios.map((p) => (
            <FilaPaquete key={`${p.id}-${p.cantidad}-${p.precio}-${p.activo}`} paquete={p} />
          ))}
        </ul>
        <form onSubmit={agregar} className="grid grid-cols-[5rem_1fr_auto] items-center gap-2 border-t border-border px-3 py-2">
          <input
            aria-label="Cantidad nueva"
            placeholder="Fotos"
            inputMode="numeric"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))}
            className={cn(campoClass, "px-2 py-2 text-center")}
          />
          <input
            aria-label="Precio nuevo"
            placeholder="Precio"
            inputMode="numeric"
            value={precio}
            onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
            className={cn(campoClass, "py-2")}
          />
          <button
            type="submit"
            disabled={guardar.isPending || !cantidad || !precio}
            className="btn-primario flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <Plus className="size-3.5" /> Agregar
          </button>
        </form>
      </div>
      <p className="text-sm text-muted-foreground">
        Si la cantidad tiene paquete, se cobra el paquete. Si no tiene, cada foto a {fmtCRC(lugar.precio_foto)}.{" "}
        {lugar.modo_extra === "por_foto"
          ? `Si pasan del paquete más grande, se cobra ese paquete y cada foto de más a ${fmtCRC(lugar.precio_extra)}.`
          : "Si pasan del paquete más grande, se vuelve a contar por paquetes."}
      </p>
    </div>
  )
}

/** Tarjeta de un lugar en la lista: lo importante a la vista sin tener que abrirlo. */
function TarjetaLugar({ lugar, paquetes, onAbrir }: { lugar: Lugar; paquetes: Paquete[]; onAbrir: () => void }) {
  const activos = paquetes.filter((p) => p.activo).sort((a, b) => a.cantidad - b.cantidad)
  const mayor = activos.at(-1)
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onAbrir}
        className={cn(panelClass, "flex h-full w-full flex-col gap-3 p-4 text-left transition hover:border-primary/50 active:scale-[0.99]", !lugar.activo && "apagado")}
      >
        <span className="flex w-full items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block break-words font-semibold leading-snug text-foreground">{lugar.nombre}</span>
            <span className="block text-sm text-muted-foreground">
              Foto suelta <span className="cifra font-semibold text-foreground">{fmtCRC(lugar.precio_foto)}</span>
              {!lugar.activo && " · inactivo"}
            </span>
          </span>
          <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        </span>

        {activos.length > 0 ? (
          <span className="flex flex-wrap gap-1.5" aria-label="Paquetes">
            {activos.map((p) => (
              <span key={p.id} className="cifra rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground">
                {p.cantidad} {p.cantidad === 1 ? "foto" : "fotos"} · <span className="font-semibold">{fmtCRC(p.precio)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-xs text-aviso">Sin paquetes: todo se cobra por foto suelta</span>
        )}

        <span className="text-xs text-muted-foreground">
          {mayor &&
            (lugar.modo_extra === "por_foto"
              ? `Más de ${mayor.cantidad}: ${fmtCRC(lugar.precio_extra)} cada foto de más`
              : `Más de ${mayor.cantidad}: vuelve a contar por paquetes`)}
          {mayor && " · "}
          Hoja {fmtCRC(lugar.costo_hoja)}
        </span>
      </button>
    </li>
  )
}

export default function LugaresPage() {
  const { data: lugares = [], isLoading } = useLugares()
  const { data: paquetes = [] } = usePaquetes(null)
  const [elegido, setElegido] = useState<string | "nuevo" | null>(null)
  const lugar = elegido && elegido !== "nuevo" ? (lugares.find((l) => l.id === elegido) ?? null) : null
  const ordenados = [...lugares].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))

  const abrir = (id: string | "nuevo" | null) => {
    setElegido(id)
    window.scrollTo({ top: 0 })
  }

  // Detalle: un lugar (o uno nuevo) a pantalla completa, con vuelta a la lista
  if (elegido === "nuevo" || lugar) {
    return (
      <Pagina>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => abrir(null)} className="-ml-2 flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-acento hover:bg-accent">
            <ChevronLeft className="size-4" /> Todos los lugares
          </button>
          <BotonRecorrido compacto />
        </div>
        {lugar ? (
          <>
            <h1 className="titular break-words text-[1.75rem] leading-tight text-foreground">{lugar.nombre}</h1>
            <Panel>
              <FormLugar
                key={`${lugar.id}-${lugar.precio_foto}-${lugar.precio_extra}-${lugar.modo_extra}-${lugar.costo_hoja}-${lugar.activo}`}
                lugar={lugar}
                onGuardado={() => undefined}
              />
            </Panel>
            <h2 className="font-bold text-foreground">Paquetes</h2>
            <p className="-mt-2 text-sm text-muted-foreground">
              Cambiá la cantidad o el precio y tocá Guardar. Un paquete desactivado no se usa al cobrar.
            </p>
            <Paquetes lugar={lugar} />
          </>
        ) : (
          <>
            <h1 className="titular text-[1.75rem] leading-tight text-foreground">Nuevo lugar</h1>
            <Panel>
              <FormLugar lugar={null} onGuardado={(l) => abrir(l.id)} />
            </Panel>
          </>
        )}
      </Pagina>
    )
  }

  return (
    <Pagina>
      <PageHeader
        titulo="Lugares y precios"
        ayuda="Cada lugar tiene sus precios. Un paquete es un precio especial por cierta cantidad de fotos (ej.: 4 fotos por ₡10 000). Lo que no sea paquete se cobra por foto. Tocá un lugar para cambiarlo."
        accion={
          <button type="button" className={cn(botonSecundario, "py-2")} onClick={() => abrir("nuevo")}>
            <Plus className="size-4" /> Lugar
          </button>
        }
      />

      {isLoading && lugares.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : lugares.length === 0 ? (
        <Vacio icono={<MapPin className="size-6" />} titulo="Todavía no hay lugares" texto="Tocá + Lugar para crear el primero." />
      ) : (
        <ul data-tour="lista-lugares" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ordenados.map((l) => (
            <TarjetaLugar key={l.id} lugar={l} paquetes={paquetes.filter((p) => p.lugar_id === l.id)} onAbrir={() => abrir(l.id)} />
          ))}
        </ul>
      )}
    </Pagina>
  )
}
