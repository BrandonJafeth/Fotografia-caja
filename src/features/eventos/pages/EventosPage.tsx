import { useMemo, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { CalendarDays, ListChecks, Loader2, Lock, LockOpen, PencilLine, Plus, Printer, Wallet, X } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useReporte } from "@/features/reports/hooks/useReporte"
import type { FilaReporte } from "@/shared/types/database.types"
import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFecha, hoyISO, mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useActualizarEvento, useCerrarEvento, useCrearEvento, useCrearTurno, useEventos } from "../hooks/useEventos"
import type { EventoConTurnos } from "../services/eventos.service"

const SUGERENCIAS_TURNO = ["Mañana", "Tarde", "Noche"]

function NuevoEvento({ onListo }: { onListo: () => void }) {
  const rol = useSesionStore((s) => s.perfil!.rol)
  const lugarPropio = useSesionStore((s) => s.lugar)
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares()
  const crear = useCrearEvento()
  const crearTurno = useCrearTurno()
  const [nombre, setNombre] = useState("")
  const [fecha, setFecha] = useState(hoyISO)
  const [lugarId, setLugarId] = useState<string | null>(null)
  const [turnoInicial, setTurnoInicial] = useState("Mañana")

  const lugarFinal = lugarActivo ?? lugarId
  const lugar = lugares.find((l) => l.id === lugarFinal) ?? (rol !== "super_admin" ? lugarPropio : null)
  // Sin nombre: se llama como el lugar (ej. "Liceo de Nicoya")
  const nombreFinal = nombre.trim() || lugar?.nombre || ""

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombreFinal || !lugarFinal) return
    try {
      const ev = await crear.mutateAsync({ nombre: nombreFinal, fecha, lugar_id: lugarFinal })
      if (turnoInicial) await crearTurno.mutateAsync({ evento_id: ev.id, nombre: turnoInicial })
      sileo.success({ title: `Evento ${nombreFinal} creado`, description: turnoInicial ? `Turno ${turnoInicial} abierto: ya se puede vender` : undefined, duration: 2200 })
      onListo()
    } catch (err) {
      sileo.error({ title: "No se pudo crear", description: mensajeError(err) })
    }
  }

  return (
    <Panel>
      <form onSubmit={enviar} className="grid grid-cols-1 gap-4">
        <div className="flex items-center justify-between">
          <p className="titular text-lg text-foreground">Nuevo evento</p>
          <button type="button" onClick={onListo} aria-label="Cerrar" className="rounded-lg p-2 text-muted-foreground hover:bg-accent">
            <X className="size-4" />
          </button>
        </div>
        {!lugarActivo && (
          <ElegirLista
            etiqueta="¿Dónde es?"
            valor={lugarId}
            onCambio={setLugarId}
            opciones={lugares.filter((l) => l.activo).map((l) => ({ id: l.id, titulo: l.nombre }))}
          />
        )}
        <div>
          <Etiqueta htmlFor="ev-nombre">Nombre (opcional)</Etiqueta>
          <input
            id="ev-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={lugar ? `${lugar.nombre} (si lo dejás vacío)` : "ej. Graduación 11.°"}
            className={campoClass}
          />
        </div>
        <div>
          <Etiqueta htmlFor="ev-fecha">Fecha</Etiqueta>
          <input id="ev-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campoClass} required />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-foreground/80">Abrir turno para vender</p>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-background p-1">
            {[...SUGERENCIAS_TURNO, ""].map((t) => (
              <button key={t || "ninguno"} type="button" onClick={() => setTurnoInicial(t)} className={cn(pildora(turnoInicial === t), "px-1")}>
                {t || "Después"}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombreFinal || !lugarFinal}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Crear evento
        </button>
      </form>
    </Panel>
  )
}

function EditarEvento({ evento, onListo }: { evento: EventoConTurnos; onListo: () => void }) {
  const actualizar = useActualizarEvento()
  const [nombre, setNombre] = useState(evento.nombre)
  const [fecha, setFecha] = useState(evento.fecha)
  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) return
    try {
      await actualizar.mutateAsync({ id: evento.id, nombre: nombre.trim(), fecha })
      sileo.success({ title: "Evento actualizado", duration: 1500 })
      onListo()
    } catch (err) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(err) })
    }
  }
  return (
    <form onSubmit={guardar} className="grid grid-cols-1 gap-3">
      <div>
        <Etiqueta htmlFor={`nombre-${evento.id}`}>Nombre</Etiqueta>
        <input id={`nombre-${evento.id}`} value={nombre} onChange={(e) => setNombre(e.target.value)} className={campoClass} required />
      </div>
      <div>
        <Etiqueta htmlFor={`fecha-${evento.id}`}>Fecha</Etiqueta>
        <input id={`fecha-${evento.id}`} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campoClass} required />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={onListo}>
          Cancelar
        </button>
        <button type="submit" className={botonPrimario} disabled={!nombre.trim() || actualizar.isPending}>
          {actualizar.isPending && <Loader2 className="size-4 animate-spin" />} Guardar
        </button>
      </div>
    </form>
  )
}

