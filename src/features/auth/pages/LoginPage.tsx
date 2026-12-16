import { useRef, useState, type FormEvent } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { Delete, Eye, EyeOff, Loader2 } from "lucide-react"
import { useSesionStore } from "../store/useSesionStore"
import { iniciarSesion } from "../services/auth.service"
import { esCorreo } from "../services/credenciales"
import { perfilVigente, rutaInicial } from "@/app/router/permisos"
import { InstalarApp } from "@/shared/components/pwa/InstalarApp"
import { APP_NOMBRE, EMPRESA } from "@/shared/constants/marca"
import { mensajeError } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"

const LARGO_PIN = 6
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"] as const

const campo =
  "h-14 w-full rounded-xl border border-input bg-card px-4 text-lg text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/25"

export default function LoginPage() {
  const navigate = useNavigate()
  const perfil = useSesionStore((s) => s.perfil)
  const mensajeLogin = useSesionStore((s) => s.mensajeLogin)
  const pinRef = useRef<HTMLInputElement>(null)

  const [usuario, setUsuario] = useState("")
  const [clave, setClave] = useState("")
  const [verClave, setVerClave] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState("")
  const [intento, setIntento] = useState(0)
  // Dueño (super admin): entra con correo y contraseña en vez de usuario y PIN
  const [modoDueno, setModoDueno] = useState(false)

  if (perfil && perfilVigente(perfil)) return <Navigate to={rutaInicial(perfil.rol)} replace />

  const modoCorreo = modoDueno || esCorreo(usuario)

  const cambiarModo = () => {
    setModoDueno((m) => !m)
    setUsuario("")
    setClave("")
    setError("")
  }

  const entrar = async (claveFinal = clave) => {
    if (!usuario.trim() || !claveFinal || cargando) return
    setError("")
    setCargando(true)
    try {
      const p = await iniciarSesion(usuario, claveFinal)
      navigate(rutaInicial(p.rol), { replace: true })
    } catch (e) {
      setError(mensajeError(e))
      setIntento((n) => n + 1)
      setClave("")
      setCargando(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void entrar()
  }

  const ponerPin = (v: string) => {
    const limpio = v.replace(/\D/g, "").slice(0, LARGO_PIN)
    setClave(limpio)
    if (error) setError("")
    // Al completar los 6 dígitos entra solo
    if (limpio.length === LARGO_PIN && usuario.trim()) void entrar(limpio)
  }

  const tecla = (t: (typeof TECLAS)[number]) => {
    if (cargando || !t) return
    if (t === "borrar") return setClave((c) => c.slice(0, -1))
    if (clave.length < LARGO_PIN) ponerPin(clave + t)
  }

  return (
    // El login siempre va en negro y oro, como el logo, sin importar el tema elegido
    <div className="dark min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-6 pb-[calc(1.25rem+var(--safe-area-inset-bottom))] pt-[calc(1rem+var(--safe-area-inset-top))]">
        <header className="flex flex-col items-center text-center">
          <img
            src="/marca/logo.webp"
            alt={`${EMPRESA} · Fotografía profesional`}
            width={1200}
            height={800}
            className="enfoque h-auto max-h-[24svh] mix-blend-lighten w-auto max-w-full select-none"
            draggable={false}
          />
          <div className="filete mt-3 w-full" />
          <h1 className="titular mt-4 text-[1.6rem] leading-tight">Caja de eventos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {modoDueno ? "Entrá con tu correo y contraseña." : "Entrá con el usuario y el PIN que te dieron."}
          </p>
        </header>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col">
          {mensajeLogin && !error && (
            <p role="status" className="mb-4 rounded-xl border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm font-medium text-aviso">
              {mensajeLogin}
            </p>
          )}

          <label htmlFor="usuario" className="mb-1.5 text-sm font-medium text-muted-foreground">
            {modoDueno ? "Correo" : "Usuario"}
          </label>
          <input
            id="usuario"
            type={modoDueno ? "email" : "text"}
            inputMode={modoDueno ? "email" : "text"}
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !modoCorreo) {
                e.preventDefault()
                pinRef.current?.focus()
              }
            }}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            placeholder={modoDueno ? "tu@correo.com" : "ej. maria123"}
            className={campo}
            required
          />

          {modoCorreo ? (
            <>
              <label htmlFor="clave" className="mb-1.5 mt-4 text-sm font-medium text-muted-foreground">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="clave"
                  type={verClave ? "text" : "password"}
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  autoComplete="current-password"
                  className={cn(campo, "pr-12")}
                  required
                />
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground hover:text-foreground"
                  aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {verClave ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </>
          ) : (
            <>
              <label htmlFor="clave" className="mb-1.5 mt-4 text-sm font-medium text-muted-foreground">
                PIN
              </label>
              {/* Casillas del PIN; encima va el input real (teclado del sistema y lectores de pantalla) */}
              <div key={intento} className={cn("relative", intento > 0 && "sacudir")}>
                <div aria-hidden className="grid grid-cols-6 gap-2">
                  {Array.from({ length: LARGO_PIN }, (_, i) => {
                    const lleno = i < clave.length
                    const actual = i === clave.length && !cargando
                    return (
                      <span
                        key={i}
                        className={cn(
                          "flex h-14 items-center justify-center rounded-xl border bg-card transition-colors duration-150",
                          error ? "border-destructive/70" : actual ? "border-primary" : lleno ? "border-primary/50" : "border-input",
                        )}
                      >
                        {lleno && <span className="size-3 rounded-full bg-acento" />}
                      </span>
                    )
                  })}
                </div>
                <input
                  id="clave"
                  ref={pinRef}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={LARGO_PIN}
                  autoComplete="one-time-code"
                  enterKeyHint="go"
                  value={clave}
                  onChange={(e) => ponerPin(e.target.value)}
                  disabled={cargando}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              <div className="mt-5 grid grid-cols-3 justify-items-center gap-x-6 gap-y-3" aria-label="Teclado numérico">
                {TECLAS.map((t, i) =>
                  t === "" ? (
                    <span key={i} />
                  ) : (
                    <button
                      key={i}
                      type="button"
                      onClick={() => tecla(t)}
                      disabled={cargando}
                      aria-label={t === "borrar" ? "Borrar" : t}
                      className={cn(
                        "flex size-[4.25rem] items-center justify-center rounded-full text-[1.65rem] font-medium transition duration-100 active:scale-95 disabled:opacity-50",
                        t === "borrar"
                          ? "text-muted-foreground active:text-foreground"
                          : "cifra border border-primary/30 bg-card text-foreground active:border-primary active:bg-primary active:text-primary-foreground",
                      )}
                    >
                      {t === "borrar" ? <Delete className="size-6" /> : t}
                    </button>
                  ),
                )}
              </div>
            </>
          )}

          <p role="alert" aria-live="assertive" className="mt-3 min-h-5 text-center text-sm font-medium text-destructive">
            {error}
          </p>

          <button
            type="submit"
            disabled={cargando || !usuario.trim() || !clave}
            className="btn-primario mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold"
          >
            {cargando && <Loader2 className="size-5 animate-spin" />}
            {cargando ? "Entrando…" : "Entrar"}
          </button>
        </form>

        <button
          type="button"
          onClick={cambiarModo}
          className="mx-auto mt-4 rounded-lg px-3 py-2 text-sm font-medium text-acento underline-offset-4 hover:underline"
        >
          {modoDueno ? "Entrar con usuario y PIN" : "Soy el dueño · entrar con correo"}
        </button>

        <div className="mt-4">
          <InstalarApp variante="login" />
        </div>

        <footer className="mt-auto pt-6 text-center text-xs text-muted-foreground">
          {APP_NOMBRE} · ¿Sin acceso? Pedíselo al encargado.
        </footer>
      </div>
    </div>
  )
}
