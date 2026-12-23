import { useMemo, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { CalendarDays, ListChecks, Loader2, Lock, LockOpen, MapPin, PencilLine, Plus, Printer, Wallet, X } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { perfilVigente } from "@/app/router/permisos"
import { usePerfiles } from "@/features/accesos/hooks/useAccesos"
import { calcularPrecio } from "@/features/precios/calcularPrecio"
import { useLugares, usePaquetes } from "@/features/lugares/hooks/useLugares"
import { useReporte } from "@/features/reports/hooks/useReporte"
import type { FilaReporte } from "@/shared/types/database.types"
import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora } from "@/shared/components/app/estilos"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { fmtCRC, fmtFecha, hoyISO, mensajeError } from "@/shared/lib/formato"
import { Buscador } from "@/shared/components/app/Buscador"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import { useActualizarEvento, useCerrarEvento, useCrearEvento, useCrearTurno, useEventos, useEventosHasta, useMoverEvento } from "../hooks/useEventos"
import { CamposCierre } from "../components/CamposCierre"
import { CamposEstimado, ElegirTipo } from "../components/CamposEstimado"
import { EstimadoEvento } from "../components/EstimadoEvento"
import { CerrarEvento } from "../components/CerrarEvento"
import { cierreDe, datosCierre, datosEstimado, soloCambios, valoresDe } from "../utils/valoresEstimado"
import { CERRADOS_POR_TANDA, type EventoConTurnos } from "../services/eventos.service"

const SUGERENCIAS_TURNO = ["Mañana", "Tarde", "Noche"]

/**
 * Crear evento, paso a paso. El lugar va primero y siempre se elige a mano (aunque arriba
 * haya uno seleccionado): crear el evento en el lugar equivocado es el error más caro.
 */
