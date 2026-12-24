import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ChevronRight, ListChecks, Printer, Wallet, type LucideIcon } from "lucide-react"
import { useEstadoCorte } from "@/features/corte/hooks/useCorte"
import { useTurnosDeEvento } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useGastos } from "@/features/gastos/hooks/useGastos"
import { fmtMenos } from "@/shared/components/app/dinero"
import { textoGasto } from "@/shared/components/app/estilos"
import { Linea } from "@/shared/components/app/Linea"
import { fmtCRC } from "@/shared/lib/formato"
import type { FilaReporte } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"

function Apartado({ icono: Icono, titulo, children }: { icono: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-border px-4 py-3">
      <h3 className="mb-1 flex items-center gap-2 text-base font-semibold text-foreground">
        <Icono className="size-5 text-acento" aria-hidden /> {titulo}
      </h3>
      {children}
    </section>
  )
}

/** Línea que lleva a la pantalla de ese apartado, ya abierta donde corresponde. */
function Ir({ a, titulo, detalle, estado }: { a: string; titulo: string; detalle?: ReactNode; estado?: ReactNode }) {
  return (
    <Link to={a} className="-mx-2 flex min-h-12 items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-accent">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-acento underline decoration-border underline-offset-4">{titulo}</span>
        {detalle && <span className="block text-sm text-muted-foreground">{detalle}</span>}
      </span>
      {estado && <span className="shrink-0 text-right text-sm font-semibold">{estado}</span>}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}

function VentasDeTurno({ turno }: { turno: TurnoConEvento }) {
  const { data } = useEstadoCorte(turno.id)
  const n = data?.fotos_vendidas
  return (
    <Ir
      a={`/app/ventas?turno=${turno.id}&de=reporte`}
      titulo={`Ver ventas de ${turno.nombre}`}
      detalle={turno.estado === "abierto" ? "Todavía se está vendiendo" : undefined}
      estado={n != null && <span className="cifra text-foreground">{n === 1 ? "1 foto" : `${n} fotos`}</span>}
    />
  )
}

function PapelDeTurno({ turno }: { turno: TurnoConEvento }) {
  const { data } = useEstadoCorte(turno.id)
  const { papel_inicial: inicial, papel_final: final, papel_sucio: sucio } = data ?? turno
  const d = data?.diferencia
  const estado =
    inicial === null || final === null ? (
      <span className="text-aviso">Falta contar</span>
    ) : d == null ? null : d === 0 ? (
      <span className="text-exito">Cuadra</span>
    ) : (
      <span className="text-aviso">{d < 0 ? `Faltan ${-d} hojas` : `Sobran ${d} hojas`}</span>
    )
  return (
    <Ir
      a={`/app/corte?turno=${turno.id}&de=reporte`}
      titulo={`Ver papel de ${turno.nombre}`}
      detalle={`Empezó con ${inicial ?? "—"} · salieron mal ${sucio} · quedaron ${final ?? "—"}`}
      estado={estado}
    />
  )
}

/** Un evento por dentro: ventas, papel y gastos, cada uno con su enlace a la pantalla. */
export function DetalleEvento({ fila }: { fila: FilaReporte }) {
  const { data: turnos = [], isLoading, isError } = useTurnosDeEvento(fila.evento_id)
  const { gastos, isLoading: cargandoGastos, isError: errorGastos } = useGastos(fila.evento_id)
  const avisoTurnos = isLoading ? "Cargando los turnos…" : isError ? "No se pudieron cargar los turnos. Revisá la señal." : turnos.length === 0 ? "Este evento no tuvo turnos." : null

  return (
    <div className="text-[0.95rem]">
      <Apartado icono={ListChecks} titulo="Ventas">
        <Linea titulo="Efectivo" valor={fmtCRC(fila.efectivo)} />
        <Linea titulo="SINPE" valor={fmtCRC(fila.sinpe)} />
        {avisoTurnos ? <p className="py-1.5 text-sm text-muted-foreground">{avisoTurnos}</p> : turnos.map((t) => <VentasDeTurno key={t.id} turno={t} />)}
      </Apartado>

      <Apartado icono={Printer} titulo="Corte de papel">
        <Linea titulo="Costo del papel" detalle={fila.papel_sucio ? `${fila.papel_sucio} salieron mal` : undefined} valor={fmtMenos(fila.costo_papel)} color={textoGasto} />
        {turnos.map((t) => (
          <PapelDeTurno key={t.id} turno={t} />
        ))}
      </Apartado>

      <Apartado icono={Wallet} titulo="Gastos">
        {gastos.map((g) => (
          <Linea key={g.id} titulo={g.concepto} detalle={g.estado === "subido" ? undefined : g.estado === "error" ? "con error" : "por subir"} valor={fmtMenos(g.monto)} color={textoGasto} />
        ))}
        {gastos.length === 0 && (
          <p className="py-1.5 text-sm text-muted-foreground">
            {cargandoGastos ? "Cargando los gastos…" : errorGastos ? "No se pudieron cargar los gastos. Revisá la señal." : "No hay gastos anotados."}
          </p>
        )}
        {gastos.length > 1 && (
          <div className={cn("border-t border-border")}>
            <Linea titulo="Total de gastos" valor={fmtMenos(fila.gastos)} color={textoGasto} />
          </div>
        )}
        <Ir a={`/app/gastos?evento=${fila.evento_id}&de=reporte`} titulo="Anotar o cambiar gastos" />
      </Apartado>
    </div>
  )
}
