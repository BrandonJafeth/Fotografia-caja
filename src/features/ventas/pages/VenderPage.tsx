import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Banknote, CalendarX2, Minus, Plus, Smartphone, ArrowLeftRight } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore, useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useLugares, usePaquetes } from "@/features/lugares/hooks/useLugares"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Pagina, Vacio } from "@/shared/components/app/Panel"
import { panelClass, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import type { MetodoPago } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useVentasTurno } from "../hooks/useVentas"
import { registrarVenta } from "../services/ventas.service"

const MAX = 500

function nombreTurno(t: TurnoConEvento) {
  return `${t.eventos?.nombre ?? "Evento"} · ${t.nombre}`
}

function ElegirTurno({ turnos, onElegir, mostrarLugar }: { turnos: TurnoConEvento[]; onElegir: (id: string) => void; mostrarLugar: boolean }) {
  return (
    <Pagina>
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">¿En qué turno vendés?</h1>
        <p className="text-sm text-gray-500 dark:text-white/50">Se recuerda para las próximas ventas.</p>
      </div>
      <div className="grid gap-3">
        {turnos.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onElegir(t.id)}
            className={cn(panelClass, "p-5 text-left transition active:scale-[0.99] hover:bg-white/80 dark:hover:bg-white/10")}
          >
            <p className="text-lg font-bold text-gray-900 dark:text-white">{nombreTurno(t)}</p>
            {mostrarLugar && <p className="text-sm text-gray-500 dark:text-white/50">{t.lugares?.nombre}</p>}
          </button>
        ))}
      </div>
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

  const { data: lugares = [] } = useLugares()
  const { data: paquetesTodos = [] } = usePaquetes(turno?.lugar_id ?? null, !!turno)
  const lugar = lugares.find((l) => l.id === turno?.lugar_id) ?? null
  const paquetes = useMemo(
    () => paquetesTodos.filter((p) => p.activo && p.lugar_id === turno?.lugar_id).sort((a, b) => a.cantidad - b.cantidad),
    [paquetesTodos, turno?.lugar_id],
  )

  const { totales } = useVentasTurno(turno?.id ?? null)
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
            <Link to="/app/eventos" className="mt-2 rounded-2xl bg-[#5B732E] px-4 py-2.5 text-sm font-semibold text-white">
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
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-gray-900 dark:text-white">{nombreTurno(turno)}</p>
          <p className="truncate text-sm text-gray-500 dark:text-white/50">
            {!lugarActivo && `${turno.lugares?.nombre} · `}
            {totales.ventas} ventas · {totales.fotos} fotos · <span className={cn("font-semibold", textoVerde)}>{fmtCRC(totales.total)}</span>
          </p>
        </div>
        {turnos.length > 1 && (
          <button
            type="button"
            onClick={() => setCambiando(true)}
            className="flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-[#708C3E] dark:text-[#A7D878]"
          >
            <ArrowLeftRight className="size-4" /> Cambiar
          </button>
        )}
      </div>

      {/* Paquetes */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {paquetes.map((p) => {
          const activo = p.cantidad === cantidad
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setCantidad(p.cantidad)}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-4 transition active:scale-95",
                activo
                  ? "border-[#708C3E] bg-[#708C3E]/15 dark:border-[#A7D878] dark:bg-[#A7D878]/15"
                  : "border-border/50 bg-white/70 dark:bg-white/5",
              )}
            >
              <span className="text-3xl font-bold leading-none text-gray-900 dark:text-white">{p.cantidad}</span>
              <span className="mt-1 text-xs font-medium text-gray-500 dark:text-white/50">{p.cantidad === 1 ? "foto" : "fotos"}</span>
              <span className={cn("mt-1 text-sm font-bold", textoVerde)}>{fmtCRC(p.precio)}</span>
            </button>
          )
        })}
      </div>

      {/* Stepper */}
      <div className={cn(panelClass, "flex items-center justify-between gap-3 p-3")}>
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad - 1)}
          disabled={cantidad <= 1}
          aria-label="Una foto menos"
          className="flex size-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-800 transition active:scale-95 disabled:opacity-40 dark:bg-white/10 dark:text-white"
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
            className="w-24 bg-transparent text-center text-5xl font-bold text-gray-900 outline-none dark:text-white"
          />
          <span className="text-xs text-gray-500 dark:text-white/50">
            {cantidad === 1 ? "foto" : "fotos"}
            {!esPaquete && cantidad > 1 ? " · otra cantidad" : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={() => cambiarCantidad(cantidad + 1)}
          disabled={cantidad >= MAX}
          aria-label="Una foto más"
          className="flex size-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-800 transition active:scale-95 disabled:opacity-40 dark:bg-white/10 dark:text-white"
        >
          <Plus className="size-7" />
        </button>
      </div>

      {/* Forma de pago */}
      <div className="grid grid-cols-2 gap-2.5">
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
              "flex items-center justify-center gap-2 rounded-2xl border-2 py-4 text-base font-semibold transition active:scale-95",
              metodo === valor
                ? "border-[#708C3E] bg-[#708C3E]/15 text-[#5B732E] dark:border-[#A7D878] dark:bg-[#A7D878]/15 dark:text-[#A7D878]"
                : "border-border/50 bg-white/70 text-gray-600 dark:bg-white/5 dark:text-white/60",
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
        disabled={!precio || registrando}
        className="flex w-full flex-col items-center justify-center rounded-3xl bg-[#5B732E] px-4 py-5 text-white shadow-lg transition active:scale-[0.98] hover:bg-[#4D6228] disabled:opacity-60"
      >
        <span className="text-sm font-medium text-white/80">Registrar venta</span>
        <span className="text-4xl font-bold tracking-tight">{precio !== null ? fmtCRC(precio) : "—"}</span>
      </button>
      {!lugar && <p className="text-center text-sm text-[#E9A03B]">Cargando precios del lugar… (se ocupa señal la primera vez)</p>}

      <EstadoSync />
    </Pagina>
  )
}
