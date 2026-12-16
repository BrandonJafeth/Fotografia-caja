import { useState, type FormEvent } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { Delete, Eye, EyeOff, Loader2 } from "lucide-react"
import { useSesionStore } from "../store/useSesionStore"
import { iniciarSesion } from "../services/auth.service"
import { esCorreo } from "../services/credenciales"
import { perfilVigente, rutaInicial } from "@/app/router/permisos"
import { InstalarIphone } from "@/shared/components/pwa/InstalarIphone"
import { APP_NOMBRE, EMPRESA } from "@/shared/constants/marca"
import { mensajeError } from "@/shared/lib/formato"

const LARGO_PIN = 6
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"] as const

export default function LoginPage() {
  const navigate = useNavigate()
  const perfil = useSesionStore((s) => s.perfil)
  const mensajeLogin = useSesionStore((s) => s.mensajeLogin)

  const [usuario, setUsuario] = useState("")
  const [clave, setClave] = useState("")
  const [verClave, setVerClave] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState("")

  if (perfil && perfilVigente(perfil)) return <Navigate to={rutaInicial(perfil.rol)} replace />

  const modoCorreo = esCorreo(usuario)

  const entrar = async (claveFinal = clave) => {
    if (!usuario.trim() || !claveFinal) return
    setError("")
    setCargando(true)
    try {
      const p = await iniciarSesion(usuario, claveFinal)
      navigate(rutaInicial(p.rol), { replace: true })
    } catch (e) {
      setError(mensajeError(e))
      setClave("")
      setCargando(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void entrar()
  }

  const tecla = (t: (typeof TECLAS)[number]) => {
    if (cargando || !t) return
    if (t === "borrar") {
      setClave((c) => c.slice(0, -1))
      return
    }
    if (clave.length >= LARGO_PIN) return
    const nueva = clave + t
    setClave(nueva)
    // Al completar los 6 dígitos entra solo
    if (nueva.length === LARGO_PIN && usuario.trim()) void entrar(nueva)
  }

  return (
    <div className="min-h-dvh bg-gradient-to-br from-[#1f2a14] via-[#2d3a1c] to-[#4a3418] px-5 pb-[calc(1.5rem+var(--safe-area-inset-bottom))] pt-[calc(1.5rem+var(--safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-5">
        <div className="mt-2 flex flex-col items-center text-center text-white">
          <img src="/logo.svg" alt="" className="size-16 rounded-2xl shadow-xl" />
          <h1 className="mt-3 text-2xl font-bold">{APP_NOMBRE}</h1>
          <p className="text-sm text-white/60">{EMPRESA}</p>
        </div>

        <InstalarIphone variante="login" />

        <form
          onSubmit={onSubmit}
          className="rounded-3xl border border-white/15 bg-white/90 p-5 shadow-2xl dark:bg-zinc-900/90 animate-in fade-in slide-in-from-bottom-4 duration-500"
        >
          {mensajeLogin && !error && (
            <div className="mb-4 rounded-2xl border border-[#E9A03B]/40 bg-[#E9A03B]/10 px-4 py-3 text-sm font-medium text-[#8a5a12] dark:text-[#F0A94A]">
              {mensajeLogin}
            </div>
          )}

          <label htmlFor="usuario" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-white/70">
            Usuario
          </label>
          <input
            id="usuario"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            spellCheck={false}
            placeholder="ej. maria123"
            className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-3.5 text-lg text-gray-900 outline-none focus:border-[#708C3E] focus:ring-2 focus:ring-[#708C3E]/25 dark:border-white/15 dark:bg-white/5 dark:text-white"
            required
          />

          <label htmlFor="clave" className="mb-1.5 mt-4 block text-sm font-medium text-gray-700 dark:text-white/70">
            {modoCorreo ? "Contraseña" : "PIN"}
          </label>

          {modoCorreo ? (
            <div className="relative">
              <input
                id="clave"
                type={verClave ? "text" : "password"}
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                autoComplete="current-password"
                className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-3.5 pr-12 text-lg text-gray-900 outline-none focus:border-[#708C3E] focus:ring-2 focus:ring-[#708C3E]/25 dark:border-white/15 dark:bg-white/5 dark:text-white"
                required
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-500"
                aria-label={verClave ? "Ocultar" : "Mostrar"}
              >
                {verClave ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          ) : (
            <>
              <input
                id="clave"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={LARGO_PIN}
                autoComplete="one-time-code"
                value={clave}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, LARGO_PIN)
                  setClave(v)
                  if (v.length === LARGO_PIN && usuario.trim()) void entrar(v)
                }}
                placeholder="••••••"
                className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-3 text-center text-3xl tracking-[0.6em] text-gray-900 outline-none focus:border-[#708C3E] focus:ring-2 focus:ring-[#708C3E]/25 dark:border-white/15 dark:bg-white/5 dark:text-white"
              />
              <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Teclado numérico">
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
                      className="flex h-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl font-semibold text-gray-900 transition active:scale-95 active:bg-gray-200 dark:bg-white/10 dark:text-white dark:active:bg-white/20"
                    >
                      {t === "borrar" ? <Delete className="size-6" /> : t}
                    </button>
                  ),
                )}
              </div>
            </>
          )}

          {error && (
            <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando || !usuario.trim() || !clave}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#5B732E] px-4 py-4 text-base font-semibold text-white transition hover:bg-[#4D6228] disabled:opacity-60"
          >
            {cargando && <Loader2 className="size-5 animate-spin" />}
            {cargando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  )
}
