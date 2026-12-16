import { useMemo, useState, type FormEvent } from "react"
import { Loader2, MapPin, Plus, Save } from "lucide-react"
import { sileo } from "sileo"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import type { Lugar, ModoExtra, Paquete } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useGuardarLugar, useGuardarPaquete, useLugares, usePaquetes } from "../hooks/useLugares"

const num = (s: string) => Math.max(0, Math.floor(Number(s.replace(/\D/g, ""))) || 0)

function CampoNumero({ id, etiqueta, valor, onCambio }: { id: string; etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  return (
    <div>
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      <input id={id} inputMode="numeric" pattern="[0-9]*" value={valor} onChange={(e) => onCambio(e.target.value.replace(/\D/g, ""))} className={campoClass} />
    </div>
  )
}

function FormLugar({ lugar, onGuardado }: { lugar: Lugar | null; onGuardado: (l: Lugar) => void }) {
  const guardar = useGuardarLugar()
  const [nombre, setNombre] = useState(lugar?.nombre ?? "")
  const [precioFoto, setPrecioFoto] = useState(String(lugar?.precio_foto ?? 3000))
  const [precioExtra, setPrecioExtra] = useState(String(lugar?.precio_extra ?? 2500))
  const [modo, setModo] = useState<ModoExtra>(lugar?.modo_extra ?? "por_foto")
  const [costoHoja, setCostoHoja] = useState(String(lugar?.costo_hoja ?? 0))
  const [activo, setActivo] = useState(lugar?.activo ?? true)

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
      sileo.success({ title: lugar ? "Lugar guardado" : "Lugar creado", description: lugar ? undefined : "Con paquetes 1, 2, 3 y 4 fotos", duration: 2000 })
      onGuardado(l)
    } catch (err) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(err) })
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-3">
      <div>
        <Etiqueta htmlFor="lg-nombre">Nombre del lugar</Etiqueta>
        <input id="lg-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={campoClass} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CampoNumero id="lg-foto" etiqueta="Precio por foto (₡)" valor={precioFoto} onCambio={setPrecioFoto} />
        <CampoNumero id="lg-hoja" etiqueta="Costo por hoja (₡)" valor={costoHoja} onCambio={setCostoHoja} />
      </div>
      <div>
        <Etiqueta>Más fotos que el paquete mayor</Etiqueta>
        <div className="flex gap-1 rounded-2xl bg-gray-100/60 p-1 dark:bg-white/5">
          <button type="button" onClick={() => setModo("por_foto")} className={cn(pildora(modo === "por_foto"), "flex-1")}>
            Precio extra c/u
          </button>
          <button type="button" onClick={() => setModo("repetir_paquetes")} className={cn(pildora(modo === "repetir_paquetes"), "flex-1")}>
            Repetir paquetes
          </button>
        </div>
      </div>
      {modo === "por_foto" && <CampoNumero id="lg-extra" etiqueta="Precio por foto extra (₡)" valor={precioExtra} onCambio={setPrecioExtra} />}
      {lugar && (
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-white/70">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="size-5 accent-[#5B732E]" />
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
      await guardar.mutateAsync({ id: paquete.id, lugar_id: paquete.lugar_id, cantidad: num(cantidad), precio: num(precio), activo })
      sileo.success({ title: activo ? "Paquete guardado" : "Paquete desactivado", duration: 1200 })
    } catch (e) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(e) })
    }
  }

  return (
    <li className={cn("grid grid-cols-[5rem_1fr_auto] items-center gap-2 px-3 py-2", !paquete.activo && "opacity-50")}>
      <input aria-label="Cantidad" inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))} className={cn(campoClass, "px-2 py-2 text-center")} />
      <input aria-label="Precio" inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))} className={cn(campoClass, "py-2")} />
      <div className="flex gap-1">
        {cambiado ? (
          <button type="button" onClick={() => guardarCambios()} disabled={guardar.isPending} className="rounded-xl bg-[#5B732E] px-3 py-2 text-xs font-semibold text-white">
            Guardar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => guardarCambios(!paquete.activo)}
            disabled={guardar.isPending}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/60 dark:hover:bg-white/10"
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
      await guardar.mutateAsync({ lugar_id: lugar.id, cantidad: num(cantidad), precio: num(precio), activo: true })
      setCantidad("")
      setPrecio("")
    } catch (err) {
      sileo.error({ title: "No se pudo agregar", description: mensajeError(err) })
    }
  }

  return (
    <div className="grid gap-3">
      <div className={cn(panelClass, "flex flex-wrap items-center justify-center gap-2 p-4 text-center")}>
        <input
          aria-label="Fotos de ejemplo"
          inputMode="numeric"
          value={ejemplo}
          onChange={(e) => setEjemplo(e.target.value.replace(/\D/g, ""))}
          className="w-16 rounded-xl border border-border/60 bg-white/70 px-2 py-1 text-center text-2xl font-bold dark:bg-white/5"
        />
        <span className="text-xl font-bold text-gray-900 dark:text-white">fotos =</span>
        <span className={cn("text-2xl font-bold", textoVerde)}>{fmtCRC(calcularPrecio(lugar, propios, nEjemplo))}</span>
      </div>

      <div className={cn(panelClass, "overflow-hidden")}>
        <div className="grid grid-cols-[5rem_1fr_auto] gap-2 border-b border-border/50 px-3 py-2 text-xs font-semibold text-gray-500 dark:text-white/45">
          <span>Fotos</span>
          <span>Precio (₡)</span>
          <span />
        </div>
        <ul className="divide-y divide-border/50">
          {propios.map((p) => (
            <FilaPaquete key={`${p.id}-${p.cantidad}-${p.precio}-${p.activo}`} paquete={p} />
          ))}
        </ul>
        <form onSubmit={agregar} className="grid grid-cols-[5rem_1fr_auto] items-center gap-2 border-t border-border/50 px-3 py-2">
          <input aria-label="Cantidad nueva" placeholder="Fotos" inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))} className={cn(campoClass, "px-2 py-2 text-center")} />
          <input aria-label="Precio nuevo" placeholder="Precio" inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))} className={cn(campoClass, "py-2")} />
          <button type="submit" disabled={guardar.isPending || !cantidad || !precio} className="flex items-center gap-1 rounded-xl bg-[#5B732E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Plus className="size-3.5" /> Agregar
          </button>
        </form>
      </div>
      <p className="text-xs text-gray-500 dark:text-white/45">
        Cantidades sin paquete y menores al paquete mayor se cobran a {fmtCRC(lugar.precio_foto)} c/u.{" "}
        {lugar.modo_extra === "por_foto"
          ? `Arriba del paquete mayor, cada foto extra a ${fmtCRC(lugar.precio_extra)}.`
          : "Arriba del paquete mayor se repiten paquetes completos y el resto."}
      </p>
    </div>
  )
}

