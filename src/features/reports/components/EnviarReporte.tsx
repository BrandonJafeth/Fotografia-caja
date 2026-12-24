import { useEffect, useState } from "react"
import { Copy, Download, FileText, MessageCircle } from "lucide-react"
import { sileo } from "sileo"
import { botonPrimario, botonSecundario, panelClass } from "@/shared/components/app/estilos"
import type { FilaReporte } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { archivoReporte, nombreArchivo, prepararPdf } from "../utils/pdfReporte"
import { fechasCompletas } from "../utils/periodo"
import { textoReporte, urlWhatsApp } from "../utils/textoReporte"

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo)
  const a = document.createElement("a")
  a.href = url
  a.download = archivo.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** ¿Este aparato deja mandar archivos a WhatsApp u otra app? En muchas computadoras no: ahí solo se descarga. */
function puedeMandarPdf() {
  try {
    return !!navigator.canShare?.({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] })
  } catch {
    return false
  }
}

const enlace = "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-acento hover:bg-accent disabled:opacity-60"

export function EnviarReporte({ lugar, desde, hasta, filas }: { lugar: string; desde: string; hasta: string; filas: FilaReporte[] }) {
  const [haciendo, setHaciendo] = useState(false)
  const [mandaPdf] = useState(puedeMandarPdf)
  const periodo = fechasCompletas(desde, hasta)

  useEffect(() => {
    void prepararPdf().catch(() => {}) // si falla, se reintenta al tocar el botón
  }, [])

  const pdf = async (modo: "enviar" | "descargar") => {
    setHaciendo(true)
    try {
      const archivo = await archivoReporte({ lugar, periodo, filas }, nombreArchivo(lugar, desde, hasta))
      if (modo === "descargar") {
        descargar(archivo)
        sileo.success({ title: "PDF descargado", duration: 2000 })
        return
      }
      try {
        await navigator.share({ files: [archivo], title: "Reporte de ventas" })
      } catch (e) {
        const nombre = e instanceof Error ? e.name : ""
        if (nombre === "AbortError") return // cerró sin mandar
        if (nombre === "NotAllowedError") sileo.info({ title: "El PDF ya está listo", description: "Tocá Enviar PDF otra vez." })
        else throw e
      }
    } catch {
      sileo.error({ title: "No se pudo hacer el PDF", description: "Intentá de nuevo o mandá el mensaje." })
    } finally {
      setHaciendo(false)
    }
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoReporte(lugar, periodo, filas))
      sileo.success({ title: "Mensaje copiado", duration: 1500 })
    } catch {
      sileo.error({ title: "No se pudo copiar" })
    }
  }

  return (
    <section data-tour="enviar-reporte" aria-labelledby="enviar-reporte" className={cn(panelClass, "p-4")}>
      <h2 id="enviar-reporte" className="text-base font-semibold text-foreground">Enviar este reporte</h2>
      <p className="mb-3 text-sm text-muted-foreground">El PDF trae todo el detalle. El mensaje es el resumen para WhatsApp.</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button type="button" className={botonPrimario} disabled={haciendo} onClick={() => void pdf(mandaPdf ? "enviar" : "descargar")}>
          {mandaPdf ? <FileText className="size-5" /> : <Download className="size-5" />}
          {haciendo ? "Haciendo el PDF…" : mandaPdf ? "Enviar PDF" : "Descargar PDF"}
        </button>
        <a className={botonSecundario} href={urlWhatsApp(textoReporte(lugar, periodo, filas))} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="size-5" /> Enviar mensaje
        </a>
      </div>
      <div className="mt-1.5 flex flex-wrap justify-center gap-x-4">
        {mandaPdf && (
          <button type="button" className={enlace} disabled={haciendo} onClick={() => void pdf("descargar")}>
            <Download className="size-4" /> Descargar PDF
          </button>
        )}
        <button type="button" className={enlace} onClick={() => void copiar()}>
          <Copy className="size-4" /> Copiar mensaje
        </button>
      </div>
    </section>
  )
}
