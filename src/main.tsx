import "./index.css"

// Sin estas variables supabase.ts falla al cargar y queda la pantalla en blanco.
// Pasa si en el hosting (Cloudflare Pages) no se configuraron antes del build.
const FALTAN = (["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_ACCESO_DOMINIO"] as const).filter((k) => !import.meta.env[k])

if (FALTAN.length > 0) {
  const root = document.getElementById("root")!
  root.innerHTML = `
    <main style="min-height:100dvh;display:grid;place-items:center;padding:24px;font-family:Poppins,system-ui,sans-serif">
      <div style="max-width:28rem">
        <h1 style="font-size:1.5rem;font-weight:700;margin:0 0 8px">Falta configurar la app</h1>
        <p style="margin:0 0 8px">Faltan estas variables en el hosting: <b>${FALTAN.join(", ")}</b>.</p>
        <p style="margin:0">Agregalas en Cloudflare Pages (Settings → Variables) y volvé a publicar.</p>
      </div>
    </main>`
} else {
  void import("./arranque.tsx")
}
