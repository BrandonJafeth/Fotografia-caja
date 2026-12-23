import { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { CalendarRange, ChevronLeft, ChevronRight, Send, Share2, TrendingUp } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Linea } from "@/shared/components/app/Linea"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { EventosBarras } from "../components/EventosBarras"
import { PorLugar } from "../components/PorLugar"
import { useReporte } from "../hooks/useReporte"
import { calcularPeriodo, type Modo } from "../utils/periodo"
import { resumir, textoReporte, urlWhatsApp } from "../utils/textoReporte"

const MODOS: [Modo, string][] = [
  ["dia", "Día"],
  ["semana", "Semana"],
  ["mes", "Mes"],
]

export default function ReportesPage() {
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares()
  const setLugar = useSesionStore((st) => st.setLugarSeleccionado)
  const esSuper = useRolMenu() === "super_admin"
  // Fechas y evento abierto van en la dirección: al volver de Ventas o Gastos el reporte sigue igual
  const [params, setParams] = useSearchParams()
  const cambiar = (c: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(c)) {
          if (v === null) q.delete(k)
          else q.set(k, v)
        }
        return q
      },
      { replace: true },
    )
  const modo: Modo = MODOS.find(([m]) => m === params.get("ver"))?.[0] ?? "mes"
  const atras = Math.min(600, Math.max(0, Math.floor(Number(params.get("atras"))) || 0))
  const fecha = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(k) ?? "") ? params.get(k)! : hoyISO())
  const conFechas = params.has("desde")
  const desdeP = fecha("desde")
  const hastaP = fecha("hasta")
  const p = calcularPeriodo(modo, atras)
  const [desde, hasta] = conFechas ? [desdeP, hastaP] : [p.desde, p.hasta]

  const { data: filas = [], isLoading, isError } = useReporte(desde, hasta, lugarActivo)
  const r = useMemo(() => resumir(filas), [filas])
  const nombreLugar = lugarActivo ? (lugares.find((l) => l.id === lugarActivo)?.nombre ?? "Lugar") : "Todos los lugares"
  const periodo = desde === hasta ? fmtFecha(desde) : `${fmtFecha(desde)} al ${fmtFecha(hasta)}`
  // Con un solo evento se abre de una vez; "ninguno" = lo cerró
  const abierto = params.get("evento") ?? (filas.length === 1 ? filas[0].evento_id : null)
  const verLugar = (id: string | null) => {
    setLugar(id)
    cambiar({ evento: null })
    window.scrollTo({ top: 0 })
  }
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
        subtitulo={<span className="text-base font-semibold text-foreground">{nombreLugar}</span>}
        ayuda={
          esSuper
            ? "Cuánto se vendió y cuánto se ganó. Primero ves todo junto; tocá un lugar para entrar y ver sus ventas, corte de papel y gastos. La ganancia ya tiene restado el papel y los gastos."
            : "Cuánto se vendió y cuánto se ganó. Tocá un evento para ver sus ventas, corte de papel y gastos. La ganancia ya tiene restado el papel y los gastos."
        }
      />
      {esSuper && lugarActivo && (
        <button type="button" onClick={() => verLugar(null)} className="-my-2 -ml-2 flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 text-base font-semibold text-acento hover:bg-accent">
          <ChevronLeft className="size-5" /> Ver todos los lugares
        </button>
      )}

      <section data-tour="periodo" aria-label="Fechas del reporte" className={cn(panelClass, "p-3")}>
        {conFechas ? (
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Etiqueta htmlFor="desde">Desde</Etiqueta>
                <input id="desde" type="date" value={desdeP} max={hastaP} onChange={(e) => e.target.value && cambiar({ desde: e.target.value })} className={campoClass} />
              </div>
              <div className="min-w-0">
                <Etiqueta htmlFor="hasta">Hasta</Etiqueta>
                <input id="hasta" type="date" value={hastaP} min={desdeP} onChange={(e) => e.target.value && cambiar({ hasta: e.target.value })} className={campoClass} />
              </div>
            </div>
            <button type="button" onClick={() => cambiar({ desde: null, hasta: null })} className="min-h-10 text-sm font-semibold text-acento">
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
                  onClick={() => cambiar({ ver: valor, atras: null })}
                  className={cn(pildora(modo === valor), "min-h-11 w-full px-1")}
                >
                  {texto}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => cambiar({ atras: String(atras + 1) })}
                aria-label="Anterior"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50"
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 flex-1 text-center" aria-live="polite">
                <p className="titular truncate text-lg leading-tight text-foreground">{p.titulo}</p>
                <p className="text-xs text-muted-foreground">{p.detalle}</p>
              </div>
              <button
                type="button"
                onClick={() => cambiar({ atras: String(Math.max(0, atras - 1)) })}
                disabled={!p.haySiguiente}
                aria-label="Siguiente"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50 disabled:invisible"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
            <button type="button" onClick={() => cambiar({ desde: p.desde, hasta: p.hasta })} className="mt-1 flex min-h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-acento">
              <CalendarRange className="size-4" /> Elegir otras fechas
            </button>
          </>
        )}
      </section>

      {isLoading && filas.length === 0 ? (
        <div className={cn(panelClass, "h-52 animate-pulse")} />
      ) : sinDatos ? (
        <Vacio icono={<TrendingUp className="size-6" />} titulo={lugarActivo ? `${nombreLugar} no tuvo eventos en estas fechas` : "No hubo eventos en estas fechas"} texto="Probá con la flecha de la izquierda para ver fechas anteriores." />
      ) : (
        <section aria-label="Resumen" className={cn(panelClass, "px-4 py-3")}>
          <Linea titulo="Vendido" detalle={`${r.fotos.toLocaleString("es-CR")} fotos`} valor={fmtCRC(r.ventas)} color={textoVerde} />
          <Linea signo="−" titulo="Papel" detalle={r.papelSucio ? `${r.papelSucio} hojas salieron mal` : undefined} valor={fmtCRC(r.costoPapel)} />
          <Linea signo="−" titulo="Gastos" valor={fmtCRC(r.gastos)} />
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-2.5">
            <p className="font-semibold text-foreground">
              <span className="mr-1.5 inline-block w-3 text-muted-foreground">=</span>Ganancia
            </p>
            <p className={cn("titular cifra ml-auto text-right text-3xl", r.ganancia >= 0 ? textoVerde : "text-destructive")}>{fmtCRC(r.ganancia)}</p>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Cobrado en efectivo <span className="cifra font-semibold text-foreground">{fmtCRC(r.efectivo)}</span>
            <span className="mx-1.5">·</span>
            SINPE <span className="cifra font-semibold text-foreground">{fmtCRC(r.sinpe)}</span>
          </p>
        </section>
      )}

      {isError && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm font-medium text-destructive">
          No se pudo cargar el reporte. Revisá la conexión.
        </div>
      )}

      {filas.length > 0 &&
        (lugarActivo ? (
          <EventosBarras filas={filas} abierto={abierto} onAbrir={(id) => cambiar({ evento: id ?? "ninguno" })} />
        ) : (
          <PorLugar filas={filas} onEntrar={verLugar} />
        ))}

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

      {filas.length > 0 && (
        <button type="button" className="min-h-11 text-sm text-muted-foreground underline underline-offset-4" onClick={() => {
          void navigator.clipboard?.writeText(textoReporte(`Reporte ${nombreLugar}`, periodo, filas)).then(() => sileo.success({ title: "Copiado", duration: 1200 }))
        }}>
          Copiar texto del reporte
        </button>
      )}
    </Pagina>
  )
}