function NuevoEvento({ lugarInicial, onListo }: { lugarInicial: string | null; onListo: () => void }) {
  const esSuper = useSesionStore((s) => s.perfil!.rol === "super_admin")
  const lugarPropio = useSesionStore((s) => s.lugar)
  const lugarActivo = useLugarActivo()
  const setLugarSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const { data: lugares = [] } = useLugares()
  const { data: paquetes = [] } = usePaquetes(null)
  const crear = useCrearEvento()
  const crearTurno = useCrearTurno()
  const [nombre, setNombre] = useState("")
  const [fecha, setFecha] = useState(hoyISO)
  const [lugarId, setLugarId] = useState<string | null>(esSuper ? lugarInicial : null)
  const [turnoInicial, setTurnoInicial] = useState("Mañana")
  const [estimado, setEstimado] = useState(() => valoresDe())
  const [guardando, setGuardando] = useState(false)

  const lugar = esSuper ? (lugares.find((l) => l.id === lugarId) ?? null) : lugarPropio
  const { data: delLugar = [] } = useEventos(lugar?.id ?? null)
  const yaAbierto = lugar ? delLugar.find((e) => e.lugar_id === lugar.id && !e.cerrado) : undefined
  // Sin nombre: se llama como el lugar (ej. "Liceo de Nicoya")
  const nombreFinal = nombre.trim() || lugar?.nombre || ""
  const activos = lugares.filter((l) => l.activo).sort((x, y) => Number(y.id === lugarActivo) - Number(x.id === lugarActivo))
  const precioUna = lugar ? calcularPrecio(lugar, paquetes.filter((p) => p.lugar_id === lugar.id), 1) : 0

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!lugar || !nombreFinal || guardando) return
    setGuardando(true)
    try {
      const ev = await crear.mutateAsync({
        nombre: nombreFinal,
        fecha,
        lugar_id: lugar.id,
        ...soloCambios(datosEstimado(estimado)),
      })
      // si arriba había otro lugar elegido, el evento nuevo no se vería en la lista
      if (esSuper && lugarActivo && lugarActivo !== lugar.id) setLugarSeleccionado(lugar.id)
      if (turnoInicial) {
        try {
          await crearTurno.mutateAsync({ evento_id: ev.id, nombre: turnoInicial })
        } catch (err) {
          // el evento ya existe: se cierra el formulario para no crearlo dos veces
          sileo.error({ title: "El evento se creó, pero sin turno", description: `Abrí el turno desde el evento. ${mensajeError(err)}`, duration: 5000 })
          onListo()
          return
        }
      }
      sileo.success({
        title: `Evento creado en ${lugar.nombre}`,
        description: turnoInicial ? `Turno ${turnoInicial} abierto: ya se puede vender` : "Cuando empiece, abrile un turno.",
        duration: 3000,
      })
      onListo()
    } catch (err) {
      sileo.error({ title: "No se pudo crear", description: mensajeError(err) })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Panel>
      <form onSubmit={enviar} data-tour="form-evento" className="grid grid-cols-1 gap-5">
        <div className="flex items-center justify-between">
          <h2 className="titular text-xl text-foreground">Nuevo evento</h2>
          <button type="button" onClick={onListo} aria-label="Cerrar" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent">
            <X className="size-5" />
          </button>
        </div>

        {!lugar ? (
          <div className="grid gap-3">
            <div>
              <p className="text-lg font-semibold text-foreground">Primero: ¿en qué lugar es?</p>
              <p className="text-sm text-muted-foreground">
                {activos.length > 0 ? "Los precios salen del lugar. Si no está en la lista, agregalo antes de seguir." : "Todavía no hay lugares. Agregá uno con sus precios y seguimos con el evento."}
              </p>
            </div>
            {activos.length > 0 && (
              <ElegirLista que="lugares" sinResultado="Ningún lugar se llama así. Si es nuevo, agregalo abajo." valor={null} onCambio={setLugarId} visibles={6} opciones={activos.map((l) => ({ id: l.id, titulo: l.nombre }))} />
            )}
            <Link
              to="/app/lugares?nuevo=1&de=evento"
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-input px-4 text-base font-semibold text-foreground hover:bg-accent"
            >
              <Plus className="size-5" /> {activos.length > 0 ? "No está: agregar un lugar nuevo" : "Agregar el lugar"}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-xl border border-primary bg-primary/12 px-3.5 py-3">
              <MapPin className="size-6 shrink-0 text-acento" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="break-words text-lg font-bold leading-snug text-foreground">{lugar.nombre}</p>
                {precioUna > 0 && <p className="text-sm text-muted-foreground">Una foto: {fmtCRC(precioUna)}</p>}
                {esSuper && (
                  <button type="button" onClick={() => setLugarId(null)} className="-mb-2 min-h-11 text-sm font-semibold text-acento underline underline-offset-4">
                    Cambiar lugar
                  </button>
                )}
              </div>
            </div>

            {yaAbierto && (
              <div className="grid gap-2 rounded-xl border border-aviso/40 bg-aviso/10 px-3.5 py-3 text-sm text-foreground">
                <p>
                  En {lugar.nombre} ya hay un evento abierto: <b className="font-semibold">{yaAbierto.nombre}</b> ({fmtFecha(yaAbierto.fecha)}). Si es el mismo, no hagás otro: abrile un turno.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (esSuper) setLugarSeleccionado(lugar.id)
                    onListo()
                  }}
                  className="min-h-11 w-fit font-semibold text-acento underline underline-offset-4"
                >
                  Usar el que ya está
                </button>
              </div>
            )}

            <div>
              <Etiqueta htmlFor="ev-fecha">¿Qué día?</Etiqueta>
              <input id="ev-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campoClass} required />
            </div>
            <ElegirTipo valor={estimado.tipo} onCambio={(tipo) => setEstimado((v) => ({ ...v, tipo }))} />
            <div>
              <Etiqueta htmlFor="ev-nombre">Nombre (opcional)</Etiqueta>
              <input id="ev-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="ej. Graduación 11.°" className={campoClass} />
              {!nombre.trim() && <p className="mt-1 text-sm text-muted-foreground">Si lo dejás vacío se llama “{lugar.nombre}”.</p>}
            </div>
            <CamposEstimado
              id="ev"
              valores={estimado}
              onCambio={setEstimado}
              evento={{ nombre: nombreFinal, lugar_id: lugar.id, lugar: lugar.nombre }}
              costoHoja={lugar.costo_hoja}
            />
            <div>
              <p className="mb-1.5 text-sm font-medium text-muted-foreground">¿Qué turno abrimos ya?</p>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1 sm:grid-cols-4">
                {[...SUGERENCIAS_TURNO, ""].map((t) => (
                  <button
                    key={t || "ninguno"}
                    type="button"
                    aria-pressed={turnoInicial === t}
                    onClick={() => setTurnoInicial(t)}
                    className={cn(pildora(turnoInicial === t), "min-h-11 px-1")}
                  >
                    {t || "Ninguno todavía"}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Con el turno abierto ya se puede vender.</p>
            </div>
            <button type="submit" className={cn(botonPrimario, "min-h-14 text-base")} disabled={guardando || !fecha}>
              {guardando ? <Loader2 className="size-5 shrink-0 animate-spin" /> : <Plus className="size-5 shrink-0" />} Crear evento en {lugar.nombre}
            </button>
          </>
        )}
      </form>
    </Panel>
  )
}

