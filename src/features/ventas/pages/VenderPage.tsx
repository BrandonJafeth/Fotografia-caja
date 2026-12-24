import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Banknote, CalendarX2, Minus, Plus, Smartphone, ArrowLeftRight, Loader2, Lock, ReceiptText, RotateCcw } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore, useLugarActivo } from "@/features/auth/store/useSesionStore"
import { cierreDeCaja } from "@/features/caja/cajaCerrada"
import { useCierres } from "@/features/caja/hooks/useCaja"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useLugares, usePaquetes } from "@/features/lugares/hooks/useLugares"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { useRecorridoPrimeraVez } from "@/shared/components/recorrido/useRecorridoPrimeraVez"
import { BotonRecorrido, ExplicacionSuelta, Pagina, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, panelClass } from "@/shared/components/app/estilos"
import { fmtCRC, fmtHora, mensajeError } from "@/shared/lib/formato"
import type { MetodoPago } from "@/shared/types/database.types"
import { Buscador } from "@/shared/components/app/Buscador"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import { useVentasTurno } from "../hooks/useVentas"
import { BotonCorregir } from "../components/BotonCorregir"
import { CorregirVenta } from "../components/CorregirVenta"
import { EstadoVentaBadge } from "../components/VentaFila"
import { sePuedeCorregir, type VentaVista } from "../unirVentas"
import { registrarVenta } from "../services/ventas.service"

const MAX = 500

function nombreTurno(t: TurnoConEvento) {
  return `${t.eventos?.nombre ?? "Evento"} · ${t.nombre}`
}

function ElegirTurno({ turnos, onElegir, mostrarLugar }: { turnos: TurnoConEvento[]; onElegir: (id: string) => void; mostrarLugar: boolean }) {
  const [busqueda, setBusqueda] = useState("")
  const filtrados = turnos.filter((t) => coincide(busqueda, nombreTurno(t), t.lugares?.nombre))
  return (
    <Pagina>
      <div>
        <h1 className="titular text-[1.75rem] text-foreground">¿En qué turno vendés?</h1>
        <p className="text-sm text-muted-foreground">Se recuerda para las próximas ventas.</p>
      </div>
      {turnos.length > MUCHAS && <Buscador valor={busqueda} onCambio={setBusqueda} etiqueta="Buscar evento o lugar" />}
      {filtrados.length === 0 && <Vacio titulo="Ningún turno abierto se llama así" />}
      <div className="grid gap-3">
        {filtrados.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onElegir(t.id)}
            className={cn(panelClass, "p-5 text-left transition active:scale-[0.99] hover:bg-accent")}
          >
            <p className="text-lg font-semibold text-foreground">{nombreTurno(t)}</p>
            {mostrarLugar && <p className="text-sm text-muted-foreground">{t.lugares?.nombre}</p>}
          </button>
        ))}
      </div>
    </Pagina>
  )
}

