import { useSyncExternalStore } from "react"
import { Toaster } from "sileo"
import { useTheme } from "@/shared/components/theme-provider"

const consulta = "(prefers-color-scheme: dark)"

function suscribirSistema(cb: () => void) {
    const mq = window.matchMedia(consulta)
    mq.addEventListener("change", cb)
    return () => mq.removeEventListener("change", cb)
}

const sistemaOscuro = () => window.matchMedia(consulta).matches

/**
 * Theme-aware Sileo Toaster.
 * Detects light/dark mode and applies the correct fill + text styles
 * so toasts always have good contrast.
 */
export function ThemedToaster() {
    const { theme } = useTheme()
    const oscuroSistema = useSyncExternalStore(suscribirSistema, sistemaOscuro, () => false)
    const isDark = theme === "system" ? oscuroSistema : theme === "dark"

    return (
        <Toaster
            position="top-center"
            offset={{ top: "calc(0.75rem + var(--safe-area-inset-top))" }}
            options={
                isDark
                    ? {
                        fill: "#1c1c1e",
                        styles: {
                            title: "text-white!",
                            description: "text-white/70!",
                            badge: "bg-white/15!",
                            button: "bg-white/10! hover:bg-white/20!",
                        },
                    }
                    : {
                        fill: "#FFFFFF",
                        styles: {
                            title: "text-[#3E2723]!",
                            description: "text-[#5D4037]/70!",
                        },
                    }
            }
        />
    )
}
