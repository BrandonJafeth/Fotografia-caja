import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  AlertTriangle,
  Banknote,
  CalendarPlus,
  ChevronRight,
  KeyRound,
  ListChecks,
  MapPin,
  Printer,
  Tags,
  TrendingUp,
  UserCog,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import { useReporte } from "@/features/reports/hooks/useReporte"
import { usePerfiles } from "@/features/accesos/hooks/useAccesos"
import { OperacionesConError } from "@/features/ventas/components/OperacionesConError"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass } from "@/shared/components/app/estilos"
import { fmtCRC, hoyISO, inicioDelDia } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useVentasDesde } from "../hooks/usePanel"
import { resumirPorLugar } from "../services/resumen"

const HORAS_TURNO_OLVIDADO = 16

type Tarea = [string, string, string, LucideIcon]

/** Lo que más se hace, dicho como tarea (sin tener que saber en qué menú está). */
const TAREAS: Tarea[] = [
  ["/app/eventos", "Abrir un evento", "Crear el evento y su turno para vender", CalendarPlus],
  ["/app/accesos", "Dar acceso a alguien", "Usuario y PIN para cajero o impresor", KeyRound],
  ["/app/ventas", "Ver o corregir ventas", "Por turno; corregir o anular", ListChecks],
  ["/app/gastos", "Anotar un gasto", "Transporte, comida, material", Wallet],
  ["/app/reportes", "Ver cuánto se ganó", "Por evento, con gastos y papel", TrendingUp],
  ["/app/lugares", "Cambiar precios", "Paquetes y precio por foto", Tags],
]

/** Cuando le toca atender un lugar: lo del día primero, igual que un encargado. */
const TAREAS_EN_LUGAR: Tarea[] = [
  ["/app/vender", "Vender", "Cobrar fotos en efectivo o SINPE", Banknote],
  ["/app/corte", "Corte de papel", "Contar el papel al cerrar el turno", Printer],
  ["/app/eventos", "Abrir un evento", "Crear el evento y su turno para vender", CalendarPlus],
  ["/app/ventas", "Ver o corregir ventas", "Por turno; corregir o anular", ListChecks],
  ["/app/gastos", "Anotar un gasto", "Ayudantes, transporte, comida", Wallet],
  ["/app/accesos", "Dar acceso a alguien", "Usuario y PIN para cajero o impresor", KeyRound],
]

const fechaLarga = () =>
  new Date().toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

