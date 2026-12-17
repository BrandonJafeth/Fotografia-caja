import { useMemo, useState } from "react"
import { CalendarRange, ChevronLeft, ChevronRight, Send, Share2, TrendingUp } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { EventosBarras } from "../components/EventosBarras"
import { useReporte } from "../hooks/useReporte"
import { calcularPeriodo, type Modo } from "../utils/periodo"
import { resumir, textoReporte, urlWhatsApp } from "../utils/textoReporte"

const MODOS: [Modo, string][] = [
  ["dia", "Día"],
  ["semana", "Semana"],
  ["mes", "Mes"],
]

/** Una línea de la cuenta: Vendido / − Papel / − Gastos. */
function Linea({ signo, titulo, detalle, valor, color }: { signo?: string; titulo: string; detalle?: string; valor: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <p className="min-w-0 text-foreground">
        {signo && <span className="mr-1.5 inline-block w-3 text-muted-foreground">{signo}</span>}
        {titulo}
        {detalle && <span className="ml-1.5 text-xs text-muted-foreground">{detalle}</span>}
      </p>
      <p className={cn("cifra shrink-0 font-semibold", color ?? "text-foreground")}>{valor}</p>
    </div>
  )
}

export default function ReportesPage() {
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares()
  const [modo, setModo] = useState<Modo>("mes")
  const [atras, setAtras] = useState(0)
  const [conFechas, setConFechas] = useState(false)
  const [desdeP, setDesdeP] = useState(hoyISO)
  const [hastaP, setHastaP] = useState(hoyISO)
  const p = calcularPeriodo(modo, atras)
  const [desde, hasta] = conFechas ? [desdeP, hastaP] : [p.desde, p.hasta]

  const { data: filas = [], isLoading, isError } = useReporte(desde, hasta, lugarActivo)
  const r = useMemo(() => resumir(filas), [filas])
  const nombreLugar = lugarActivo ? (lugares.find((l) => l.id === lugarActivo)?.nombre ?? "Lugar") : "Todos los lugares"
  const periodo = desde === hasta ? fmtFecha(desde) : `${fmtFecha(desde)} al ${fmtFecha(hasta)}`
  const sinDatos = !isLoading && !isError && filas.length === 0

  const enviar = async (modo: "whatsapp" | "compartir") => {
    const texto = textoReporte(`Reporte ${nombreLugar}`, periodo, filas)
    if (modo === "compartir" && navigator.share) {
      try {
        await navigator.share({ title: "Reporte", text: texto })
      } catch {
        // el usuario canceló
      }
      return
    }
    window.open(urlWhatsApp(texto), "_blank", "noopener")
  }

  const puedeCompartir = typeof navigator !== "undefined" && !!navigator.share

  return (
    <Pagina className="max-w-5xl">
      <PageHeader
        titulo="Reportes"
        subtitulo={nombreLugar}
        ayuda="Cuánto se vendió y cuánto se ganó. Elegí día, semana o mes y usá las flechas para ir hacia atrás. La ganancia ya tiene restado el papel y los gastos."
      />

      <section data-tour="periodo" aria-label="Fechas del reporte" className={cn(panelClass, "p-3")}>
        {conFechas ? (
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Etiqueta htmlFor="desde">Desde</Etiqueta>
                <input id="desde" type="date" value={desdeP} max={hastaP} onChange={(e) => setDesdeP(e.target.value)} className={campoClass} />
              </div>
              <div className="min-w-0">
                <Etiqueta htmlFor="hasta">Hasta</Etiqueta>
                <input id="hasta" type="date" value={hastaP} min={desdeP} onChange={(e) => setHastaP(e.target.value)} className={campoClass} />
              </div>
            </div>
            <button type="button" onClick={() => setConFechas(false)} className="min-h-10 text-sm font-semibold text-acento">
              Volver a día / semana / mes
            </button>
          </div>
        ) : (
          <>
            <div role="radiogroup" aria-label="Ver por" className="grid grid-cols-3 gap-1 rounded-xl bg-background p-1">
              {MODOS.map(([valor, texto]) => (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={modo === valor}
                  onClick={() => {
                    setModo(valor)
                    setAtras(0)
                  }}
                  className={cn(pildora(modo === valor), "w-full")}
                >
                  {texto}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAtras((a) => a + 1)}
                aria-label="Anterior"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50"
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 flex-1 text-center" aria-live="polite">
                <p className="titular truncate text-lg leading-tight text-foreground">{p.titulo}</p>
                <p className="truncate text-xs text-muted-foreground">{p.detalle}</p>
              </div>
              <button
                type="button"
                onClick={() => setAtras((a) => Math.max(0, a - 1))}
                disabled={!p.haySiguiente}
                aria-label="Siguiente"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50 disabled:invisible"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
            <button type="button" onClick={() => setConFechas(true)} className="mt-1 flex min-h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-acento">
              <CalendarRange className="size-4" /> Elegir otras fechas
            </button>
          </>
        )}
      </section>

      {isLoading && filas.length === 0 ? (
        <div className={cn(panelClass, "h-52 animate-pulse")} />
      ) : sinDatos ? (
        <Vacio icono={<TrendingUp className="size-6" />} titulo="No hubo eventos en estas fechas" texto="Probá con la flecha de la izquierda para ver fechas anteriores." />
      ) : (
        <section aria-label="Resumen" className={cn(panelClass, "px-4 py-3")}>
          <Linea titulo="Vendido" detalle={`${r.fotos.toLocaleString("es-CR")} fotos`} valor={fmtCRC(r.ventas)} color={textoVerde} />
          <Linea signo="−" titulo="Papel" detalle={r.papelSucio ? `${r.papelSucio} hojas sucias` : undefined} valor={fmtCRC(r.costoPapel)} />
          <Linea signo="−" titulo="Gastos" valor={fmtCRC(r.gastos)} />
          <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-border pt-2.5">
            <p className="font-semibold text-foreground">
              <span className="mr-1.5 inline-block w-3 text-muted-foreground">=</span>Ganancia
            </p>
            <p className={cn("titular cifra break-words text-right text-3xl", r.ganancia >= 0 ? textoVerde : "text-destructive")}>{fmtCRC(r.ganancia)}</p>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Cobrado en efectivo <span className="cifra font-semibold text-foreground">{fmtCRC(r.efectivo)}</span>
            <span className="mx-1.5">·</span>
            SINPE <span className="cifra font-semibold text-foreground">{fmtCRC(r.sinpe)}</span>
          </p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={botonPrimario} disabled={filas.length === 0} onClick={() => enviar("whatsapp")}>
          <Send className="size-4" /> Enviar reporte
        </button>
        {puedeCompartir && (
          <button type="button" className={botonSecundario} disabled={filas.length === 0} onClick={() => enviar("compartir")}>
            <Share2 className="size-4" /> Compartir
          </button>
        )}
      </div>

      {isError && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm font-medium text-destructive">
          No se pudo cargar el reporte. Revisá la conexión.
        </div>
      )}

      {filas.length > 0 && <EventosBarras filas={filas} />}

      {filas.length > 0 && (
        <button type="button" className="text-xs text-muted-foreground underline underline-offset-4" onClick={() => {
          void navigator.clipboard?.writeText(textoReporte(`Reporte ${nombreLugar}`, periodo, filas)).then(() => sileo.success({ title: "Copiado", duration: 1200 }))
        }}>
          Copiar texto del reporte
        </button>
      )}
    </Pagina>
  )
}
