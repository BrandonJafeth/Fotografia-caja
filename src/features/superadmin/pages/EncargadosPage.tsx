import { useMemo, useState, type FormEvent } from "react"
import { ChevronRight, Loader2, MapPin, UserCheck, UserPlus, UserX, X } from "lucide-react"
import { sileo } from "sileo"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useCambiarActivo, useCrearAcceso, usePerfiles } from "@/features/accesos/hooks/useAccesos"
import { EditarAcceso } from "@/features/accesos/components/EditarAcceso"
import { ResultadoAcceso } from "@/features/accesos/components/ResultadoAcceso"
import type { AccesoCreado } from "@/features/accesos/services/accesos.service"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { mensajeError } from "@/shared/lib/formato"
import type { Lugar, Perfil } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"

function NuevoEncargado({ lugar, onCreado, onCancelar }: { lugar: Lugar; onCreado: (a: AccesoCreado) => void; onCancelar: () => void }) {
  const crear = useCrearAcceso()
  const [nombre, setNombre] = useState("")

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) return
    try {
      onCreado(await crear.mutateAsync({ nombre: nombre.trim(), rol: "encargado", lugar_id: lugar.id }))
    } catch (err) {
      sileo.error({ title: "No se pudo crear el encargado", description: mensajeError(err) })
    }
  }

  return (
    <form onSubmit={enviar} className="mt-3 grid gap-3 border-t border-border pt-3">
      <div>
        <Etiqueta htmlFor={`enc-${lugar.id}`}>Nombre del encargado de {lugar.nombre}</Etiqueta>
        <input
          id={`enc-${lugar.id}`}
          autoFocus
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          placeholder="ej. Ana Solís"
          className={campoClass}
          required
        />
      </div>
      <p className="text-xs text-muted-foreground">Se genera un usuario y un PIN de 6 dígitos. El encargado no vence; lo desactivás cuando ya no trabaje.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancelar} className={botonSecundario}>
          <X className="size-4" /> Cancelar
        </button>
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombre.trim()}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Crear
        </button>
      </div>
    </form>
  )
}

export default function EncargadosPage() {
  const { data: lugares = [], isLoading } = useLugares()
  const { data: perfiles = [] } = usePerfiles(null)
  const cambiar = useCambiarActivo()
  const [creandoEn, setCreandoEn] = useState<string | null>(null)
  const [creado, setCreado] = useState<AccesoCreado | null>(null)
  const [aCambiar, setACambiar] = useState<Perfil | null>(null)
  const [editando, setEditando] = useState<Perfil | null>(null)

  const porLugar = useMemo(() => {
    const m = new Map<string, Perfil[]>()
    for (const p of perfiles) {
      if (p.rol !== "encargado" || !p.lugar_id) continue
      m.set(p.lugar_id, [...(m.get(p.lugar_id) ?? []), p])
    }
    return m
  }, [perfiles])

  const ordenados = [...lugares].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))

  return (
    <Pagina>
      <PageHeader
        titulo="Encargados"
        ayuda="El encargado maneja un lugar por vos: abre eventos y turnos, vende, corrige ventas y da acceso al personal de ese lugar. Puede haber uno o más por lugar."
      />

      {creado && <ResultadoAcceso acceso={creado} onCerrar={() => setCreado(null)} />}

      {isLoading && lugares.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : lugares.length === 0 ? (
        <Vacio icono={<MapPin className="size-6" />} titulo="Primero creá un lugar" texto="Cada encargado pertenece a un lugar. Crealo en Lugares y precios." />
      ) : (
        ordenados.map((l) => {
          const encs = porLugar.get(l.id) ?? []
          const activos = encs.filter((p) => p.activo)
          return (
            <section key={l.id} aria-label={l.nombre} data-tour="encargado-lugar" className={cn(panelClass, "p-4", !l.activo && "apagado")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="titular truncate text-xl text-foreground">{l.nombre}</h2>
                  <p className={cn("text-xs", activos.length ? "text-muted-foreground" : "text-aviso")}>
                    {!l.activo ? "Lugar inactivo" : activos.length === 0 ? "Sin encargado activo" : `${activos.length} ${activos.length === 1 ? "encargado" : "encargados"}`}
                  </p>
                </div>
                {l.activo && creandoEn !== l.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setCreado(null)
                      setCreandoEn(l.id)
                    }}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-acento transition hover:border-primary/60"
                  >
                    <UserPlus className="size-4" /> Agregar
                  </button>
                )}
              </div>

              {encs.length > 0 && (
                <ul className="mt-3 divide-y divide-border border-t border-border">
                  {encs.map((p) => (
                    <li key={p.id} className={cn("flex items-center gap-3 py-2.5", !p.activo && "apagado")}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/40 text-sm font-semibold text-acento">
                        {p.nombre.trim().charAt(0).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditando(p)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 text-left transition hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">{p.nombre}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.usuario} · {p.activo ? "activo" : "desactivado"}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-acento">
                          Ajustar <ChevronRight className="size-4" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setACambiar(p)}
                        className={cn(
                          "flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition",
                          p.activo ? "text-destructive hover:bg-destructive/10" : "text-exito hover:bg-exito/10",
                        )}
                      >
                        {p.activo ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
                        <span className="max-sm:sr-only">{p.activo ? "Desactivar" : "Reactivar"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {creandoEn === l.id && (
                <NuevoEncargado
                  lugar={l}
                  onCancelar={() => setCreandoEn(null)}
                  onCreado={(a) => {
                    setCreandoEn(null)
                    setCreado(a)
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }}
                />
              )}
            </section>
          )
        })
      )}

      <p className="text-xs text-muted-foreground">
        ¿Un encargado olvidó su PIN? Tocalo y “Darle un PIN nuevo”: sigue siendo el mismo usuario.
      </p>

      <EditarAcceso
        perfil={editando}
        onCerrar={() => setEditando(null)}
        onPinNuevo={(a) => {
          setCreado(a)
          window.scrollTo({ top: 0, behavior: "smooth" })
        }}
      />

      <ConfirmModal
        open={!!aCambiar}
        onOpenChange={(o) => !o && setACambiar(null)}
        onConfirm={async () => {
          if (!aCambiar) return
          const activo = !aCambiar.activo
          try {
            await cambiar.mutateAsync({ id: aCambiar.id, activo })
            sileo.success({ title: `${aCambiar.nombre} ${activo ? "reactivado" : "desactivado"}`, duration: 1500 })
          } catch (e) {
            sileo.error({ title: "No se pudo cambiar", description: mensajeError(e) })
          }
          setACambiar(null)
        }}
        title={aCambiar?.activo ? "¿Desactivar este encargado?" : "¿Reactivar este encargado?"}
        description={
          aCambiar
            ? aCambiar.activo
              ? `${aCambiar.nombre} (${aCambiar.usuario}) ya no va a poder entrar.`
              : `${aCambiar.nombre} (${aCambiar.usuario}) va a poder entrar otra vez con su PIN.`
            : undefined
        }
        confirmText={aCambiar?.activo ? "Desactivar" : "Reactivar"}
        variant={aCambiar?.activo ? "destructive" : "default"}
      />
    </Pagina>
  )
}
