import { Copy, MessageCircle } from "lucide-react"
import { sileo } from "sileo"
import { botonPrimario, botonSecundario } from "@/shared/components/app/estilos"
import { NOMBRE_ROL } from "@/shared/components/layout/menu"
import { APP_NOMBRE } from "@/shared/constants/marca"
import type { AccesoCreado } from "../services/accesos.service"
import { fmtVence } from "../utils"

function textoAcceso(a: AccesoCreado) {
  return [
    `*${APP_NOMBRE}*`,
    `Rol: ${NOMBRE_ROL[a.rol]}`,
    `Usuario: ${a.usuario}`,
    `PIN: ${a.pin}`,
    a.expira_en ? `Vence: ${fmtVence(a.expira_en)}` : "",
    `Entrar: ${window.location.origin}`,
  ]
    .filter(Boolean)
    .join("\n")
}

/** Usuario + PIN recién creados. El PIN se muestra una sola vez, en casillas grandes para dictarlo. */
export function ResultadoAcceso({ acceso, onCerrar }: { acceso: AccesoCreado; onCerrar: () => void }) {
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`Usuario: ${acceso.usuario}\nPIN: ${acceso.pin}`)
      sileo.success({ title: "Copiado", duration: 1200 })
    } catch {
      sileo.error({ title: "No se pudo copiar" })
    }
  }

  return (
    <section
      aria-label="Acceso creado"
      className="rounded-2xl border border-primary/60 bg-card p-5 text-center ring-1 ring-inset ring-primary/20 animate-in fade-in zoom-in-95 duration-300"
    >
      <p className="text-sm font-medium text-muted-foreground">
        {acceso.nuevo_pin ? "PIN nuevo" : `Acceso de ${NOMBRE_ROL[acceso.rol].toLowerCase()} listo`}
      </p>

      <p className="mt-4 text-xs font-medium text-muted-foreground">Usuario</p>
      <p className="titular select-all text-3xl text-foreground">{acceso.usuario}</p>

      <p className="mt-4 text-xs font-medium text-muted-foreground">PIN</p>
      <div className="mt-1.5 flex justify-center gap-1.5 select-all" aria-label={`PIN ${acceso.pin.split("").join(" ")}`}>
        {acceso.pin.split("").map((d, i) => (
          <span
            key={i}
            aria-hidden
            className="cifra flex h-14 w-11 items-center justify-center rounded-xl border border-primary/50 bg-background text-3xl font-semibold text-acento"
          >
            {d}
          </span>
        ))}
      </div>

      <p className="mt-4 text-sm text-foreground/85">
        {acceso.expira_en ? `Vence ${fmtVence(acceso.expira_en)}` : "No vence"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {acceso.nuevo_pin ? "El PIN anterior ya no sirve. " : ""}Mandalo ahora. Si se pierde, tocá el acceso en la lista y “Nuevo PIN”.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={copiar}>
          <Copy className="size-4" /> Copiar
        </button>
        <a className={botonPrimario} href={`https://wa.me/?text=${encodeURIComponent(textoAcceso(acceso))}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      </div>
      <button type="button" onClick={onCerrar} className="mt-3 px-3 py-2 text-sm font-semibold text-muted-foreground underline underline-offset-4">
        Listo
      </button>
    </section>
  )
}