function Cifra({ titulo, valor, color }: { titulo: string; valor: string; color?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={cn("cifra truncate text-[0.95rem] font-semibold text-foreground", color)}>{valor}</p>
    </div>
  )
}

function TarjetaEvento({ evento, resumen, mostrarLugar }: { evento: EventoConTurnos; resumen?: FilaReporte; mostrarLugar: boolean }) {
  const crearTurno = useCrearTurno()
  const cerrar = useCerrarEvento()
  const [editando, setEditando] = useState(false)
  const [nombreTurno, setNombreTurno] = useState("")
  const [confirmar, setConfirmar] = useState(false)
  const abiertos = evento.turnos.filter((t) => t.estado === "abierto")
  const turnoVentas = abiertos[0] ?? evento.turnos[evento.turnos.length - 1]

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
    <article data-tour="evento" className={cn(panelClass, "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className={cn("text-lg font-bold leading-snug text-foreground", evento.cerrado && "text-foreground/75")}>{evento.nombre}</h2>
          <p className="text-sm text-muted-foreground">
            {fmtFecha(evento.fecha)}
            {mostrarLugar && evento.lugares ? ` · ${evento.lugares.nombre}` : ""}
            {" · "}
            {evento.cerrado ? "cerrado" : <span className="text-exito">abierto</span>}
          </p>
        </div>
        {!editando && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-acento hover:bg-accent"
          >
            <PencilLine className="size-4" /> Editar
          </button>
        )}
      </div>

      {editando ? (
        <div className="mt-3">
          <EditarEvento evento={evento} onListo={() => setEditando(false)} />
        </div>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-background px-3.5 py-3 sm:grid-cols-4">
            <Cifra titulo="Vendido" valor={fmtCRC(resumen?.ventas_total ?? 0)} color="text-exito" />
            <Cifra titulo="Fotos" valor={String(resumen?.fotos ?? 0)} />
            <Cifra titulo="Gastos" valor={fmtCRC(resumen?.gastos ?? 0)} color="text-aviso" />
            <Cifra titulo="Ganancia" valor={fmtCRC(resumen?.ganancia ?? 0)} color={(resumen?.ganancia ?? 0) < 0 ? "text-destructive" : undefined} />
          </div>

          <p className="mb-1.5 mt-3 text-xs font-medium text-muted-foreground">Turnos · tocá uno para ver sus ventas</p>
          <ul className="flex flex-wrap gap-2">
            {evento.turnos.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/app/ventas?turno=${t.id}`}
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold transition hover:border-primary/50",
                    t.estado === "abierto" ? "border-exito/40 bg-exito/10 text-foreground" : "border-border bg-secondary text-muted-foreground",
                  )}
                >
                  {t.nombre}
                  <span className={cn("text-xs font-normal", t.estado === "abierto" ? "text-exito" : "")}>{t.estado}</span>
                </Link>
              </li>
            ))}
            {evento.turnos.length === 0 && <li className="text-sm text-muted-foreground">Sin turnos: abrí uno para poder vender.</li>}
          </ul>

          {!evento.cerrado && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {SUGERENCIAS_TURNO.filter((s) => !evento.turnos.some((t) => t.nombre === s)).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={crearTurno.isPending}
                  onClick={() => agregarTurno(s)}
                  className="flex items-center gap-1 rounded-xl border border-dashed border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Plus className="size-3.5" /> {s}
                </button>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void agregarTurno(nombreTurno)
                }}
                className="flex min-w-48 flex-1 gap-2"
              >
                <input value={nombreTurno} onChange={(e) => setNombreTurno(e.target.value)} placeholder="Otro turno…" className={cn(campoClass, "py-1.5 text-sm")} />
                <button type="submit" disabled={!nombreTurno.trim() || crearTurno.isPending} className="btn-primario rounded-xl px-3 text-sm font-semibold">
                  Abrir
                </button>
              </form>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-x-1 gap-y-1 border-t border-border pt-2.5">
            {turnoVentas && (
              <Link to={`/app/ventas?turno=${turnoVentas.id}`} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
                <ListChecks className="size-4" /> Ventas
              </Link>
            )}
            <Link to={`/app/gastos?evento=${evento.id}`} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
              <Wallet className="size-4" /> Gastos
            </Link>
            {abiertos.length > 0 && (
              <Link to="/app/corte" className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
                <Printer className="size-4" /> Cerrar turno (corte)
              </Link>
            )}
            <button
              type="button"
              onClick={() => (evento.cerrado ? cambiarEstado() : setConfirmar(true))}
              className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {evento.cerrado ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
              {evento.cerrado ? "Reabrir" : "Cerrar evento"}
            </button>
          </div>
        </>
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
          abiertos.length > 0
            ? `Todavía tiene ${abiertos.length} turno(s) abierto(s). Cerralos en Corte de papel para cuadrar el papel.`
            : "Ya no se le van a poder agregar turnos. Se puede reabrir."
        }
        confirmText="Cerrar evento"
      />
    </article>
  )
}

type Filtro = "abiertos" | "cerrados"

export default function EventosPage() {
  const lugarActivo = useLugarActivo()
  const { data: eventos = [], isLoading } = useEventos(lugarActivo)
  const { data: reporte = [] } = useReporte(null, null, lugarActivo)
  const [creando, setCreando] = useState(false)
  const [filtro, setFiltro] = useState<Filtro | null>(null)

  const resumen = useMemo(() => new Map(reporte.map((f) => [f.evento_id, f])), [reporte])
  const abiertos = eventos.filter((e) => !e.cerrado)
  const cerrados = eventos.filter((e) => e.cerrado)
  const vista: Filtro = filtro ?? (abiertos.length > 0 || cerrados.length === 0 ? "abiertos" : "cerrados")
  const lista = vista === "abiertos" ? abiertos : cerrados

  return (
    <Pagina>
      <PageHeader
        titulo="Eventos y turnos"
        ayuda="Un evento es un día de trabajo en un lugar. Dentro de cada evento abrís uno o más turnos (mañana, tarde…) y en cada turno se vende. Sin un turno abierto no se puede vender."
      />

      {creando ? (
        <NuevoEvento onListo={() => setCreando(false)} />
      ) : (
        <button type="button" data-tour="nuevo-evento" onClick={() => setCreando(true)} className={cn(botonPrimario, "py-3.5")}>
          <Plus className="size-4" /> Nuevo evento
        </button>
      )}

      {eventos.length > 0 && (
        <div data-tour="filtro-eventos" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
          <button type="button" onClick={() => setFiltro("abiertos")} className={pildora(vista === "abiertos")}>
            Abiertos ({abiertos.length})
          </button>
          <button type="button" onClick={() => setFiltro("cerrados")} className={pildora(vista === "cerrados")}>
            Cerrados ({cerrados.length})
          </button>
        </div>
      )}

      {isLoading && eventos.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : eventos.length === 0 ? (
        <Vacio icono={<CalendarDays className="size-6" />} titulo="Todavía no hay eventos" texto="Tocá Nuevo evento para empezar." />
      ) : lista.length === 0 ? (
        <Vacio titulo={vista === "abiertos" ? "No hay eventos abiertos" : "No hay eventos cerrados"} />
      ) : (
        lista.map((ev) => <TarjetaEvento key={ev.id} evento={ev} resumen={resumen.get(ev.id)} mostrarLugar={!lugarActivo} />)
      )}
    </Pagina>
  )
}
