import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  AlertTriangle,
  ChevronDown,
  Banknote,
  CalendarPlus,
  ChevronRight,
  KeyRound,
  ListChecks,
  MapPin,
  Printer,
  Tags,
  UserCog,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import { useLugaresConEvento } from "@/features/eventos/hooks/useLugaresConEvento"
import { useEncargados } from "@/features/accesos/hooks/useAccesos"
import { VentasRechazadas } from "@/features/ventas/components/VentasRechazadas"
import { OperacionesConError } from "@/features/ventas/components/OperacionesConError"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { CuentaCorta } from "@/shared/components/app/Cuenta"
import { useReporte } from "@/features/reports/hooks/useReporte"
import { calcularPeriodo } from "@/features/reports/utils/periodo"
import { resumir } from "@/features/reports/utils/textoReporte"
import { Linea } from "@/shared/components/app/Linea"
import { Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass } from "@/shared/components/app/estilos"
import { fmtCRC, inicioDelDia } from "@/shared/lib/formato"
import { Buscador } from "@/shared/components/app/Buscador"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import { useAvisosPlata, useVentasDesde } from "../hooks/usePanel"
import { resumirPorLugar } from "../services/resumen"

const HORAS_TURNO_OLVIDADO = 16
/** Más avisos que estos se resumen en una línea. */
const MAX_AVISOS = 3

type Tarea = [string, string, string, LucideIcon]

const CORREGIR: Tarea = ["/app/ventas", "Corregir una venta", "Buscarla por turno y arreglarla", ListChecks]
const GASTO: Tarea = ["/app/gastos", "Anotar un gasto", "Ayudantes, transporte, comida", Wallet]
const ACCESO: Tarea = ["/app/accesos", "Dar usuario y PIN", "Para que un cajero o impresor entre", KeyRound]
const EVENTO: Tarea = ["/app/eventos?nuevo=1", "Crear un evento", "Primero el lugar, después el día", CalendarPlus]

/** Lo que más se hace, dicho como tarea (sin tener que saber en qué menú está). */
const TAREAS: Tarea[] = [
  EVENTO,
  CORREGIR,
  GASTO,
  ACCESO,
  ["/app/lugares", "Cambiar precios", "O agregar un lugar nuevo", Tags],
]

