import { useState, type FormEvent, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ChevronLeft, ChevronRight, Copy, Loader2, MapPin, Plus, Save, X } from "lucide-react"
import { sileo } from "sileo"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { BotonRecorrido, Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, campoClass, panelClass, textoVerde } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import type { Lugar, ModoExtra, Paquete } from "@/shared/types/database.types"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { Buscador } from "@/shared/components/app/Buscador"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import { useGuardarLugar, useLugares, usePaquetes } from "../hooks/useLugares"
import { aFilas, aPaquetes, errorEnFilas, num, primeraFaltante, type FilaPrecio } from "../listaPrecios"

/** Lista con la que arranca un lugar nuevo (la misma que pone la base). */
const LISTA_INICIAL = [
  { cantidad: 1, precio: 3000, activo: true },
  { cantidad: 2, precio: 6000, activo: true },
  { cantidad: 3, precio: 9000, activo: true },
  { cantidad: 4, precio: 10000, activo: true },
]

const fotos = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`

function Parte({ titulo, texto, tour, children }: { titulo: string; texto?: ReactNode; tour?: string; children: ReactNode }) {
  return (
    <section data-tour={tour} className={cn(panelClass, "grid gap-3 p-4")}>
      <div>
        <h2 className="titular text-lg leading-snug text-foreground">{titulo}</h2>
        {texto && <p className="mt-0.5 text-sm text-muted-foreground">{texto}</p>}
      </div>
      {children}
    </section>
  )
}

function CampoColones({ id, etiqueta, valor, onCambio }: { id: string; etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  return (
    <div className="min-w-0">
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-muted-foreground">₡</span>
        <input
          id={id}
          inputMode="numeric"
          pattern="[0-9]*"
          value={valor}
          onChange={(e) => onCambio(e.target.value.replace(/\D/g, ""))}
          className={cn(campoClass, "cifra pl-9 text-lg font-semibold")}
        />
      </div>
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
        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{ejemplo}</span>
      </span>
    </button>
  )
}

let contador = 0
const filaNueva = (): FilaPrecio => ({ clave: `n${++contador}`, cantidad: "", precio: "" })

/**
 * Todo el lugar en una sola hoja con un solo Guardar: nombre, lista de precios,
 * qué pasa con otras cantidades y costo del papel. El ejemplo de abajo cobra con
 * lo que está escrito, antes de guardar.
 */
function FormLugar({
  lugar,
  paquetes,
  onGuardado,
  onCambio,
}: {
  lugar: Lugar | null
  paquetes: Paquete[]
  onGuardado: (l: Lugar) => void
  onCambio: () => void
}) {
  const guardar = useGuardarLugar()
  const { data: lugares = [] } = useLugares()
  const { data: paquetesTodos = [] } = usePaquetes(null)
  const [nombre, setNombre] = useState(lugar?.nombre ?? "")
  const [filas, setFilas] = useState<FilaPrecio[]>(() => aFilas(lugar ? paquetes : LISTA_INICIAL))
  const [precioFoto, setPrecioFoto] = useState(String(lugar?.precio_foto ?? 3000))
  const [precioExtra, setPrecioExtra] = useState(String(lugar?.precio_extra ?? 2500))
  const [modo, setModo] = useState<ModoExtra>(lugar?.modo_extra ?? "por_foto")
  const [costoHoja, setCostoHoja] = useState(String(lugar?.costo_hoja ?? 0))
  const [activo, setActivo] = useState(lugar?.activo ?? true)
  const [copiando, setCopiando] = useState(false)
  const [prueba, setPrueba] = useState("6")

  const lista = aPaquetes(filas)
  const mayor = lista.reduce((m, p) => (p.cantidad > m.cantidad ? p : m), { cantidad: 0, precio: 0 })
  const reglas = { precio_foto: num(precioFoto), precio_extra: num(precioExtra) }
  const cobrar = (n: number, m: ModoExtra = modo) => calcularPrecio({ ...reglas, modo_extra: m }, lista, n)
  const falta = primeraFaltante(lista)
  const nEj = mayor.cantidad + 2
  const nPrueba = Math.min(500, Math.max(1, num(prueba) || 1))

  const problema = !nombre.trim()
    ? "Falta el nombre del lugar."
    : (errorEnFilas(filas) ?? (reglas.precio_foto <= 0 ? "Falta cuánto vale una foto fuera de la lista." : null))

  const cambiarFila = (clave: string, cambio: Partial<FilaPrecio>) => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)))

  const otros = lugares.filter((l) => l.id !== lugar?.id && l.activo)
  const copiarDe = (id: string) => {
    const l = otros.find((x) => x.id === id)
    if (!l) return
    setFilas(aFilas(paquetesTodos.filter((p) => p.lugar_id === id)))
    setPrecioFoto(String(l.precio_foto))
    setPrecioExtra(String(l.precio_extra))
    setModo(l.modo_extra)
    setCostoHoja(String(l.costo_hoja))
    setCopiando(false)
    onCambio()
    sileo.info({ title: `Precios copiados de ${l.nombre}`, description: "Revisalos y tocá Guardar.", duration: 2500 })
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (problema || guardar.isPending) return
    try {
      const r = await guardar.mutateAsync({
        id: lugar?.id,
        datos: { nombre: nombre.trim(), ...reglas, modo_extra: modo, costo_hoja: num(costoHoja), activo },
        lista,
      })
      if (r.paquetesFallaron) {
        sileo.error({ title: "La lista de precios no se guardó", description: "Lo demás sí. Revisá la señal y volvé a guardar.", duration: 5000 })
        // un lugar nuevo ya existe: se abre para no crearlo dos veces
        if (!lugar) onGuardado(r.lugar)
        return
      }
      sileo.success({ title: lugar ? "Precios guardados" : `${r.lugar.nombre} creado`, duration: 2000 })
      onGuardado(r.lugar)
    } catch (err) {
      const repetido = (err as { code?: string }).code === "23505"
      sileo.error({ title: "No se pudo guardar", description: repetido ? "Ya hay un lugar con ese nombre." : mensajeError(err) })
    }
  }

  return (
    <form onSubmit={enviar} onInput={onCambio} data-tour="form-lugar" className="grid gap-4">
      <Parte titulo="¿Cómo se llama el lugar?">
        <input
          id="lg-nombre"
          aria-label="Nombre del lugar"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="ej. Liceo de Nicoya"
          className={cn(campoClass, "text-lg")}
        />
      </Parte>

      <Parte
        tour="paquetes"
        titulo="Lista de precios"
        texto="Como el rótulo que ponés en la mesa: cuántas fotos y cuánto vale el paquete completo."
      >
        {otros.length > 0 &&
          (copiando ? (
            <ElegirLista que="lugares" etiqueta="¿De cuál lugar copiamos los precios?" valor={null} onCambio={copiarDe} opciones={otros.map((l) => ({ id: l.id, titulo: l.nombre }))} />
          ) : (
            <button
              type="button"
              onClick={() => setCopiando(true)}
              className="-ml-2 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-sm font-semibold text-acento hover:bg-accent"
            >
              <Copy className="size-4" /> Copiar los precios de otro lugar
            </button>
          ))}

        {filas.length > 0 && (
          <div className="grid gap-2">
            <div aria-hidden className="grid grid-cols-[5.5rem_1fr_2.75rem] gap-2 text-sm font-medium text-muted-foreground">
              <span>Fotos</span>
              <span>Precio total</span>
            </div>
            <ul className="grid gap-2">
              {filas.map((f) => (
                <li key={f.clave} className="grid grid-cols-[5.5rem_1fr_2.75rem] items-center gap-2">
                  <input
                    aria-label="Cuántas fotos"
                    inputMode="numeric"
                    value={f.cantidad}
                    placeholder="0"
                    onChange={(e) => cambiarFila(f.clave, { cantidad: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                    className={cn(campoClass, "cifra px-2 text-center text-lg font-semibold")}
                  />
                  <div className="relative min-w-0">
                    <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-muted-foreground">₡</span>
                    <input
                      aria-label={num(f.cantidad) ? `Precio de ${fotos(num(f.cantidad))}` : "Precio"}
                      inputMode="numeric"
                      value={f.precio}
                      placeholder="0"
                      onChange={(e) => cambiarFila(f.clave, { precio: e.target.value.replace(/\D/g, "").slice(0, 8) })}
                      className={cn(campoClass, "cifra pl-8 pr-2 text-lg font-semibold")}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilas((fs) => fs.filter((x) => x.clave !== f.clave))
                      onCambio()
                    }}
                    aria-label={num(f.cantidad) ? `Quitar ${fotos(num(f.cantidad))} de la lista` : "Quitar línea"}
                    className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button
          type="button"
          onClick={() => setFilas((fs) => [...fs, filaNueva()])}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-input px-4 text-base font-semibold text-foreground hover:bg-accent"
        >
          <Plus className="size-5" /> Agregar otra línea
        </button>
      </Parte>

      <Parte titulo="¿Y si piden otra cantidad?" texto="Lo que se cobra cuando la cantidad no está en la lista.">
        <CampoColones
          id="lg-foto"
          etiqueta={
            lista.length === 0
              ? "Cada foto vale"
              : falta
                ? `${fotos(falta)} no está en la lista: cada foto vale`
                : "Cada foto fuera de la lista vale"
          }
          valor={precioFoto}
          onCambio={setPrecioFoto}
        />
        {mayor.cantidad > 0 && (
          <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-1.5 text-sm font-medium text-foreground">Si llevan más de {fotos(mayor.cantidad)}:</legend>
            <div role="radiogroup" aria-label={`Si llevan más de ${fotos(mayor.cantidad)}`} className="grid grid-cols-1 gap-2">
              <OpcionModo
                activa={modo === "por_foto"}
                onElegir={() => {
                  setModo("por_foto")
                  onCambio()
                }}
                titulo="Cada foto de más tiene su precio"
                ejemplo={`${nEj} fotos: ${fmtCRC(mayor.precio)} por ${mayor.cantidad}, más 2 a ${fmtCRC(reglas.precio_extra)} = ${fmtCRC(cobrar(nEj, "por_foto"))}`}
              />
              <OpcionModo
                activa={modo === "repetir_paquetes"}
                onElegir={() => {
                  setModo("repetir_paquetes")
                  onCambio()
                }}
                titulo="Se empieza otra vez la lista"
                ejemplo={`${nEj} fotos: ${fmtCRC(mayor.precio)} por ${mayor.cantidad}, más ${fmtCRC(cobrar(2))} por 2 = ${fmtCRC(cobrar(nEj, "repetir_paquetes"))}`}
              />
            </div>
          </fieldset>
        )}
        {modo === "por_foto" && mayor.cantidad > 0 && (
          <CampoColones id="lg-extra" etiqueta={`Cada foto después de la ${mayor.cantidad} vale`} valor={precioExtra} onCambio={setPrecioExtra} />
        )}
      </Parte>

      <Parte tour="probar-precio" titulo="Probá cuánto cobraría la caja">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <input
            aria-label="Cuántas fotos, para probar el precio"
            inputMode="numeric"
            value={prueba}
            onInput={(e) => e.stopPropagation()} // probar no cuenta como cambio sin guardar
            onChange={(e) => setPrueba(e.target.value.replace(/\D/g, "").slice(0, 3))}
            className="cifra h-14 w-20 rounded-xl border border-input bg-background text-center text-2xl font-bold text-foreground"
          />
          <span className="text-lg text-foreground">{nPrueba === 1 ? "foto" : "fotos"} =</span>
          <span className={cn("cifra text-2xl font-bold", textoVerde)}>{fmtCRC(cobrar(nPrueba))}</span>
        </div>
      </Parte>

      <Parte titulo="El papel" texto="Es para sacar la ganancia. El cliente no lo ve.">
        <CampoColones id="lg-hoja" etiqueta="A vos te cuesta cada hoja" valor={costoHoja} onCambio={setCostoHoja} />
      </Parte>

      {lugar && (
        <label className="flex min-h-12 items-center gap-3 px-1 text-base font-medium text-foreground">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="size-6 shrink-0 accent-primary" />
          Seguimos trabajando en este lugar
        </label>
      )}

      <div className="grid gap-2">
        {problema && (
          <p role="status" className="text-sm font-medium text-aviso">
            {problema}
          </p>
        )}
        <button type="submit" className={cn(botonPrimario, "min-h-14 text-base")} disabled={guardar.isPending || !!problema}>
          {guardar.isPending ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />} {lugar ? "Guardar todo" : "Crear lugar"}
        </button>
      </div>
    </form>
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
            {!lugar.activo && <span className="block text-sm text-muted-foreground">Ya no trabajamos aquí</span>}
          </span>
          <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        </span>

        {activos.length > 0 ? (
          <span className="flex flex-wrap gap-1.5" aria-label="Lista de precios">
            {activos.map((p) => (
              <span key={p.id} className="cifra rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground">
                {p.cantidad} {p.cantidad === 1 ? "foto" : "fotos"} · <span className="font-semibold">{fmtCRC(p.precio)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-sm text-aviso">Sin lista de precios: cada foto se cobra a {fmtCRC(lugar.precio_foto)}</span>
        )}

        <span className="text-sm text-muted-foreground">
          {mayor &&
            (lugar.modo_extra === "por_foto"
              ? `Después de ${mayor.cantidad} fotos, cada una a ${fmtCRC(lugar.precio_extra)}`
              : `Después de ${mayor.cantidad} fotos, se empieza otra vez la lista`)}
          {mayor && " · "}
          Cada hoja cuesta {fmtCRC(lugar.costo_hoja)}
        </span>
      </button>
    </li>
  )
}

export default function LugaresPage() {
  const navigate = useNavigate()
  const { data: lugares = [], isLoading } = useLugares()
  const { data: paquetes = [], isLoading: cargandoPaquetes } = usePaquetes(null)
  // ?nuevo=1 viene de crear evento ("Es un lugar nuevo"); ?lugar=… del Resumen
  const [params] = useSearchParams()
  const [elegido, setElegido] = useState<string | "nuevo" | null>(() => (params.get("nuevo") ? "nuevo" : params.get("lugar")))
  const [busqueda, setBusqueda] = useState("")
  const vieneDeEvento = params.get("de") === "evento"
  const [sinGuardar, setSinGuardar] = useState(false)
  const [confirmarSalir, setConfirmarSalir] = useState(false)
  const lugar = elegido && elegido !== "nuevo" ? (lugares.find((l) => l.id === elegido) ?? null) : null
  const ordenados = [...lugares].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))

  const encontrados = ordenados.filter((l) => coincide(busqueda, l.nombre))
  const lista = useDeAPoco(encontrados, busqueda, 20)

  const abrir = (id: string | "nuevo" | null) => {
    setSinGuardar(false)
    setConfirmarSalir(false)
    setElegido(id)
    window.scrollTo({ top: 0 })
  }
  const salir = () => {
    if (vieneDeEvento) navigate("/app/eventos?nuevo=1", { replace: true })
    else abrir(null)
  }

  // Detalle: un lugar (o uno nuevo) a pantalla completa, con vuelta a la lista
  if (elegido === "nuevo" || lugar) {
    const propios = lugar ? paquetes.filter((p) => p.lugar_id === lugar.id) : []
    return (
      <Pagina>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (sinGuardar ? setConfirmarSalir(true) : salir())}
            className="-ml-2 flex min-h-11 items-center gap-1 rounded-lg px-2 text-base font-semibold text-acento hover:bg-accent"
          >
            <ChevronLeft className="size-5" /> {vieneDeEvento ? "Volver al evento" : "Todos los lugares"}
          </button>
          <BotonRecorrido compacto />
        </div>
        <h1 className="titular break-words text-[1.75rem] leading-tight text-foreground">{lugar ? lugar.nombre : "Lugar nuevo"}</h1>
        {lugar && cargandoPaquetes ? (
          <div className={cn(panelClass, "h-64 animate-pulse")} />
        ) : (
          <FormLugar
            // se monta de nuevo solo si cambió algo en el servidor
            key={lugar ? JSON.stringify([lugar, propios.map((p) => [p.cantidad, p.precio, p.activo])]) : "nuevo"}
            lugar={lugar}
            paquetes={propios}
            onCambio={() => setSinGuardar(true)}
            onGuardado={(l) => {
              setSinGuardar(false)
              if (vieneDeEvento) navigate(`/app/eventos?nuevo=1&lugar=${l.id}`, { replace: true })
              else if (!lugar) abrir(l.id)
            }}
          />
        )}
        <ConfirmModal
          open={confirmarSalir}
          onOpenChange={setConfirmarSalir}
          onConfirm={salir}
          title="¿Salir sin guardar?"
          description="Los cambios que hiciste en este lugar se pierden."
          confirmText="Salir sin guardar"
          cancelText="Seguir acá"
        />
      </Pagina>
    )
  }

  return (
    <Pagina>
      <PageHeader
        titulo="Lugares y precios"
        ayuda="Un lugar es donde se trabaja: un liceo, un salón, una iglesia. Cada uno tiene su propia lista de precios. Tocá un lugar para ver o cambiar sus precios."
      />
      <button type="button" className={cn(botonPrimario, "min-h-14 text-base")} onClick={() => abrir("nuevo")}>
        <Plus className="size-5" /> Agregar un lugar
      </button>

      {isLoading && lugares.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : lugares.length === 0 ? (
        <Vacio icono={<MapPin className="size-6" />} titulo="Todavía no hay lugares" texto="Agregá el primero. Después le podés crear eventos." />
      ) : (
        <>
        {lugares.length > MUCHAS && <Buscador valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${lugares.length} lugares`} />}
        {encontrados.length === 0 && <Vacio titulo="Ningún lugar se llama así" />}
        <ul data-tour="lista-lugares" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {lista.visibles.map((l) => (
            <TarjetaLugar key={l.id} lugar={l} paquetes={paquetes.filter((p) => p.lugar_id === l.id)} onAbrir={() => abrir(l.id)} />
          ))}
        </ul>
        <VerMas quedan={lista.quedan} paso={20} onClick={lista.verMas} />
        </>
      )}
    </Pagina>
  )
}