export default function PanelGlobalPage() {
  const setLugar = useSesionStore((s) => s.setLugarSeleccionado)
  const lugarId = useSesionStore((s) => s.lugarSeleccionado)
  const [desdeHoy] = useState(() => inicioDelDia().toISOString())
  const [ahora] = useState(() => Date.now())
  const [desde30] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return hoyISO(d)
  })

  const { data: lugares = [], isLoading: cargandoLugares } = useLugares()
  const { data: turnos = [] } = useTurnosAbiertos(null)
  const { data: ventasHoy = [] } = useVentasDesde(desdeHoy)
  const { data: reporte = [] } = useReporte(desde30, null, null)
  const { data: perfiles = [] } = usePerfiles(null)

  const hoy = useMemo(() => resumirPorLugar(ventasHoy), [ventasHoy])
  const totalHoy = useMemo(() => {
    let total = 0,
      fotos = 0,
      ventas = 0,
      efectivo = 0,
      sinpe = 0
    for (const [id, r] of hoy) {
      if (lugarId && id !== lugarId) continue
      total += r.total
      fotos += r.fotos
      ventas += r.ventas
      efectivo += r.efectivo
      sinpe += r.sinpe
    }
    return { total, fotos, ventas, efectivo, sinpe }
  }, [hoy, lugarId])

  const ganancia30 = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of reporte) m.set(f.lugar_id, (m.get(f.lugar_id) ?? 0) + f.ganancia)
    return m
  }, [reporte])

  const encargados = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const p of perfiles) {
      if (p.rol !== "encargado" || !p.activo || !p.lugar_id) continue
      m.set(p.lugar_id, [...(m.get(p.lugar_id) ?? []), p.nombre])
    }
    return m
  }, [perfiles])

  const activos = lugares.filter((l) => l.activo)
  // Atendiendo un lugar: todo se mira solo de ese lugar
  const lugar = lugares.find((l) => l.id === lugarId) ?? null
  const turnosAca = lugarId ? turnos.filter((t) => t.lugar_id === lugarId) : turnos
  const olvidados = turnosAca.filter((t) => ahora - new Date(t.abierto_en).getTime() > HORAS_TURNO_OLVIDADO * 3_600_000)
  const sinEncargado = activos.filter((l) => !encargados.has(l.id) && (!lugarId || l.id === lugarId))
  const tareas = lugarId ? TAREAS_EN_LUGAR : TAREAS

  // Elegir un lugar = atenderlo: el Resumen pasa a ser el de ese lugar
  const abrirLugar = (id: string) => {
    setLugar(id)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <Pagina>
      <PageHeader
        titulo="Resumen"
        subtitulo={<span className="first-letter:uppercase">{fechaLarga()}</span>}
        ayuda={
          lugar ? (
            <>
              Estás atendiendo <b className="font-semibold">{lugar.nombre}</b>: acá ves solo lo de ese lugar. Para vender o contar el papel usá los
              botones de abajo. Para volver a ver todo, elegí <b className="font-semibold">Todos</b> arriba.
            </>
          ) : (
            "Lo vendido hoy en todos tus lugares, lo que hay que revisar y lo que más se hace. Si hoy te toca atender un lugar, elegilo arriba y esta pantalla se vuelve la de ese lugar."
          )
        }
      />
      <OperacionesConError />

      <section aria-label="Vendido hoy" data-tour="total-hoy" className={cn(panelClass, "px-5 py-4")}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-sm font-medium text-muted-foreground">{lugar ? `Vendido hoy en ${lugar.nombre}` : "Vendido hoy, todos los lugares"}</h2>
          <p className="text-sm text-muted-foreground">
            <span className="cifra font-semibold text-foreground">{totalHoy.fotos}</span> fotos ·{" "}
            <span className="cifra font-semibold text-foreground">{totalHoy.ventas}</span> ventas ·{" "}
            <span className="cifra font-semibold text-foreground">{turnosAca.length}</span>{" "}
            {turnosAca.length === 1 ? "turno abierto" : "turnos abiertos"}
          </p>
        </div>
        <p className="titular cifra mt-1 text-4xl text-acento">{fmtCRC(totalHoy.total)}</p>
        <div className="filete my-3" />
        <p className="text-sm text-muted-foreground">
          Efectivo <span className="cifra font-semibold text-foreground">{fmtCRC(totalHoy.efectivo)}</span>
          <span className="mx-2 text-border">|</span>
          SINPE <span className="cifra font-semibold text-foreground">{fmtCRC(totalHoy.sinpe)}</span>
        </p>
      </section>

      {(olvidados.length > 0 || sinEncargado.length > 0) && (
        <section aria-label="Para revisar" data-tour="revisar" className="rounded-2xl border border-aviso/40 bg-aviso/10 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-aviso">
            <AlertTriangle className="size-4" /> Para revisar
          </h2>
          <ul className="mt-2 space-y-1.5 text-sm text-foreground/85">
            {olvidados.map((t) => (
              <li key={t.id}>
                Turno{" "}
                <b className="font-semibold text-foreground">
                  {t.eventos?.nombre} · {t.nombre}
                </b>{" "}
                ({t.lugares?.nombre}) lleva más de {HORAS_TURNO_OLVIDADO} h abierto. ¿Se olvidó cerrar?
              </li>
            ))}
            {sinEncargado.map((l) => (
              <li key={l.id}>
                <b className="font-semibold text-foreground">{l.nombre}</b> no tiene encargado activo.{" "}
                <Link to="/app/encargados" className="font-semibold text-acento underline underline-offset-2">
                  Poner encargado
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="¿Qué querés hacer?" data-tour="tareas">
        <h2 className="titular mb-2 mt-2 text-xl text-foreground">¿Qué querés hacer?</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {tareas.map(([url, titulo, texto, Icono]) => (
            <Link
              key={url}
              to={url}
              className={cn(panelClass, "flex min-w-0 flex-col gap-1.5 p-3.5 transition hover:border-primary/50 active:scale-[0.99]")}
            >
              <Icono className="size-5 text-acento" />
              <span className="text-[0.95rem] font-semibold leading-snug text-foreground">{titulo}</span>
              <span className="text-xs leading-snug text-muted-foreground">{texto}</span>
            </Link>
          ))}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {lugar ? (
            <>
              <Link to="/app/reportes" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-acento">
                <TrendingUp className="size-4" /> Cuánto se ganó
              </Link>
              <Link to="/app/lugares" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-acento">
                <Tags className="size-4" /> Precios
              </Link>
            </>
          ) : (
            <>
              <Link to="/app/vender" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-acento">
                <Banknote className="size-4" /> Vender yo
              </Link>
              <Link to="/app/corte" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-acento">
                <Printer className="size-4" /> Corte de papel
              </Link>
            </>
          )}
          <Link to="/app/encargados" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-acento">
            <UserCog className="size-4" /> Encargados
          </Link>
        </p>
      </section>

      {lugar && (
        <section aria-label="Turnos abiertos" data-tour="lugares">
          <h2 className="titular mb-2 mt-2 text-xl text-foreground">Turnos abiertos en {lugar.nombre}</h2>
          {turnosAca.length === 0 ? (
            <Vacio icono={<CalendarPlus className="size-6" />} titulo="No hay turnos abiertos" texto="Abrí un evento y su turno para poder vender.">
              <Link to="/app/eventos" className="btn-primario mt-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
                Abrir un evento
              </Link>
            </Vacio>
          ) : (
            <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
              {turnosAca.map((t) => (
                <li key={t.id}>
                  <Link to={`/app/ventas?turno=${t.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-accent">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-foreground">
                        {t.eventos?.nombre} · {t.nombre}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Abierto desde las{" "}
                        {new Date(t.abierto_en).toLocaleTimeString("es-CR", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}{" "}
                        · tocá para ver sus ventas
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => setLugar(null)}
            className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-acento"
          >
            <MapPin className="size-4" /> Ver todos los lugares
          </button>
        </section>
      )}

      {!lugar && (
        <section aria-label="Lugares" data-tour="lugares">
          <h2 className="titular mb-2 mt-2 text-xl text-foreground">Lugares</h2>
          {cargandoLugares && lugares.length === 0 ? (
            <div className={cn(panelClass, "h-40 animate-pulse")} />
          ) : activos.length === 0 ? (
            <Vacio icono={<MapPin className="size-6" />} titulo="Todavía no hay lugares" texto="Creá el primero en Lugares y precios." />
          ) : (
            <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
              {activos.map((l) => {
                const r = hoy.get(l.id)
                const abiertos = turnos.filter((t) => t.lugar_id === l.id)
                const enc = encargados.get(l.id)
                const g = ganancia30.get(l.id) ?? 0
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => abrirLugar(l.id)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-accent"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-base font-semibold text-foreground">{l.nombre}</span>
                          {abiertos.length > 0 && (
                            <span className="shrink-0 rounded-full bg-exito/15 px-2 py-0.5 text-[0.7rem] font-semibold text-exito">
                              {abiertos.length === 1 ? "turno abierto" : `${abiertos.length} turnos`}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {abiertos[0] ? `${abiertos[0].eventos?.nombre} · ${abiertos[0].nombre}` : "Sin turno abierto"}
                          {" · "}
                          {enc ? enc.join(", ") : <span className="text-aviso">sin encargado</span>}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          30 días: <span className={cn("cifra font-semibold", g >= 0 ? "text-exito" : "text-destructive")}>{fmtCRC(g)}</span> de
                          ganancia
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="cifra block text-base font-semibold text-foreground">{fmtCRC(r?.total ?? 0)}</span>
                        <span className="cifra block text-xs text-muted-foreground">{r?.fotos ?? 0} fotos hoy</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">Tocá un lugar si hoy te toca atenderlo: el Resumen se vuelve el de ese lugar.</p>
        </section>
      )}

      <EstadoSync />
    </Pagina>
  )
}