/** Cuando le toca atender un lugar: lo del día primero, igual que un encargado. */
const TAREAS_EN_LUGAR: Tarea[] = [
  ["/app/vender", "Vender", "Cobrar fotos en efectivo o SINPE", Banknote],
  ["/app/corte", "Contar el papel", "Al terminar, para cerrar el turno", Printer],
  EVENTO,
  CORREGIR,
  GASTO,
  ACCESO,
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
  const [verOtros, setVerOtros] = useState(false)
  const [busqueda, setBusqueda] = useState("")

  const { data: lugares = [], isLoading: cargandoLugares } = useLugares()
  const { data: turnos = [] } = useTurnosAbiertos(null)
  const { data: ventasHoy = [] } = useVentasDesde(desdeHoy)
  const { data: perfiles = [] } = useEncargados()
  const { conEvento } = useLugaresConEvento()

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

  // Mismas fechas que abre Reportes: al tocar, ya está cargado y dice lo mismo
  const [mes] = useState(() => calcularPeriodo("mes", 0))
  const { data: filasMes } = useReporte(mes.desde, mes.hasta, lugarId)
  const delMes = useMemo(() => filasMes && resumir(filasMes), [filasMes])

  const { data: avisosTodos = [] } = useAvisosPlata()
  const avisos = lugarId ? avisosTodos.filter((a) => a.lugar_id === lugarId) : avisosTodos

  const encargados = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const p of perfiles) {
      if (!p.activo || !p.lugar_id) continue
      m.set(p.lugar_id, [...(m.get(p.lugar_id) ?? []), p.nombre])
    }
    return m
  }, [perfiles])

  const activos = lugares.filter((l) => l.activo)
  // Atendiendo un lugar: todo se mira solo de ese lugar
  const lugar = lugares.find((l) => l.id === lugarId) ?? null
  const turnosAca = lugarId ? turnos.filter((t) => t.lugar_id === lugarId) : turnos
  const olvidados = turnosAca.filter((t) => ahora - new Date(t.abierto_en).getTime() > HORAS_TURNO_OLVIDADO * 3_600_000)
  const sinEncargado = activos.filter((l) => !encargados.has(l.id) && !l.atendido_por && (!lugarId || l.id === lugarId))
  // Solo donde hay trabajo: evento abierto o ventas de hoy. Los demás se abren aparte para no llenar la pantalla
  const conTrabajo = [...conEvento, ...activos.filter((l) => hoy.has(l.id) && !conEvento.includes(l))]
  const otros = activos.filter((l) => !conTrabajo.includes(l))
  const mostrarOtros = verOtros || otros.length <= 4
  const filas = [...conTrabajo, ...(mostrarOtros ? otros : [])].filter((l) => coincide(busqueda, l.nombre))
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
              botones de abajo. Para volver a ver todo, cambiá el lugar arriba a <b className="font-semibold">Todos</b>.
            </>
          ) : (
            "Arriba está lo vendido hoy y cómo va el mes: verde es lo que se ganó; naranja, lo que se gastó. Abajo, botones para lo que más se hace y tus lugares. Si algo quedó pendiente, sale un aviso."
          )
        }
      />
      <OperacionesConError />
      <VentasRechazadas lugarId={lugarId} />

      <section aria-label="Vendido hoy" data-tour="total-hoy" className={cn(panelClass, "px-4 py-3.5 text-base")}>
        <h2 className="titular text-lg text-foreground">{lugar ? `Vendido hoy en ${lugar.nombre}` : "Vendido hoy en todos los lugares"}</h2>
        <div className="mt-1">
          <Linea titulo="Efectivo" valor={fmtCRC(totalHoy.efectivo)} />
          <Linea titulo="SINPE" valor={fmtCRC(totalHoy.sinpe)} />
        </div>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-2.5">
          <p className="font-semibold text-foreground">Total</p>
          <p className="titular cifra text-4xl text-acento">{fmtCRC(totalHoy.total)}</p>
        </div>
        <p className="mt-1 text-right text-sm text-muted-foreground">
          {totalHoy.fotos === 1 ? "1 foto" : `${totalHoy.fotos} fotos`} en {totalHoy.ventas === 1 ? "1 venta" : `${totalHoy.ventas} ventas`}
        </p>
      </section>

      {delMes && (
        <Link to="/app/reportes" data-tour="este-mes" className={cn(panelClass, "block px-4 py-3.5 transition hover:bg-accent")}>
          <span className="flex items-center justify-between gap-3">
            <span className="titular text-lg text-foreground">Este mes</span>
            <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-acento">
              Ver reporte <ChevronRight className="size-5" aria-hidden />
            </span>
          </span>
          <CuentaCorta className="mt-2" ventas={delMes.ventas} gastado={delMes.costoPapel + delMes.gastos} ganancia={delMes.ganancia} />
        </Link>
      )}

      {(avisos.length > 0 || olvidados.length > 0 || sinEncargado.length > 0) && (
        <section aria-label="Para revisar" data-tour="revisar" className="rounded-2xl border border-aviso/40 bg-aviso/10 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-aviso">
            <AlertTriangle className="size-4" /> Para revisar
          </h2>
          <ul className="mt-2 space-y-2.5 text-[0.95rem] leading-relaxed text-foreground/85">
            {avisos.slice(0, MAX_AVISOS).map((a) => (
              <li key={a.turno_id}>
                {a.falta > 0 && (
                  <>
                    <b className="font-semibold text-foreground">Faltaron {fmtCRC(a.falta)}</b> al cerrar la caja de {a.turno}.{" "}
                  </>
                )}
                {a.cambios > 0 && (
                  <>
                    {a.falta > 0 ? "Además, un cajero" : "Un cajero"} cambió <b className="font-semibold text-foreground">{a.cambios} ventas suyas</b>
                    {a.falta > 0 ? "" : ` en ${a.turno}`}.{" "}
                  </>
                )}
                <Link to={`/app/ventas?turno=${a.turno_id}&de=resumen`} className="font-semibold text-acento underline underline-offset-4">
                  Ver ese turno
                </Link>
              </li>
            ))}
            {avisos.length > MAX_AVISOS && (
              <li>
                Y {avisos.length - MAX_AVISOS === 1 ? "1 turno más" : `${avisos.length - MAX_AVISOS} turnos más`} con algo raro en la plata esta semana.{" "}
                <Link to="/app/ventas?de=resumen" className="font-semibold text-acento underline underline-offset-4">
                  Ver las ventas
                </Link>
              </li>
            )}
            {olvidados.slice(0, MAX_AVISOS).map((t) => (
              <li key={t.id}>
                El turno{" "}
                <b className="font-semibold text-foreground">
                  {t.eventos?.nombre} · {t.nombre}
                </b>{" "}
                {t.lugares && t.lugares.nombre !== t.eventos?.nombre && `(${t.lugares.nombre}) `}
                sigue abierto desde hace más de {HORAS_TURNO_OLVIDADO} horas.{" "}
                <Link to={`/app/corte?turno=${t.id}&de=resumen`} className="font-semibold text-acento underline underline-offset-4">
                  Contar el papel y cerrarlo
                </Link>
              </li>
            ))}
            {olvidados.length > MAX_AVISOS && (
              <li>
                Y {olvidados.length - MAX_AVISOS} {olvidados.length - MAX_AVISOS === 1 ? "turno más" : "turnos más"} sin cerrar.{" "}
                <Link to="/app/eventos" className="font-semibold text-acento underline underline-offset-4">
                  Ver los eventos abiertos
                </Link>
              </li>
            )}
            {sinEncargado.length > 0 && (
              <li>
                {sinEncargado.length > MAX_AVISOS ? (
                  <>
                    <b className="font-semibold text-foreground">{sinEncargado.length} lugares</b> no tienen encargado.{" "}
                  </>
                ) : (
                  <>
                    {sinEncargado.length === 1 ? "No tiene encargado: " : "No tienen encargado: "}
                    <b className="font-semibold text-foreground">{sinEncargado.map((l) => l.nombre).join(", ")}</b>.{" "}
                  </>
                )}
                <Link to="/app/encargados?ver=sin" className="font-semibold text-acento underline underline-offset-4">
                  Poner encargado
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

      <section aria-label="¿Qué querés hacer?" data-tour="tareas">
        <h2 className="titular mb-2 mt-2 text-xl text-foreground">¿Qué querés hacer?</h2>
        <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
          {tareas.map(([url, titulo, texto, Icono]) => (
            <li key={url}>
              <Link to={url} className="flex min-h-16 items-center gap-3.5 px-4 py-2.5 transition hover:bg-accent">
                <Icono className="size-6 shrink-0 text-acento" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.05rem] font-semibold leading-snug text-foreground">{titulo}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">{texto}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {lugar ? (
            <>
              <Link to={`/app/lugares?lugar=${lugar.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-acento">
                <Tags className="size-4" /> Precios
              </Link>
            </>
          ) : (
            <>
              <Link to="/app/vender" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-acento">
                <Banknote className="size-4" /> Vender yo
              </Link>
              <Link to="/app/corte" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-acento">
                <Printer className="size-4" /> Corte de papel
              </Link>
            </>
          )}
          <Link to="/app/encargados" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-acento">
            <UserCog className="size-4" /> Encargados
          </Link>
        </p>
      </section>

      {lugar && (
        <section aria-label="Turnos abiertos" data-tour="lugares">
          <h2 className="titular mb-2 mt-2 text-xl text-foreground">Turnos abiertos en {lugar.nombre}</h2>
          {turnosAca.length === 0 ? (
            <Vacio icono={<CalendarPlus className="size-6" />} titulo="No hay turnos abiertos" texto="Abrí un evento y su turno para poder vender.">
              <Link to="/app/eventos?nuevo=1" className="btn-primario mt-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
                Crear un evento
              </Link>
            </Vacio>
          ) : (
            <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
              {turnosAca.map((t) => (
                <li key={t.id}>
                  <Link to={`/app/ventas?turno=${t.id}&de=resumen`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-accent">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-semibold leading-snug text-foreground">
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
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-acento"
          >
            <MapPin className="size-4" /> Ver todos los lugares
          </button>
        </section>
      )}

      {!lugar && (
        <section aria-label="Lugares" data-tour="lugares">
          <h2 className="titular mb-2 mt-2 text-xl text-foreground">Tus lugares</h2>
          {cargandoLugares && lugares.length === 0 ? (
            <div className={cn(panelClass, "h-40 animate-pulse")} />
          ) : activos.length === 0 ? (
            <Vacio icono={<MapPin className="size-6" />} titulo="Empezá por agregar un lugar" texto="Con el lugar y sus precios listos ya podés crear eventos.">
              <Link to="/app/lugares?nuevo=1" className="btn-primario mt-2 rounded-xl px-4 py-3 text-sm font-semibold">
                Agregar un lugar
              </Link>
            </Vacio>
          ) : (
            <>
              {conTrabajo.length === 0 && <p className="mb-2 text-base text-muted-foreground">Ningún lugar tiene un evento abierto.</p>}
              {mostrarOtros && activos.length > MUCHAS && <Buscador className="mb-2" valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${activos.length} lugares`} />}
              {filas.length > 0 && <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
                {filas.map((l) => {
                  const r = hoy.get(l.id)
                  const abiertos = turnos.filter((t) => t.lugar_id === l.id)
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => abrirLugar(l.id)}
                        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[1.05rem] font-semibold leading-snug text-foreground">{l.nombre}</span>
                          <span className={cn("block text-sm", abiertos.length > 0 ? "text-exito" : "text-muted-foreground")}>
                            {abiertos.length > 0 ? `Vendiendo ahora: ${abiertos.map((t) => t.nombre).join(", ")}` : conEvento.includes(l) ? "Evento abierto, sin turno" : r ? "Ya cerró" : "Sin evento abierto"}
                          </span>
                        </span>
                        {(r || abiertos.length > 0) && <span className="cifra shrink-0 text-base font-semibold text-foreground">{fmtCRC(r?.total ?? 0)}</span>}
                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    </li>
                  )
                })}
              </ul>}
              {mostrarOtros && busqueda.trim() !== "" && filas.length === 0 && <p className="py-4 text-center text-base text-muted-foreground">Ningún lugar se llama así.</p>}
              {!mostrarOtros && (
                <button type="button" onClick={() => setVerOtros(true)} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-acento">
                  <ChevronDown className="size-5" /> Ver los otros {otros.length} lugares
                </button>
              )}
              <p className="mt-2 text-sm text-muted-foreground">Tocá un lugar para ver y trabajar solo con ese.</p>
            </>
          )}
        </section>
      )}

      <EstadoSync />
    </Pagina>
  )
}
