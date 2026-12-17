import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Banknote, CalendarDays, KeyRound, Printer, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import { useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useEventos, useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useVentasTurno } from "@/features/ventas/hooks/useVentas"
import { useEstadoCorte } from "@/features/corte/hooks/useCorte"
import { useReporte } from "@/features/reports/hooks/useReporte"
import { OperacionesConError } from "@/features/ventas/components/OperacionesConError"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass, textoNaranja, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"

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
          <p className={cn("cifra break-words text-2xl font-bold", textoVerde)}>{fmtCRC(totales.total)}</p>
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
    </div>
  )
}

const ACCESOS: [string, string, LucideIcon][] = [
  ["/app/vender", "Vender", Banknote],
  ["/app/corte", "Corte", Printer],
  ["/app/eventos", "Eventos", CalendarDays],
  ["/app/gastos", "Gastos", Wallet],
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
              <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{e.nombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmtFecha(e.fecha)}
                    {!lugarActivo && e.lugares ? ` · ${e.lugares.nombre}` : ""} · {r ? `${r.fotos} fotos, gastos ${fmtCRC(r.gastos + r.costo_papel)}` : "sin datos"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-muted-foreground">Ganancia</p>
                  <p className={cn("font-bold", (r?.ganancia ?? 0) >= 0 ? textoVerde : textoNaranja)}>{fmtCRC(r?.ganancia ?? 0)}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <nav aria-label="Atajos" data-tour="atajos" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:flex-wrap">
        {ACCESOS.map(([url, texto, Icono]) => (
          <Link
            key={url}
            to={url}
            className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold text-foreground transition hover:border-primary/50 md:rounded-full md:px-4 md:py-2.5"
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
