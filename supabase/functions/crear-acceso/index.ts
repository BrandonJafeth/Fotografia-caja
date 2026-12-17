// Edge Function: crear-acceso
// Crea un usuario con usuario + PIN de 6 dígitos para cajero/impresor (temporal)
// o encargado (solo super admin). Lo llama la app con la sesión del que crea el acceso.
// Con { accion: "nuevo_pin", perfil_id } genera otro PIN para un acceso que ya existe
// (el PIN no se guarda legible en ningún lado, así que "volver a verlo" = darle uno nuevo).
//
// Secrets necesarios (supabase secrets set ...):
//   ACCESO_DOMINIO   dominio para los correos internos, ej. acceso.fotos.tudominio.com
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya vienen en el entorno de Supabase.

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Rol = "super_admin" | "encargado" | "cajero" | "impresor";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function slug(texto: string): string {
  return texto
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) || "usuario";
}

function digitos(n: number): string {
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  return Array.from(buf, (x) => String(x % 10)).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const dominio = Deno.env.get("ACCESO_DOMINIO");
  if (!dominio) return json({ error: "Falta configurar ACCESO_DOMINIO" }, 500);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // 1) Quién llama
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quien, error: errQuien } = await admin.auth.getUser(token);
  if (errQuien || !quien?.user) return json({ error: "Sesión inválida" }, 401);

  const { data: creador, error: errCreador } = await admin
    .from("perfiles").select("id, rol, lugar_id, activo, expira_en")
    .eq("id", quien.user.id).maybeSingle();
  if (errCreador) {
    console.error("crear-acceso: no se pudo leer el perfil", errCreador);
    return json({ error: `No se pudo leer tu perfil: ${errCreador.message}` }, 500);
  }
  if (!creador) {
    console.error("crear-acceso: sin perfil para", quien.user.id, quien.user.email);
    return json({ error: "Tu usuario no tiene perfil en la tabla perfiles" }, 403);
  }
  const vigente = creador.activo && (!creador.expira_en || new Date(creador.expira_en) > new Date());
  if (!vigente) return json({ error: "Tu acceso está desactivado o vencido" }, 403);
  if (creador.rol !== "super_admin" && creador.rol !== "encargado") {
    return json({ error: "Solo el super admin y los encargados crean accesos" }, 403);
  }

  // 2) Datos del acceso
  let body: { accion?: "crear" | "nuevo_pin"; perfil_id?: string; nombre?: string; rol?: Rol; lugar_id?: string; horas?: number };
  try { body = await req.json(); } catch { return json({ error: "Datos inválidos" }, 400); }

  // 2b) Nuevo PIN para un acceso existente (mismo usuario, el PIN anterior deja de servir)
  if (body.accion === "nuevo_pin") {
    if (!body.perfil_id) return json({ error: "Falta el acceso" }, 400);
    const { data: destino } = await admin
      .from("perfiles").select("id, usuario, rol, lugar_id, expira_en")
      .eq("id", body.perfil_id).maybeSingle();
    if (!destino || destino.rol === "super_admin") return json({ error: "Acceso no encontrado" }, 404);
    if (creador.rol === "encargado" && (destino.lugar_id !== creador.lugar_id || !["cajero", "impresor"].includes(destino.rol))) {
      return json({ error: "Solo podés cambiar el PIN de cajeros e impresores de tu lugar" }, 403);
    }
    const pinNuevo = digitos(6);
    const { error: errPin } = await admin.auth.admin.updateUserById(destino.id, { password: pinNuevo });
    if (errPin) return json({ error: `No se pudo cambiar el PIN: ${errPin.message}` }, 500);
    return json({ usuario: destino.usuario, pin: pinNuevo, rol: destino.rol, lugar_id: destino.lugar_id, expira_en: destino.expira_en, nuevo_pin: true });
  }

  const nombre = (body.nombre ?? "").trim();
  const rol = body.rol;
  if (!nombre || nombre.length > 60) return json({ error: "Nombre requerido (máx. 60)" }, 400);
  if (!rol || !["encargado", "cajero", "impresor"].includes(rol)) return json({ error: "Rol inválido" }, 400);

  let lugarId = body.lugar_id ?? null;
  if (creador.rol === "encargado") {
    if (rol === "encargado") return json({ error: "Un encargado solo crea cajeros e impresores" }, 403);
    lugarId = creador.lugar_id; // siempre su propio lugar
  }
  if (!lugarId) return json({ error: "Falta el lugar" }, 400);

  const { data: lugar } = await admin.from("lugares").select("id, activo").eq("id", lugarId).maybeSingle();
  if (!lugar?.activo) return json({ error: "Lugar no existe o está inactivo" }, 400);

  // Cajero/impresor vencen (por defecto 16 h, máx. 7 días). Encargado no vence.
  let expiraEn: string | null = null;
  if (rol !== "encargado") {
    const horas = Math.min(Math.max(Number(body.horas) || 16, 1), 24 * 7);
    expiraEn = new Date(Date.now() + horas * 3600_000).toISOString();
  }

  // 3) Crear usuario (reintenta si el usuario ya existe)
  const pin = digitos(6);
  for (let intento = 0; intento < 5; intento++) {
    const usuario = `${slug(nombre)}${digitos(3)}`;
    const { data: creado, error: errCrear } = await admin.auth.admin.createUser({
      email: `${usuario}@${dominio}`,
      password: pin,
      email_confirm: true,
      user_metadata: { nombre },
    });
    if (errCrear) {
      if (/already|registered|exists/i.test(errCrear.message)) continue;
      return json({ error: `No se pudo crear: ${errCrear.message}` }, 500);
    }

    const { error: errPerfil } = await admin.from("perfiles").insert({
      id: creado.user.id, nombre, usuario, rol, lugar_id: lugarId,
      expira_en: expiraEn, creado_por: creador.id,
    });
    if (errPerfil) {
      await admin.auth.admin.deleteUser(creado.user.id);
      if (errPerfil.code === "23505") continue; // usuario repetido
      return json({ error: `No se pudo guardar el perfil: ${errPerfil.message}` }, 500);
    }

    return json({ usuario, pin, rol, lugar_id: lugarId, expira_en: expiraEn });
  }
  return json({ error: "No se pudo generar un usuario único, intente de nuevo" }, 500);
});
