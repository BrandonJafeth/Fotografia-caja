import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Banknote, CalendarDays, ChevronRight, KeyRound, ListChecks, Printer, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import { useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useEventos, useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useVentasTurno } from "@/features/ventas/hooks/useVentas"
import { useEstadoCorte } from "@/features/corte/hooks/useCorte"
import { useReporte } from "@/features/reports/hooks/useReporte"
import { VentasRechazadas } from "@/features/ventas/components/VentasRechazadas"
import { OperacionesConError } from "@/features/ventas/components/OperacionesConError"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { CuentaCorta } from "@/shared/components/app/Cuenta"
import { Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass, textoNaranja } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"

const botonTurno = "flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-secondary px-2 text-sm font-semibold text-foreground transition hover:bg-accent"

function TurnoEnCurso({ turno, mostrarLugar }: { turno: TurnoConEvento; mostrarLugar: boolean }) {
  const { totales } = useVentasTurno(turno.id)
  const { data: corte } = useEstadoCorte(turno.id)
  // papel disponible = inicial − fotos (incluye pendientes del teléfono) − sucio
  const disponible =
    corte?.papel_inicial === null || corte?.papel_inicial === undefined
      ? null
      : corte.papel_inicial - Math.max(totales.fotos, corte.fotos_vendidas ?? 0) - corte.papel_sucio

  return (
    <div className={cn(panelClass, "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="titular truncate text-xl text-foreground">
            {turno.eventos?.nombre} · {turno.nombre}
          </p>
          {mostrarLugar && <p className="text-sm text-muted-foreground">{turno.lugares?.nombre}</p>}
        </div>
      </div>
      {/* El monto va en su propia fila: con millones no cabe en un tercio del ancho */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="col-span-2 min-w-0">
          <p className="text-xs text-muted-foreground">Vendido · {totales.ventas} ventas</p>
          <p className="cifra break-words text-2xl font-bold text-foreground">{fmtCRC(totales.total)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Fotos</p>
          <p className="text-lg font-bold text-foreground">{totales.fotos}</p>
          {totales.pendientes > 0 && <p className={cn("text-xs", textoNaranja)}>{totales.pendientes} por subir</p>}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Papel disponible</p>
          <p className={cn("text-lg font-bold", disponible !== null && disponible < 20 ? textoNaranja : "text-foreground")}>
            {disponible ?? "—"}
          </p>
          {disponible === null && <p className="text-xs text-muted-foreground">falta papel inicial</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
        <Link to={`/app/ventas?turno=${turno.id}`} className={botonTurno}>
          <ListChecks className="size-4 shrink-0" /> Ver ventas
        </Link>
        <Link to={`/app/corte?turno=${turno.id}`} className={botonTurno}>
          <Printer className="size-4 shrink-0" /> Contar papel
        </Link>
      </div>
    </div>
  )
}

/** En el teléfono no se repiten los que ya están en la barra de abajo. */
const ACCESOS: [string, string, LucideIcon, enBarra?: true][] = [
  ["/app/vender", "Vender", Banknote, true],
  ["/app/corte", "Papel", Printer, true],
  ["/app/gastos", "Gastos", Wallet, true],
  ["/app/eventos", "Eventos", CalendarDays],
  ["/app/ventas", "Ventas", ListChecks],
  ["/app/reportes", "Reportes", TrendingUp],
  ["/app/accesos", "Accesos", KeyRound],
]

export default function InicioPage() {
  const lugarActivo = useLugarActivo()
  const { data: turnos = [], isLoading } = useTurnosAbiertos(lugarActivo)
  const { data: eventos = [] } = useEventos(lugarActivo)
  const abiertos = useMemo(() => eventos.filter((e) => !e.cerrado), [eventos])
  const [desde] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 60)
    return hoyISO(d)
  })
  const { data: reporte = [] } = useReporte(desde, null, lugarActivo, abiertos.length > 0)
  const ganancias = useMemo(() => new Map(reporte.map((r) => [r.evento_id, r])), [reporte])

  return (
    <Pagina>
      <PageHeader
        titulo="Inicio"
        ayuda="Acá ves los turnos abiertos de tu lugar y cuánto se ha vendido. Desde acá entrás a vender, a ver las ventas o a cerrar el turno con el corte de papel."
      />
      <OperacionesConError />
      <VentasRechazadas />

      {isLoading && turnos.length === 0 ? (
        <div className={cn(panelClass, "h-36 animate-pulse")} />
      ) : turnos.length === 0 ? (
        <Vacio icono={<CalendarDays className="size-6" />} titulo="No hay turnos abiertos" texto="Creá un evento y abrí un turno para vender.">
          <Link to="/app/eventos" className="btn-primario mt-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            Ir a eventos
          </Link>
        </Vacio>
      ) : (
        turnos.map((t) => <TurnoEnCurso key={t.id} turno={t} mostrarLugar={!lugarActivo} />)
      )}

      {abiertos.length > 0 && (
        <div data-tour="eventos-hoy" className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
          {abiertos.map((e) => {
            const r = ganancias.get(e.id)
            return (
              <Link key={e.id} to={`/app/reportes?desde=${e.fecha}&hasta=${e.fecha}&evento=${e.id}`} className="block px-4 py-3.5 transition hover:bg-accent">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block break-words font-semibold leading-snug text-foreground">{e.nombre}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {fmtFecha(e.fecha)}
                      {!lugarActivo && e.lugares && e.lugares.nombre !== e.nombre ? ` · ${e.lugares.nombre}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-acento">
                    Ver <ChevronRight className="size-5" aria-hidden />
                  </span>
                </span>
                {r && <CuentaCorta className="mt-2" ventas={r.ventas_total} gastado={r.costo_papel + r.gastos} ganancia={r.ganancia} />}
              </Link>
            )
          })}
        </div>
      )}

      <nav aria-label="Atajos" data-tour="atajos" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:flex-wrap">
        {ACCESOS.map(([url, texto, Icono, enBarra]) => (
          <Link
            key={url}
            to={url}
            className={cn("flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold text-foreground transition hover:border-primary/50 md:rounded-full md:px-4 md:py-2.5", enBarra && "max-md:hidden")}
          >
            <Icono className="size-4 text-acento" />
            {texto}
          </Link>
        ))}
      </nav>

      <EstadoSync />
    </Pagina>
  )
}
