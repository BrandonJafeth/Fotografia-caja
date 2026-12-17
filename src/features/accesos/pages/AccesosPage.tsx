import { useState, type FormEvent } from "react"
import { ChevronRight, KeyRound, Loader2, UserPlus, UserX } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { ElegirLista } from "@/shared/components/app/ElegirLista"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, campoClass, panelClass, pildora } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { NOMBRE_ROL } from "@/shared/components/layout/menu"
import { mensajeError } from "@/shared/lib/formato"
import type { Perfil } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useCambiarActivo, useCrearAcceso, usePerfiles } from "../hooks/useAccesos"
import type { AccesoCreado, NuevoAcceso } from "../services/accesos.service"
import { EditarAcceso } from "../components/EditarAcceso"
import { ResultadoAcceso } from "../components/ResultadoAcceso"
import { fmtVence, vencido } from "../utils"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"

function NuevoAccesoForm({ onCreado }: { onCreado: (a: AccesoCreado) => void }) {
  const rol = useSesionStore((s) => s.perfil!.rol)
  const esSuper = rol === "super_admin"
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares(esSuper)
  const crear = useCrearAcceso()
  const [nombre, setNombre] = useState("")
  const [rolNuevo, setRolNuevo] = useState<NuevoAcceso["rol"]>("cajero")
  const [lugarId, setLugarId] = useState("")
  const [horas, setHoras] = useState("16")

  const lugarFinal = esSuper ? lugarActivo ?? lugarId : undefined
  const roles: NuevoAcceso["rol"][] = esSuper ? ["cajero", "impresor", "encargado"] : ["cajero", "impresor"]

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || (esSuper && !lugarFinal)) return
    try {
      const a = await crear.mutateAsync({
        nombre: nombre.trim(),
        rol: rolNuevo,
        lugar_id: lugarFinal || undefined,
        horas: esSuper && rolNuevo !== "encargado" ? Number(horas) || 16 : undefined,
      })
      setNombre("")
      onCreado(a)
    } catch (err) {
      sileo.error({ title: "No se pudo crear el acceso", description: mensajeError(err) })
    }
  }

  return (
    <Panel>
      <form onSubmit={enviar} data-tour="form-acceso" className="grid gap-3">
        <p className="titular text-lg text-foreground">Nuevo acceso</p>
        <div>
          <Etiqueta htmlFor="ac-nombre">Nombre</Etiqueta>
          <input id="ac-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="ej. María Pérez" className={campoClass} required />
        </div>
        <div>
          <Etiqueta>Rol</Etiqueta>
          <div className="flex gap-1 rounded-xl border border-border bg-background p-1">
            {roles.map((r) => (
              <button key={r} type="button" onClick={() => setRolNuevo(r)} className={cn(pildora(rolNuevo === r), "flex-1")}>
                {NOMBRE_ROL[r]}
              </button>
            ))}
          </div>
        </div>
        {esSuper && (
          <div className="grid grid-cols-2 gap-3">
            {!lugarActivo && (
              <ElegirLista
                className="col-span-2"
                etiqueta="Lugar"
                valor={lugarId || null}
                onCambio={setLugarId}
                opciones={lugares.filter((l) => l.activo).map((l) => ({ id: l.id, titulo: l.nombre }))}
              />
            )}
            {rolNuevo !== "encargado" && (
              <div>
                <Etiqueta htmlFor="ac-horas">Horas</Etiqueta>
                <input id="ac-horas" inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value.replace(/\D/g, ""))} className={campoClass} />
              </div>
            )}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {rolNuevo === "encargado" ? "El encargado no vence." : `Vence en ${esSuper ? Number(horas) || 16 : 16} horas.`} Se genera un usuario y un PIN de 6 dígitos.
        </p>
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombre.trim() || (esSuper && !lugarFinal)}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Crear acceso
        </button>
      </form>
    </Panel>
  )
}