export default function LugaresPage() {
  const { data: lugares = [], isLoading } = useLugares()
  const [elegido, setElegido] = useState<string | "nuevo" | null>(null)
  const lugar = elegido && elegido !== "nuevo" ? (lugares.find((l) => l.id === elegido) ?? null) : null

  return (
    <Pagina>
      <PageHeader
        titulo="Lugares y precios"
        accion={
          <button type="button" className={cn(botonSecundario, "py-2")} onClick={() => setElegido("nuevo")}>
            <Plus className="size-4" /> Lugar
          </button>
        }
      />

      {isLoading && lugares.length === 0 ? (
        <div className={cn(panelClass, "h-24 animate-pulse")} />
      ) : lugares.length === 0 && elegido !== "nuevo" ? (
        <Vacio icono={<MapPin className="size-6" />} titulo="Todavía no hay lugares" />
      ) : (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {lugares.map((l) => (
            <button key={l.id} type="button" onClick={() => setElegido(l.id)} className={cn(pildora(elegido === l.id), "shrink-0 border border-border/50", !l.activo && "line-through")}>
              {l.nombre}
            </button>
          ))}
        </div>
      )}

      {elegido === "nuevo" && (
        <Panel>
          <p className="mb-3 font-bold text-gray-900 dark:text-white">Nuevo lugar</p>
          <FormLugar lugar={null} onGuardado={(l) => setElegido(l.id)} />
        </Panel>
      )}

      {lugar && (
        <>
          <Panel>
            <FormLugar key={`${lugar.id}-${lugar.precio_foto}-${lugar.precio_extra}-${lugar.modo_extra}-${lugar.costo_hoja}-${lugar.activo}`} lugar={lugar} onGuardado={() => undefined} />
          </Panel>
          <p className="font-bold text-gray-900 dark:text-white">Paquetes de {lugar.nombre}</p>
          <Paquetes lugar={lugar} />
        </>
      )}
    </Pagina>
  )
}