/** La plata ya se contó: vender más descuadraría el cierre. La vuelve a abrir quien administra. */
function CajaCerrada({
  turno,
  esCajero,
  revisando,
  onRevisar,
  onCambiar,
}: {
  turno: string
  esCajero: boolean
  revisando: boolean
  onRevisar: () => void
  onCambiar?: () => void
}) {
  return (
    <Pagina className="max-w-xl gap-3">
      <h1 className="titular line-clamp-2 break-words text-xl leading-snug text-foreground">{turno}</h1>
      <Vacio
        icono={<Lock className="size-6" />}
        titulo="La caja de este turno ya se cerró"
        texto={
          esCajero
            ? "Por eso ya no se puede vender aquí. Si falta vender, pedile al encargado que entre a Ventas y toque “Volver a abrir la caja”. Después tocá Revisar de nuevo."
            : "Por eso ya no se puede vender aquí. Si falta vender, entrá a Ventas y tocá “Volver a abrir la caja”."
        }
      >
        <div className="mt-2 grid w-full max-w-xs gap-2">
          <button type="button" className={botonPrimario} onClick={onRevisar} disabled={revisando}>
            {revisando ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Revisar de nuevo
          </button>
          {onCambiar && (
            <button type="button" className={botonSecundario} onClick={onCambiar}>
              <ArrowLeftRight className="size-4" /> Vender en otro turno
            </button>
          )}
        </div>
      </Vacio>
      <EstadoSync />
    </Pagina>
  )
}

export default function VenderPage() {
  const perfil = useSesionStore((s) => s.perfil)!
  const lugarActivo = useLugarActivo()
  const claveTurno = lugarActivo ?? "todos"
  const turnoGuardado = useSesionStore((s) => s.turnoElegido[claveTurno])
  const elegirTurno = useSesionStore((s) => s.elegirTurno)
  const metodo = useSesionStore((s) => s.metodo)
  const setMetodo = useSesionStore((s) => s.setMetodo)

  const { data: turnos = [], isLoading } = useTurnosAbiertos(lugarActivo)
  const [cambiando, setCambiando] = useState(false)

  const turno = useMemo(() => {
    if (turnos.length === 1) return turnos[0]
    return turnos.find((t) => t.id === turnoGuardado) ?? null
  }, [turnos, turnoGuardado])

  const { data: cierres = [], refetch: revisarCierre, isFetching: revisandoCierre } = useCierres(turno ? [turno.id] : [], 60_000)
  const cajaCerrada = !!turno && !!cierreDeCaja(cierres, turno.id, perfil.id)

  const { data: lugares = [] } = useLugares()
  const { data: paquetesTodos = [] } = usePaquetes(turno?.lugar_id ?? null, !!turno)
  const lugar = lugares.find((l) => l.id === turno?.lugar_id) ?? null
  const paquetes = useMemo(
    () => paquetesTodos.filter((p) => p.activo && p.lugar_id === turno?.lugar_id).sort((a, b) => a.cantidad - b.cantidad),
    [paquetesTodos, turno?.lugar_id],
  )

  const { totales, ventas } = useVentasTurno(turno?.id ?? null)
  const ultima = ventas.find((v) => !v.anulada) ?? null
  const [corrigiendo, setCorrigiendo] = useState<VentaVista | null>(null)
  useRecorridoPrimeraVez("/app/vender", !!turno && !!lugar && !cambiando && !cajaCerrada)
  const [cantidad, setCantidad] = useState(1)
  const [registrando, setRegistrando] = useState(false)

  const precio = lugar && cantidad > 0 ? calcularPrecio(lugar, paquetes, cantidad) : null

  if (isLoading && turnos.length === 0) {
    return <Pagina><div className={cn(panelClass, "h-64 animate-pulse")} /></Pagina>
  }

  if (turnos.length === 0) {
    return (
      <Pagina>
        <Vacio
          icono={<CalendarX2 className="size-6" />}
          titulo="No hay turno abierto"
          texto={perfil.rol === "cajero" ? "Pedile al encargado que abra el turno del evento." : "Creá un evento y un turno para empezar a vender."}
        >
          {perfil.rol !== "cajero" && (
            <Link to="/app/eventos" className="btn-primario mt-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
              Ir a eventos
            </Link>
          )}
        </Vacio>
        <EstadoSync />
      </Pagina>
    )
  }

  if (!turno || cambiando) {
    return (
      <ElegirTurno
        turnos={turnos}
        mostrarLugar={!lugarActivo}
        onElegir={(id) => {
          elegirTurno(claveTurno, id)
          setCambiando(false)
        }}
      />
    )
  }

  if (cajaCerrada) {
    return (
      <CajaCerrada
        turno={nombreTurno(turno)}
        esCajero={perfil.rol === "cajero"}
        revisando={revisandoCierre}
        onRevisar={() => void revisarCierre()}
        onCambiar={turnos.length > 1 ? () => setCambiando(true) : undefined}
      />
    )
  }

  const registrar = async () => {
    if (!precio || !lugar || registrando) return
    setRegistrando(true)
    try {
      await registrarVenta({
        turnoId: turno.id,
        lugarId: turno.lugar_id,
        cantidad,
        metodo,
        total: precio,
        usuarioId: perfil.id,
      })
      sileo.success({
        title: `${cantidad} ${cantidad === 1 ? "foto" : "fotos"} · ${fmtCRC(precio)}`,
        description: metodo === "sinpe" ? "SINPE" : "Efectivo",
        duration: 1400,
      })
      setCantidad(1)
    } catch (e) {
      sileo.error({ title: "No se guardó la venta", description: mensajeError(e) })
    } finally {
      setRegistrando(false)
    }
  }

  const cambiarCantidad = (n: number) => setCantidad(Math.min(MAX, Math.max(1, Math.floor(n) || 1)))
  const esPaquete = paquetes.some((p) => p.cantidad === cantidad)

  return (
    <Pagina className="max-w-xl gap-3">
      {/* Turno */}
      <div data-tour="turno" className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="titular line-clamp-2 break-words text-xl leading-snug text-foreground">{nombreTurno(turno)}</p>
          <p className="truncate text-sm text-muted-foreground">
            {!lugarActivo && `${turno.lugares?.nombre} · `}
            {totales.ventas} ventas · {totales.fotos} fotos
            {/* el cajero no ve el total: cuenta el efectivo al cerrar su caja */}
            {perfil.rol !== "cajero" && (
              <>
                {" · "}
                <span className="cifra font-semibold text-foreground">{fmtCRC(totales.total)}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
        <BotonRecorrido compacto />
        {turnos.length > 1 && (
          <button
            type="button"
            onClick={() => setCambiando(true)}
            className="flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-acento"
          >
            <ArrowLeftRight className="size-4" /> Cambiar
          </button>
        )}
        </div>
      </div>

      <ExplicacionSuelta clave="Vender">
        Tocá un paquete o poné cuántas fotos, elegí <b className="font-semibold">Efectivo</b> o <b className="font-semibold">SINPE</b> y
        tocá Registrar venta. Funciona sin señal: la venta se sube sola después.
      </ExplicacionSuelta>

      {/* Paquetes */}
      <div data-tour="paquetes" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {paquetes.map((p) => {
          const activo = p.cantidad === cantidad
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setCantidad(p.cantidad)}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border px-2 py-4 transition active:scale-95",
                activo ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className={cn("titular cifra text-4xl leading-none", activo ? "text-acento" : "text-foreground")}>{p.cantidad}</span>
              <span className="mt-1 text-xs font-medium text-muted-foreground">{p.cantidad === 1 ? "foto" : "fotos"}</span>
              <span className="cifra mt-1.5 text-sm font-semibold text-foreground">{fmtCRC(p.precio)}</span>
            </button>
          )
        })}
      </div>

      {/* Stepper */}
      <div data-tour="cantidad" className={cn(panelClass, "flex items-center justify-between gap-3 p-3")}>
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad - 1)}
          disabled={cantidad <= 1}
          aria-label="Una foto menos"
          className="flex size-14 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition active:scale-95 disabled:opacity-40"
        >
          <Minus className="size-7" />
        </button>
        <div className="flex flex-col items-center">
          <input
            aria-label="Cantidad de fotos"
            inputMode="numeric"
            pattern="[0-9]*"
            value={cantidad}
            onChange={(e) => cambiarCantidad(Number(e.target.value.replace(/\D/g, "")))}
            onFocus={(e) => e.target.select()}
            className="titular cifra w-28 bg-transparent text-center text-5xl text-foreground outline-none"
          />
          <span className="text-xs text-muted-foreground">
            {cantidad === 1 ? "foto" : "fotos"}
            {!esPaquete && cantidad > 1 ? " · otra cantidad" : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad + 1)}
          disabled={cantidad >= MAX}
          aria-label="Una foto más"
          className="flex size-14 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition active:scale-95 disabled:opacity-40"
        >
          <Plus className="size-7" />
        </button>
      </div>

      {/* Forma de pago */}
      <div data-tour="metodo" className="grid grid-cols-2 gap-2.5">
        {(
          [
            ["efectivo", "Efectivo", Banknote],
            ["sinpe", "SINPE", Smartphone],
          ] as [MetodoPago, string, typeof Banknote][]
        ).map(([valor, texto, Icono]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setMetodo(valor)}
            aria-pressed={metodo === valor}
            className={cn(
              "flex items-center justify-center gap-2 rounded-2xl border py-4 text-base font-semibold transition active:scale-95",
              metodo === valor
                ? "border-primary bg-primary/12 text-acento ring-1 ring-inset ring-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icono className="size-5" /> {texto}
          </button>
        ))}
      </div>

      {/* Registrar */}
      <button
        type="button"
        onClick={registrar}
        data-tour="registrar"
        disabled={!precio || registrando}
        className="btn-primario flex w-full flex-col items-center justify-center rounded-2xl px-4 py-5"
      >
        <span className="text-sm font-semibold uppercase tracking-[0.18em]">Registrar venta</span>
        <span className="cifra mt-0.5 text-4xl font-bold">{precio !== null ? fmtCRC(precio) : "—"}</span>
      </button>
      {!lugar && <p className="text-center text-sm text-aviso">Cargando precios del lugar… (se ocupa señal la primera vez)</p>}

      {ultima && (
        <div data-tour="ultima-venta" className={cn(panelClass, "flex items-center gap-3 px-4 py-2.5")}>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Última venta · {fmtHora(ultima.vendida_en)}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-foreground">
              <span className="cifra">
                {ultima.cantidad} {ultima.cantidad === 1 ? "foto" : "fotos"} · {fmtCRC(ultima.total)} · {ultima.metodo === "sinpe" ? "SINPE" : "Efectivo"}
              </span>
              <EstadoVentaBadge estado={ultima.estado} />
            </p>
          </div>
          {sePuedeCorregir(ultima) && <BotonCorregir onClick={() => setCorrigiendo(ultima)} />}
        </div>
      )}
      {perfil.rol === "cajero" && (
        <Link to="/app/mis-ventas" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-base font-semibold text-acento hover:bg-accent">
          <ReceiptText className="size-5" /> Mis ventas y cerrar caja
        </Link>
      )}
      <CorregirVenta venta={corrigiendo} onCerrar={() => setCorrigiendo(null)} />

      <EstadoSync />
    </Pagina>
  )
}