export default function AccesosPage() {
  const miId = useSesionStore((s) => s.perfil!.id)
  const miRol = useSesionStore((s) => s.perfil!.rol)
  const lugarActivo = useLugarActivo()
  const { data: perfiles = [], isLoading } = usePerfiles(lugarActivo)
  const lista = useDeAPoco(perfiles, lugarActivo ?? "todos")
  const { data: lugares = [] } = useLugares()
  const cambiar = useCambiarActivo()
  const [creado, setCreado] = useState<AccesoCreado | null>(null)
  const [desactivar, setDesactivar] = useState<Perfil | null>(null)
  const [editando, setEditando] = useState<Perfil | null>(null)
  const puedeEditar = (p: Perfil) => p.id !== miId && (miRol === "super_admin" || p.rol !== "encargado")
  const nombreLugar = (id: string | null) => lugares.find((l) => l.id === id)?.nombre ?? ""

  return (
    <Pagina>
      <PageHeader
        titulo="Accesos"
        ayuda="Acá le das entrada a la app a quien trabaja en un evento. Elegí su trabajo y el lugar; la app le crea un usuario y un PIN de 6 números que se muestra una sola vez. El acceso se cierra solo a la hora que elijas."
      />
      {creado ? <ResultadoAcceso acceso={creado} onCerrar={() => setCreado(null)} /> : <NuevoAccesoForm onCreado={setCreado} />}

      {isLoading && perfiles.length === 0 ? (
        <div className={cn(panelClass, "h-32 animate-pulse")} />
      ) : perfiles.length === 0 ? (
        <Vacio icono={<KeyRound className="size-6" />} titulo="Sin accesos creados" />
      ) : (
        <ul data-tour="lista-accesos" className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
          {lista.visibles.map((p) => {
            const vencio = vencido(p)
            const inactivo = !p.activo || vencio
            return (
              <li key={p.id} className={cn("flex items-center gap-1 py-1 pl-1 pr-2", inactivo && "apagado")}>
                <button
                  type="button"
                  disabled={!puedeEditar(p)}
                  onClick={() => setEditando(p)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-left transition enabled:hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">
                      {p.nombre} <span className="font-normal text-muted-foreground">· {NOMBRE_ROL[p.rol]}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.usuario}
                      {!lugarActivo && p.lugar_id ? ` · ${nombreLugar(p.lugar_id)}` : ""}
                      {" · "}
                      {!p.activo ? "Desactivado" : vencio ? "Vencido" : p.expira_en ? `vence ${fmtVence(p.expira_en)}` : "no vence"}
                    </span>
                  </span>
                  {puedeEditar(p) && (
                    <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-acento">
                      Ajustar <ChevronRight className="size-4" />
                    </span>
                  )}
                </button>
                {p.activo && !vencio && puedeEditar(p) && (
                  <button
                    type="button"
                    onClick={() => setDesactivar(p)}
                    aria-label={`Desactivar a ${p.nombre}`}
                    className="flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    <UserX className="size-4" /> <span className="max-sm:sr-only">Desactivar</span>
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <VerMas quedan={lista.quedan} onClick={lista.verMas} />
      <EditarAcceso
        perfil={editando}
        onCerrar={() => setEditando(null)}
        onPinNuevo={(a) => {
          setCreado(a)
          window.scrollTo({ top: 0, behavior: "smooth" })
        }}
      />

      <ConfirmModal
        open={!!desactivar}
        onOpenChange={(o) => !o && setDesactivar(null)}
        onConfirm={async () => {
          if (!desactivar) return
          try {
            await cambiar.mutateAsync({ id: desactivar.id, activo: false })
            sileo.success({ title: `${desactivar.nombre} desactivado`, duration: 1500 })
          } catch (e) {
            sileo.error({ title: "No se pudo desactivar", description: mensajeError(e) })
          }
          setDesactivar(null)
        }}
        title="¿Desactivar este acceso?"
        description={desactivar ? `${desactivar.nombre} (${desactivar.usuario}) ya no va a poder entrar ni vender.` : undefined}
        confirmText="Desactivar"
        variant="destructive"
      />
    </Pagina>
  )
}
