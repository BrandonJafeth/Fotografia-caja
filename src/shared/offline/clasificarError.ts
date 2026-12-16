import type { ResultadoEnvio } from "./outbox"

interface ErrorServidor {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
}

const RED = /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted|offline/i
const JWT_VENCIDO = new Set(["PGRST301", "PGRST302", "PGRST303"])

/**
 * Decide si un error de Supabase/PostgREST se puede reintentar.
 * Reintentable: sin señal, timeouts, 5xx, 408, 429, token vencido.
 * No reintentable: el servidor la rechazó (RLS, trigger, check, datos inválidos).
 */
export function clasificarError(error: ErrorServidor | null | undefined, status?: number): ResultadoEnvio {
  if (!error) return { ok: true }
  const mensaje = [error.message, error.details].filter(Boolean).join(" — ") || "Error desconocido"

  if (!status || status === 0) return { ok: false, reintentable: true, mensaje }
  if (RED.test(mensaje)) return { ok: false, reintentable: true, mensaje }
  if (status >= 500 || status === 408 || status === 429) return { ok: false, reintentable: true, mensaje }
  if (status === 401 || (error.code && JWT_VENCIDO.has(error.code))) {
    return { ok: false, reintentable: true, mensaje }
  }
  return { ok: false, reintentable: false, mensaje }
}
