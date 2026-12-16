import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { CalendarDays, Loader2, Lock, LockOpen, Plus, Printer } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, campoClass, panelClass } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtFecha, hoyISO, mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useCerrarEvento, useCrearEvento, useCrearTurno, useEventos } from "../hooks/useEventos"
import type { EventoConTurnos } from "../services/eventos.service"

const SUGERENCIAS_TURNO = ["Mañana", "Tarde", "Noche"]

function NuevoEvento() {
  const rol = useSesionStore((s) => s.perfil!.rol)
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares(rol === "super_admin")
  const crear = useCrearEvento()
  const crearTurno = useCrearTurno()
  const [nombre, setNombre] = useState("")
  const [fecha, setFecha] = useState(hoyISO)
  const [lugarId, setLugarId] = useState("")
  const [turnoInicial, setTurnoInicial] = useState("Mañana")

  const lugarFinal = lugarActivo ?? lugarId

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !lugarFinal) return
    try {
      const ev = await crear.mutateAsync({ nombre: nombre.trim(), fecha, lugar_id: lugarFinal })
      if (turnoInicial.trim()) await crearTurno.mutateAsync({ evento_id: ev.id, nombre: turnoInicial.trim() })
      sileo.success({ title: "Evento creado", description: turnoInicial ? `Turno ${turnoInicial} abierto` : undefined, duration: 2000 })
      setNombre("")
    } catch (err) {
      sileo.error({ title: "No se pudo crear", description: mensajeError(err) })
    }
  }

  return (
    <Panel>
      <form onSubmit={enviar} className="grid gap-3">
        <p className="font-bold text-gray-900 dark:text-white">Nuevo evento</p>
        <div>
          <Etiqueta htmlFor="ev-nombre">Nombre</Etiqueta>
          <input id="ev-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="ej. Graduación Liceo de Nicoya" className={campoClass} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Etiqueta htmlFor="ev-fecha">Fecha</Etiqueta>
            <input id="ev-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campoClass} required />
          </div>
          <div>
            <Etiqueta htmlFor="ev-turno">Primer turno</Etiqueta>
            <input id="ev-turno" value={turnoInicial} onChange={(e) => setTurnoInicial(e.target.value)} list="sugerencias-turno" className={campoClass} />
            <datalist id="sugerencias-turno">
              {SUGERENCIAS_TURNO.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
        </div>
        {!lugarActivo && (
          <div>
            <Etiqueta htmlFor="ev-lugar">Lugar</Etiqueta>
            <select id="ev-lugar" value={lugarId} onChange={(e) => setLugarId(e.target.value)} className={campoClass} required>
              <option value="">Elegí un lugar</option>
              {lugares.filter((l) => l.activo).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombre.trim() || !lugarFinal}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Crear evento
        </button>
      </form>
    </Panel>
  )
}

function TarjetaEvento({ evento, mostrarLugar }: { evento: EventoConTurnos; mostrarLugar: boolean }) {
  const crearTurno = useCrearTurno()
  const cerrar = useCerrarEvento()
  const [nombreTurno, setNombreTurno] = useState("")
  const [confirmar, setConfirmar] = useState(false)
  const abiertos = evento.turnos.filter((t) => t.estado === "abierto").length

  const agregarTurno = async (nombre: string) => {
    if (!nombre.trim()) return
    try {
      await crearTurno.mutateAsync({ evento_id: evento.id, nombre: nombre.trim() })
      sileo.success({ title: `Turno ${nombre} abierto`, duration: 1500 })
      setNombreTurno("")
    } catch (e) {
      sileo.error({ title: "No se pudo abrir el turno", description: mensajeError(e) })
    }
  }

  const cambiarEstado = async () => {
    try {
      await cerrar.mutateAsync({ id: evento.id, cerrado: !evento.cerrado })
      sileo.success({ title: evento.cerrado ? "Evento reabierto" : "Evento cerrado", duration: 1500 })
    } catch (e) {
      sileo.error({ title: "No se pudo cambiar", description: mensajeError(e) })
    }
  }

  return (
    <div className={cn(panelClass, "p-4", evento.cerrado && "opacity-75")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-gray-900 dark:text-white">{evento.nombre}</p>
          <p className="text-sm text-gray-500 dark:text-white/50">
            {fmtFecha(evento.fecha)}
            {mostrarLugar && evento.lugares ? ` · ${evento.lugares.nombre}` : ""}
            {evento.cerrado ? " · Cerrado" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (evento.cerrado ? cambiarEstado() : setConfirmar(true))}
          className="flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/60 dark:hover:bg-white/10"
        >
          {evento.cerrado ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
          {evento.cerrado ? "Reabrir" : "Cerrar evento"}
        </button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-2">
        {evento.turnos.map((t) => (
          <li
            key={t.id}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold",
              t.estado === "abierto"
                ? "bg-[#708C3E]/15 text-[#5B732E] dark:bg-[#A7D878]/15 dark:text-[#A7D878]"
                : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-white/50",
            )}
          >
            {t.nombre}
            <span className="text-xs font-normal">{t.estado === "abierto" ? "abierto" : "cerrado"}</span>
          </li>
        ))}
        {evento.turnos.length === 0 && <li className="text-sm text-gray-500 dark:text-white/50">Sin turnos</li>}
      </ul>

      {!evento.cerrado && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {SUGERENCIAS_TURNO.filter((s) => !evento.turnos.some((t) => t.nombre === s)).map((s) => (
            <button
              key={s}
              type="button"
              disabled={crearTurno.isPending}
              onClick={() => agregarTurno(s)}
              className="flex items-center gap-1 rounded-xl border border-dashed border-border px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-white/80 dark:text-white/60 dark:hover:bg-white/10"
            >
              <Plus className="size-3.5" /> {s}
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void agregarTurno(nombreTurno)
            }}
            className="flex min-w-[12rem] flex-1 gap-2"
          >
            <input value={nombreTurno} onChange={(e) => setNombreTurno(e.target.value)} placeholder="Otro turno…" className={cn(campoClass, "py-1.5 text-sm")} />
            <button type="submit" disabled={!nombreTurno.trim() || crearTurno.isPending} className="rounded-xl bg-[#5B732E] px-3 text-sm font-semibold text-white disabled:opacity-50">
              Abrir
            </button>
          </form>
        </div>
      )}
      {abiertos > 0 && (
        <Link to="/app/corte" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#708C3E] dark:text-[#A7D878]">
          <Printer className="size-4" /> Los turnos se cierran en Corte de papel
        </Link>
      )}

      <ConfirmModal
        open={confirmar}
        onOpenChange={setConfirmar}
        onConfirm={() => {
          setConfirmar(false)
          void cambiarEstado()
        }}
        title="¿Cerrar el evento?"
        description={
          abiertos > 0
            ? `Todavía tiene ${abiertos} turno(s) abierto(s). Cerralos en Corte de papel para cuadrar el papel.`
            : "Ya no se le van a poder agregar turnos."
        }
        confirmText="Cerrar evento"
      />
    </div>
  )
}

export default function EventosPage() {
  const lugarActivo = useLugarActivo()
  const { data: eventos = [], isLoading } = useEventos(lugarActivo)

  return (
    <Pagina>
      <PageHeader titulo="Eventos y turnos" />
      <NuevoEvento />
      {isLoading && eventos.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : eventos.length === 0 ? (
        <Vacio icono={<CalendarDays className="size-6" />} titulo="Todavía no hay eventos" />
      ) : (
        eventos.map((ev) => <TarjetaEvento key={ev.id} evento={ev} mostrarLugar={!lugarActivo} />)
      )}
    </Pagina>
  )
}
