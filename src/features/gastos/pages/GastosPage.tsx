import { useMemo, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { Clock3, Loader2, Minus, Pencil, Plus, Trash2, Wallet } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useEventosConElegido } from "@/features/eventos/hooks/useEventos"
import { fmtMenos } from "@/shared/components/app/dinero"
import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { BotonVolver } from "@/shared/components/app/BotonVolver"
import { Dato, Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, campoClass, panelClass, pildora, textoGasto, textoNaranja } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFecha, mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { conceptoPersonal, PERSONAL, TIPOS, type Tipo } from "../conceptos"
import { useAgregarGasto, useBorrarGasto, useEditarGasto, useGastos, type GastoVista } from "../hooks/useGastos"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"

export default function GastosPage() {
  const usuarioId = useSesionStore((s) => s.perfil!.id)
  const lugarActivo = useLugarActivo()
  // ?evento=… viene de Eventos
  const [params] = useSearchParams()
  const [elegido, setElegido] = useState<string | null>(() => params.get("evento"))
  const { eventos, isLoading: cargandoEventos } = useEventosConElegido(lugarActivo, elegido)
  const evento = useMemo(
    () => cargandoEventos ? null : eventos.find((e) => e.id === elegido) ?? eventos.find((e) => !e.cerrado) ?? eventos[0] ?? null,
    [eventos, elegido, cargandoEventos],
  )

  const { gastos, total, isLoading } = useGastos(evento?.id ?? null)
  const agregar = useAgregarGasto()
  const borrar = useBorrarGasto()
  const [tipo, setTipo] = useState<Tipo>("Ayudantes")
  const [personas, setPersonas] = useState(2)
  const [nota, setNota] = useState("")
  const [concepto, setConcepto] = useState("")
  const [monto, setMonto] = useState("")
  const [aBorrar, setABorrar] = useState<GastoVista | null>(null)
  const [aEditar, setAEditar] = useState<GastoVista | null>(null)

  const esPersonal = !!PERSONAL[tipo]
  const valor = Number(monto) || 0
  const totalNuevo = esPersonal ? valor * personas : valor
  const conceptoFinal = esPersonal ? conceptoPersonal(tipo, personas, valor, nota) : tipo === "Otro" ? concepto.trim() : concepto.trim() || tipo

  const elegirTipo = (t: Tipo) => {
    setTipo(t)
    setPersonas(t === "Ayudantes" ? 2 : 1)
    setConcepto("")
    setNota("")
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!evento || !conceptoFinal || !(totalNuevo > 0)) return
    try {
      await agregar.mutateAsync({ eventoId: evento.id, lugarId: evento.lugar_id, concepto: conceptoFinal, monto: Math.round(totalNuevo), usuarioId })
      sileo.success({ title: `${conceptoFinal} · ${fmtCRC(totalNuevo)}`, duration: 1800 })
      setMonto("")
      setNota("")
      setConcepto("")
    } catch (err) {
      sileo.error({ title: "No se guardó el gasto", description: mensajeError(err) })
    }
  }

  return (
    <Pagina>
      <BotonVolver />
      <PageHeader
        titulo="Gastos"
        ayuda="Anotá lo que se paga en cada evento: ayudantes, impresor, transporte, comida… Si son varias personas, poné cuántas y cuánto a cada una; la app saca el total. Los gastos se restan de lo vendido para calcular la ganancia."
      />
      {!cargandoEventos && eventos.length === 0 ? (
        <Vacio icono={<Wallet className="size-6" />} titulo="Primero creá un evento" />
      ) : (
        <>
          <ElegirLista
            tour="elegir-evento"
            que="eventos"
            sinResultado="No está entre los últimos eventos. Los más viejos se abren desde Reportes."
            etiqueta="Evento"
            valor={evento?.id ?? null}
            onCambio={setElegido}
            visibles={4}
            opciones={eventos.map((ev) => ({
              id: ev.id,
              titulo: ev.nombre,
              detalle: [fmtFecha(ev.fecha), !lugarActivo && ev.lugares?.nombre].filter(Boolean).join(" · "),
              marca: ev.cerrado ? <span className="text-muted-foreground">cerrado</span> : <span className="text-exito">abierto</span>,
              apagada: ev.cerrado,
            }))}
          />

          <Panel>
            <form onSubmit={enviar} data-tour="form-gasto" className="grid grid-cols-1 gap-4">
              <div>
                <p className="mb-1.5 text-sm font-medium text-muted-foreground">¿Qué se pagó?</p>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(max(6.25rem,30%),1fr))] gap-1.5">
                  {TIPOS.map((t) => (
                    <button key={t} type="button" onClick={() => elegirTipo(t)} className={cn(pildora(tipo === t), "border border-border px-2 py-2.5")}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {esPersonal ? (
                <>
                  <div className="grid grid-cols-2 items-end gap-3">
                    <div className="min-w-0">
                      <p className="mb-1.5 text-sm font-medium text-muted-foreground">¿Cuántas personas?</p>
                      <div className="flex h-14 items-center justify-between rounded-xl border border-input bg-background px-1">
                        <button
                          type="button"
                          aria-label="Una persona menos"
                          disabled={personas <= 1}
                          onClick={() => setPersonas((n) => Math.max(1, n - 1))}
                          className="flex size-11 items-center justify-center rounded-lg bg-secondary text-foreground disabled:opacity-40"
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="cifra text-xl font-bold text-foreground">{personas}</span>
                        <button
                          type="button"
                          aria-label="Una persona más"
                          disabled={personas >= 50}
                          onClick={() => setPersonas((n) => Math.min(50, n + 1))}
                          className="flex size-11 items-center justify-center rounded-lg bg-secondary text-foreground disabled:opacity-40"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <Etiqueta htmlFor="monto">{personas > 1 ? "Pago a cada uno (₡)" : "Pago (₡)"}</Etiqueta>
                      <input
                        id="monto"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={monto}
                        onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))}
                        placeholder="0"
                        className={cn(campoClass, "h-14 text-xl font-bold")}
                      />
                    </div>
                  </div>
                  <div>
                    <Etiqueta htmlFor="nota">Nombres o nota (opcional)</Etiqueta>
                    <input id="nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="ej. Juan, Ana, Luis" className={campoClass} />
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                  <div>
                    <Etiqueta htmlFor="concepto">{tipo === "Otro" ? "¿Qué fue?" : "Detalle (opcional)"}</Etiqueta>
                    <input
                      id="concepto"
                      value={concepto}
                      onChange={(e) => setConcepto(e.target.value)}
                      placeholder={tipo === "Otro" ? "ej. Marcos para fotos" : tipo}
                      className={cn(campoClass, "h-14")}
                    />
                  </div>
                  <div>
                    <Etiqueta htmlFor="monto">Monto (₡)</Etiqueta>
                    <input
                      id="monto"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))}
                      placeholder="0"
                      className={cn(campoClass, "h-14 text-xl font-bold")}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-3 rounded-xl bg-background px-3.5 py-2.5">
                <span className="min-w-0 truncate text-sm text-muted-foreground">{conceptoFinal || "—"}</span>
                <span className="cifra shrink-0 text-lg font-bold text-foreground">{fmtCRC(totalNuevo)}</span>
              </div>

              {evento && (
                <p className="-mb-2 text-sm text-muted-foreground">
                  Se anota en{" "}
                  <b className="font-semibold text-foreground">
                    {evento.nombre}
                    {evento.lugares && evento.lugares.nombre !== evento.nombre ? `, ${evento.lugares.nombre}` : ""}
                  </b>{" "}
                  ({fmtFecha(evento.fecha)})
                </p>
              )}
              <button type="submit" className={botonPrimario} disabled={!evento || agregar.isPending || !conceptoFinal || !(totalNuevo > 0)}>
                {agregar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Agregar gasto
              </button>
            </form>
          </Panel>

          <Dato titulo="Total de gastos del evento (sin el papel)" valor={fmtMenos(total)} color={textoGasto} />

          {isLoading && gastos.length === 0 ? (
            <div className={cn(panelClass, "h-24 animate-pulse")} />
          ) : gastos.length === 0 ? (
            <Vacio titulo="Sin gastos en este evento" />
          ) : (
            <ul data-tour="lista-gastos" className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
              {gastos.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-x-3 px-4 py-3">
                  <div className="min-w-[9rem] flex-1">
                    <p className="break-words font-semibold text-foreground">{g.concepto}</p>
                    {g.estado !== "subido" && (
                      <p className={cn("flex items-center gap-1 text-xs font-semibold", g.estado === "error" ? "text-destructive" : textoNaranja)}>
                        <Clock3 className="size-3.5" /> {g.estado === "error" ? `Con error: ${g.error ?? ""}` : "Pendiente de subir"}
                      </p>
                    )}
                  </div>
                  <span className={cn("cifra ml-auto font-bold", textoGasto)}>{fmtMenos(g.monto)}</span>
                  {g.estado === "subido" && (
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => setAEditar(g)} aria-label={`Editar ${g.concepto}`} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" onClick={() => setABorrar(g)} aria-label={`Borrar ${g.concepto}`} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <EditarGasto gasto={aEditar} onCerrar={() => setAEditar(null)} />

      <ConfirmModal
        open={!!aBorrar}
        onOpenChange={(o) => !o && setABorrar(null)}
        onConfirm={async () => {
          if (!aBorrar) return
          try {
            await borrar.mutateAsync(aBorrar.id)
          } catch (e) {
            sileo.error({ title: "No se pudo borrar", description: mensajeError(e) })
          }
          setABorrar(null)
        }}
        title="¿Borrar este gasto?"
        description={aBorrar ? `${aBorrar.concepto} · ${fmtCRC(aBorrar.monto)}` : undefined}
        confirmText="Borrar"
        variant="destructive"
      />
    </Pagina>
  )
}

/** Corregir monto o concepto de un gasto ya anotado. */
function EditarGasto({ gasto, onCerrar }: { gasto: GastoVista | null; onCerrar: () => void }) {
  return (
    <Dialog open={!!gasto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent>
        {gasto && <FormEditarGasto key={gasto.id} gasto={gasto} onCerrar={onCerrar} />}
      </DialogContent>
    </Dialog>
  )
}

function FormEditarGasto({ gasto, onCerrar }: { gasto: GastoVista; onCerrar: () => void }) {
  const editar = useEditarGasto()
  const [concepto, setConcepto] = useState(gasto.concepto)
  const [monto, setMonto] = useState(String(gasto.monto))
  const n = Number(monto.replace(/\D/g, "")) || 0
  const cambio = concepto.trim() !== gasto.concepto || n !== gasto.monto

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!concepto.trim() || n <= 0) return
    try {
      await editar.mutateAsync({ id: gasto.id, concepto: concepto.trim(), monto: n })
      sileo.success({ title: "Gasto corregido", duration: 1500 })
      onCerrar()
    } catch (err) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(err) })
    }
  }

  return (
    <form onSubmit={guardar} className="grid grid-cols-1 gap-4">
      <DialogHeader>
        <DialogTitle className="titular text-xl">Corregir gasto</DialogTitle>
        <DialogDescription>Antes era {fmtCRC(gasto.monto)}.</DialogDescription>
      </DialogHeader>
      <div className="min-w-0">
        <Etiqueta htmlFor="eg-concepto">¿En qué se gastó?</Etiqueta>
        <input id="eg-concepto" value={concepto} maxLength={120} onChange={(e) => setConcepto(e.target.value)} className={campoClass} />
      </div>
      <div className="min-w-0">
        <Etiqueta htmlFor="eg-monto">Monto (₡)</Etiqueta>
        <input id="eg-monto" inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))} className={campoClass} />
      </div>
      <button type="submit" className={botonPrimario} disabled={!cambio || !concepto.trim() || n <= 0 || editar.isPending}>
        {editar.isPending && <Loader2 className="size-4 animate-spin" />} Guardar · {fmtCRC(n)}
      </button>
    </form>
  )
}
