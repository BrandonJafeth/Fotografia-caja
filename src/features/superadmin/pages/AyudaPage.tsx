import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { Compass, Copy, Eye } from "lucide-react"
import { sileo } from "sileo"
import { iniciarRecorrido } from "@/shared/components/recorrido/recorrido"
import { Pagina, PageHeader } from "@/shared/components/app/Panel"
import { panelClass } from "@/shared/components/app/estilos"
import { cn } from "@/shared/utils"

const SQL_SUPER_ADMIN = `insert into public.perfiles (id, nombre, usuario, rol)
select id, 'Tu nombre', 'tuusuario', 'super_admin'
from auth.users where email = 'TU_CORREO';`

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} data-tour="bloque-ayuda" className={cn(panelClass, "px-5 py-5")}>
      <h2 className="titular text-xl text-foreground">{titulo}</h2>
      <div className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-foreground/85">{children}</div>
    </section>
  )
}

function Pasos({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-acento">{children}</ol>
}

export default function AyudaPage() {
  const copiarSQL = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SUPER_ADMIN)
      sileo.success({ title: "SQL copiado", duration: 1200 })
    } catch {
      sileo.error({ title: "No se pudo copiar" })
    }
  }

  return (
    <Pagina className="max-w-2xl">
      <PageHeader titulo="Ayuda" subtitulo="Cómo se usa en un evento, cómo entra cada quien y cómo instalar la app." />

      <Bloque titulo="Un evento, de principio a fin">
        <Pasos>
          <li>
            <Link to="/app/lugares" className="font-semibold text-acento underline underline-offset-2">Lugares y precios</Link>: fijate que el lugar
            exista y tenga su lista de precios. Si no está, agregalo.
          </li>
          <li>
            <Link to="/app/eventos" className="font-semibold text-acento underline underline-offset-2">Eventos y turnos</Link>: creá el evento en
            ese lugar y abrí un turno. Sin turno abierto no se puede vender.
          </li>
          <li>
            <Link to="/app/accesos" className="font-semibold text-acento underline underline-offset-2">Accesos</Link>: dale usuario y PIN al cajero
            y al impresor. El acceso vence solo cuando termina el evento.
          </li>
          <li>Durante el evento el cajero registra cada venta (funciona sin señal) y el impresor anota el papel.</li>
          <li>
            Al terminar, el corte de papel cierra el turno. En{" "}
            <Link to="/app/reportes" className="font-semibold text-acento underline underline-offset-2">Reportes</Link> ves lo vendido, el papel, los
            gastos y la ganancia.
          </li>
        </Pasos>
        <p>
          <b className="font-semibold text-foreground">¿Lo creaste en el lugar equivocado?</b> No hay que hacerlo otra vez: en Eventos tocá <i>Editar</i> y{" "}
          <i>Pasarlo a otro</i>.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0 })
              void iniciarRecorrido("/app/ayuda", true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent"
          >
            <Compass className="size-4 text-acento" /> Recorrido del menú
          </button>
          <Link
            to="/app/vista-roles"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent"
          >
            <Eye className="size-4 text-acento" /> Ver la app como cajero o impresor
          </Link>
        </div>
      </Bloque>

      <Bloque titulo="Vos, como super admin">
        <p>
          Entrás con tu <b className="font-semibold text-foreground">correo y contraseña</b>, no con PIN. En la pantalla de entrada tocá{" "}
          <i>Soy el dueño · entrar con correo</i> (o escribí el correo completo en <i>Usuario</i>).
        </p>
        <p>Si todavía no existe la cuenta, se crea una sola vez en Supabase:</p>
        <Pasos>
          <li>
            En Supabase, abrí <b className="font-semibold text-foreground">Authentication → Users → Add user</b>. Poné tu correo y una contraseña, y
            marcá <i>Auto Confirm User</i>.
          </li>
          <li>
            Abrí <b className="font-semibold text-foreground">SQL Editor</b>, pegá esto cambiando nombre, usuario y correo, y corrélo:
            <div className="relative mt-2">
              <pre className="cifra whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-3 pr-12 text-[0.8rem] leading-relaxed text-foreground">
                {SQL_SUPER_ADMIN}
              </pre>
              <button
                type="button"
                onClick={copiarSQL}
                aria-label="Copiar SQL"
                className="absolute right-2 top-2 rounded-lg p-2 text-muted-foreground transition hover:bg-accent hover:text-acento"
              >
                <Copy className="size-4" />
              </button>
            </div>
          </li>
          <li>Volvé a la app y entrá con ese correo y contraseña. Abrís en el Resumen.</li>
        </Pasos>
      </Bloque>

      <Bloque titulo="El personal: usuario y PIN">
        <p>
          Encargados, cajeros e impresores entran con un <b className="font-semibold text-foreground">usuario y un PIN de 6 dígitos</b>. El PIN se
          muestra una sola vez al crearlo: copialo o mandalo por WhatsApp desde ahí mismo.
        </p>
        <Pasos>
          <li>
            <b className="font-semibold text-foreground">Encargados</b>: los creás vos en <i>Encargados</i>. No vencen. Si te toca a vos, ahí mismo tocá “Lo atiendo yo”.
          </li>
          <li>
            <b className="font-semibold text-foreground">Cajeros e impresores</b>: los crea el encargado (o vos) en <i>Accesos</i>. Vencen solos, 16 horas
            por defecto.
          </li>
          <li>Si alguien olvida el PIN, en <i>Accesos</i> tocá su nombre y <i>Darle un PIN nuevo</i>. El usuario sigue siendo el mismo.</li>
        </Pasos>
      </Bloque>

      <Bloque titulo="Instalar en el teléfono">
        <p>Instalada funciona sin señal y abre como una app normal. Hay que abrirla con señal al menos una vez.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="font-semibold text-foreground">Android (Chrome)</h3>
            <Pasos>
              <li>Abrí el enlace de la app en Chrome.</li>
              <li>
                Tocá <b className="font-semibold text-foreground">Instalar app</b> en el aviso, o el menú <b className="font-semibold text-foreground">⋮</b> →{" "}
                <i>Instalar app</i> / <i>Agregar a la pantalla principal</i>.
              </li>
            </Pasos>
          </div>
          <div>
            <h3 className="font-semibold text-foreground">iPhone (Safari)</h3>
            <Pasos>
              <li>Abrí el enlace en Safari (no en Chrome ni dentro de WhatsApp).</li>
              <li>
                Tocá <b className="font-semibold text-foreground">Compartir</b> → <i>Agregar a pantalla de inicio</i>.
              </li>
            </Pasos>
          </div>
        </div>
      </Bloque>

      <Bloque titulo="Sin señal">
        <p>
          Las ventas, gastos y cortes se guardan en el teléfono y se suben solos cuando vuelve la señal. El aviso de arriba a la derecha dice cuántas
          faltan por subir.
        </p>
        <p>Nadie puede cerrar sesión con ventas sin subir: primero hay que conectarse y sincronizar.</p>
      </Bloque>
    </Pagina>
  )
}