/** El evento quedó en el lugar equivocado: pasar todo (turnos, ventas, gastos, accesos) al correcto. */
function MoverEvento({ evento, abierto, onCerrar }: { evento: EventoConTurnos; abierto: boolean; onCerrar: () => void }) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-3xl">{abierto && <FormMover evento={evento} onCerrar={onCerrar} />}</DialogContent>
    </Dialog>
  )
}

function FormMover({ evento, onCerrar }: { evento: EventoConTurnos; onCerrar: () => void }) {
  const { data: lugares = [] } = useLugares()
  const { data: perfiles = [] } = usePerfiles(evento.lugar_id)
  const lugarActivo = useLugarActivo()
  const setLugarSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const mover = useMoverEvento()
  const [destino, setDestino] = useState<string | null>(null)
  const [seQuedan, setSeQuedan] = useState<string[]>([])
  const gente = perfiles.filter((p) => (p.rol === "cajero" || p.rol === "impresor") && perfilVigente(p))
  const nombreDestino = lugares.find((l) => l.id === destino)?.nombre

  const pasar = async () => {
    if (!destino) return
    try {
      await mover.mutateAsync({ eventoId: evento.id, lugarId: destino, perfiles: gente.filter((p) => !seQuedan.includes(p.id)).map((p) => p.id) })
      if (lugarActivo) setLugarSeleccionado(destino)
      sileo.success({ title: `Evento pasado a ${nombreDestino}`, duration: 2500 })
      onCerrar()
    } catch (e) {
      sileo.error({ title: "No se pudo pasar", description: mensajeError(e), duration: 5000 })
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="titular text-xl">Pasar a otro lugar</DialogTitle>
        <DialogDescription>
          {evento.nombre} está en <b className="font-semibold text-foreground">{evento.lugares?.nombre}</b>. Se pasan también sus turnos, ventas y gastos.
        </DialogDescription>
      </DialogHeader>
      <ElegirLista
        que="lugares"
        etiqueta="¿Cuál es el lugar correcto?"
        valor={destino}
        onCambio={setDestino}
        opciones={lugares.filter((l) => l.activo && l.id !== evento.lugar_id).map((l) => ({ id: l.id, titulo: l.nombre }))}
      />
      {gente.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className="mb-1 text-sm font-medium text-muted-foreground">¿Quiénes se pasan también?</legend>
          {gente.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-3 text-base text-foreground">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={!seQuedan.includes(p.id)}
                onChange={(e) => setSeQuedan((q) => (e.target.checked ? q.filter((x) => x !== p.id) : [...q, p.id]))}
              />
              {p.nombre} <span className="text-sm text-muted-foreground">{p.rol}</span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="text-sm text-muted-foreground">
        Lo ya vendido conserva el precio que se cobró; lo nuevo usa los precios del lugar correcto. Antes de pasarlo, que los cajeros suban sus ventas pendientes. Después revisá el papel inicial en Corte de papel.
      </p>
      <button type="button" className={cn(botonPrimario, "min-h-12")} disabled={!destino || mover.isPending} onClick={pasar}>
        {mover.isPending && <Loader2 className="size-4 animate-spin" />} {nombreDestino ? `Pasar todo a ${nombreDestino}` : "Elegí el lugar correcto"}
      </button>
    </>
  )
}

function EditarEvento({ evento, onListo, onMover }: { evento: EventoConTurnos; onListo: () => void; onMover?: () => void }) {
  const actualizar = useActualizarEvento()
  const [nombre, setNombre] = useState(evento.nombre)
  const [fecha, setFecha] = useState(evento.fecha)
  const { data: lugares = [] } = useLugares()
  const [estimado, setEstimado] = useState(() => valoresDe(evento))
  const [cierre, setCierre] = useState(() => cierreDe(evento))
  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) return
    try {
      await actualizar.mutateAsync({
        id: evento.id,
        nombre: nombre.trim(),
        fecha,
        ...soloCambios({ ...datosEstimado(estimado), ...datosCierre(cierre) }, evento),
      })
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
      <ElegirTipo valor={estimado.tipo} onCambio={(tipo) => setEstimado((v) => ({ ...v, tipo }))} />
      {evento.cerrado ? (
        <CamposCierre id={`ev-${evento.id}`} valores={cierre} onCambio={setCierre} esperadas={evento.personas} />
      ) : (
        <CamposEstimado
          id={`ev-${evento.id}`}
          valores={estimado}
          onCambio={setEstimado}
          evento={{ nombre: nombre.trim() || evento.nombre, lugar_id: evento.lugar_id, lugar: evento.lugares?.nombre ?? "" }}
          costoHoja={lugares.find((l) => l.id === evento.lugar_id)?.costo_hoja ?? 0}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={onListo}>
          Cancelar
        </button>
        <button type="submit" className={botonPrimario} disabled={!nombre.trim() || actualizar.isPending}>
          {actualizar.isPending && <Loader2 className="size-4 animate-spin" />} Guardar
        </button>
      </div>
      {onMover && (
        <button type="button" onClick={onMover} className="flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold text-acento hover:bg-accent">
          <MapPin className="size-4" /> ¿Quedó en el lugar equivocado? Pasarlo a otro
        </button>
      )}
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
  const esSuper = useRolMenu() === "super_admin"
  const [editando, setEditando] = useState(false)
  const [moviendo, setMoviendo] = useState(false)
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

  const reabrir = async () => {
    try {
      await cerrar.mutateAsync({ id: evento.id, cerrado: false })
      sileo.success({ title: "Evento reabierto", duration: 1500 })
    } catch (e) {
      sileo.error({ title: "No se pudo cambiar", description: mensajeError(e) })
    }
  }

  return (
    <article data-tour="evento" className={cn(panelClass, "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className={cn("text-lg font-bold leading-snug text-foreground", evento.cerrado && "text-foreground/75")}>{evento.nombre}</h2>
          {mostrarLugar && evento.lugares && evento.lugares.nombre !== evento.nombre && (
            <p className="mt-0.5 flex items-start gap-1.5 text-base font-semibold text-foreground">
              <MapPin className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden /> {evento.lugares.nombre}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {fmtFecha(evento.fecha)}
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
          <EditarEvento evento={evento} onListo={() => setEditando(false)} onMover={esSuper ? () => setMoviendo(true) : undefined} />
        </div>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-background px-3.5 py-3 sm:grid-cols-4">
            <Cifra titulo="Vendido" valor={fmtCRC(resumen?.ventas_total ?? 0)} color="text-exito" />
            <Cifra titulo="Fotos" valor={String(resumen?.fotos ?? 0)} />
            <Cifra titulo="Gastos" valor={fmtCRC(resumen?.gastos ?? 0)} color="text-aviso" />
            <Cifra titulo="Ganancia" valor={fmtCRC(resumen?.ganancia ?? 0)} color={(resumen?.ganancia ?? 0) < 0 ? "text-destructive" : undefined} />
          </div>

          <EstimadoEvento evento={evento} fotos={resumen?.fotos ?? 0} />

          <p className="mb-1.5 mt-3 text-xs font-medium text-muted-foreground">Turnos · tocá uno para ver sus ventas</p>
          <ul className="flex flex-wrap gap-2">
            {evento.turnos.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/app/ventas?turno=${t.id}&de=eventos`}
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
              <Link to={`/app/ventas?turno=${turnoVentas.id}&de=eventos`} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
                <ListChecks className="size-4" /> Ventas
              </Link>
            )}
            <Link to={`/app/gastos?evento=${evento.id}&de=eventos`} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
              <Wallet className="size-4" /> Gastos
            </Link>
            {abiertos.length > 0 && (
              <Link to={`/app/corte?turno=${abiertos[0].id}&de=eventos`} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-acento hover:bg-accent">
                <Printer className="size-4" /> Cerrar turno (corte)
              </Link>
            )}
            <button
              type="button"
              onClick={() => (evento.cerrado ? reabrir() : setConfirmar(true))}
              className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {evento.cerrado ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
              {evento.cerrado ? "Reabrir" : "Cerrar evento"}
            </button>
          </div>
        </>
      )}

      <MoverEvento
        evento={evento}
        abierto={moviendo}
        onCerrar={() => {
          setMoviendo(false)
          setEditando(false)
        }}
      />
      <CerrarEvento evento={evento} abierto={confirmar} onCerrar={() => setConfirmar(false)} />
    </article>
  )
}

type Filtro = "abiertos" | "cerrados"

/** Cada evento es una tarjeta alta: de a pocas. */
const POR_TANDA = 10

export default function EventosPage() {
  const lugarActivo = useLugarActivo()
  const esSuper = useRolMenu() === "super_admin"
  // ?nuevo=1 viene del Resumen o de crear el lugar (con ?lugar=… ya elegido)
  const [params, setParams] = useSearchParams()
  const [cerradosPedidos, setCerradosPedidos] = useState(CERRADOS_POR_TANDA)
  const { data: eventos = [], isLoading, isFetching } = useEventosHasta(lugarActivo, cerradosPedidos)
  // Los montos solo desde el evento más viejo que está en la lista (no todo el historial)
  const masViejo = eventos.at(-1)?.fecha ?? null
  const { data: reporte = [] } = useReporte(masViejo, null, lugarActivo, masViejo !== null)
  const [creando, setCreando] = useState(() => params.has("nuevo"))
  const [filtro, setFiltro] = useState<Filtro | null>(null)

  const resumen = useMemo(() => new Map(reporte.map((f) => [f.evento_id, f])), [reporte])
  const abiertos = eventos.filter((e) => !e.cerrado)
  const cerrados = eventos.filter((e) => e.cerrado)
  const vista: Filtro = filtro ?? (abiertos.length > 0 || cerrados.length === 0 ? "abiertos" : "cerrados")
  const deLaVista = vista === "abiertos" ? abiertos : cerrados
  const [busqueda, setBusqueda] = useState("")
  const lista = deLaVista.filter((e) => coincide(busqueda, e.nombre, e.lugares?.nombre))
  const deAPoco = useDeAPoco(lista, `${lugarActivo}|${vista}|${busqueda}`, POR_TANDA)
  const hayMasCerrados = vista === "cerrados" && cerrados.length >= cerradosPedidos

  return (
    <Pagina>
      <PageHeader
        titulo="Eventos y turnos"
        ayuda={
          esSuper
            ? "El orden es: primero el lugar (con sus precios), después el evento, y dentro del evento el turno. Sin un turno abierto no se puede vender."
            : "Un evento es un día de trabajo. Dentro de cada evento abrís uno o más turnos (mañana, tarde…) y en cada turno se vende. Sin un turno abierto no se puede vender."
        }
      />

      {creando ? (
        <NuevoEvento
          lugarInicial={params.get("lugar")}
          onListo={() => {
            setCreando(false)
            setFiltro("abiertos")
            setParams({}, { replace: true })
          }}
        />
      ) : (
        <button type="button" data-tour="nuevo-evento" onClick={() => setCreando(true)} className={cn(botonPrimario, "min-h-14 text-base")}>
          <Plus className="size-5" /> Nuevo evento
        </button>
      )}

      {eventos.length > 0 && (
        <div data-tour="filtro-eventos" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
          <button type="button" onClick={() => setFiltro("abiertos")} className={pildora(vista === "abiertos")}>
            Abiertos ({abiertos.length})
          </button>
          <button type="button" onClick={() => setFiltro("cerrados")} className={pildora(vista === "cerrados")}>
            Cerrados ({cerrados.length}{cerrados.length >= cerradosPedidos && "+"})
          </button>
        </div>
      )}

      {deLaVista.length > MUCHAS && <Buscador valor={busqueda} onCambio={setBusqueda} etiqueta={esSuper ? "Buscar evento o lugar" : "Buscar un evento"} />}

      {isLoading && eventos.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : eventos.length === 0 ? (
        <Vacio icono={<CalendarDays className="size-6" />} titulo="Todavía no hay eventos" texto="Tocá Nuevo evento para empezar." />
      ) : lista.length === 0 ? (
        <Vacio titulo={busqueda.trim() ? "Ningún evento se llama así" : vista === "abiertos" ? "No hay eventos abiertos" : "No hay eventos cerrados"} />
      ) : (
        deAPoco.visibles.map((ev) => <TarjetaEvento key={ev.id} evento={ev} resumen={resumen.get(ev.id)} mostrarLugar={esSuper} />)
      )}
      <VerMas quedan={deAPoco.quedan} paso={POR_TANDA} onClick={deAPoco.verMas} />
      {hayMasCerrados && deAPoco.quedan === 0 && (
        <button type="button" disabled={isFetching} onClick={() => setCerradosPedidos((n) => n + CERRADOS_POR_TANDA)} className={cn(botonSecundario, "min-h-12")}>
          {isFetching && <Loader2 className="size-4 animate-spin" />} Traer eventos más viejos
        </button>
      )}
    </Pagina>
  )
}
