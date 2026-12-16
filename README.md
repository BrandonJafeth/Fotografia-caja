# Fotografía Caja — Photographic Chaguí

App para vender fotos impresas en eventos (graduaciones, bautizos, etc.).
Funciona en el navegador y como app instalada (PWA) en Android (Chrome → Instalar app) y en iPhone (Safari → Agregar a pantalla de inicio), **también sin señal**:
las ventas se guardan en el teléfono y se suben solas cuando vuelve la conexión.

## Roles

| Rol | Puede |
|---|---|
| Cajero | Vender y ver su historial del día. Abre en **Vender**. |
| Impresor | Corte de papel de los turnos de su lugar. Abre en **Corte**. |
| Encargado | Todo lo de su lugar: inicio, eventos y turnos, ventas (anular), gastos, corte, reportes, accesos de cajero e impresor. No cambia precios. |
| Super admin | Todo en todos los lugares (selector "Todos" / un lugar): lugares, paquetes, precios, encargados, reportes. |

Cajeros e impresores entran con **usuario + PIN de 6 dígitos** (los crea el encargado en *Accesos*, vencen a las 16 h por defecto).
El super admin entra con su correo y contraseña.

## Correr en local

```bash
npm install
cp .env.example .env   # y completar
npm run dev
```

Variables (también en Vercel):

| Variable | Ejemplo |
|---|---|
| `VITE_SUPABASE_URL` | `https://ngncfoxovnqmltktfpgd.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | clave publicable (`sb_publishable_...`) |
| `VITE_ACCESO_DOMINIO` | `acceso.photographicchagui.com` (igual al secret `ACCESO_DOMINIO` de la función) |

## Comandos

```bash
npm run dev        # servidor de desarrollo
npm run lint       # ESLint
npm run test       # Vitest (precios, cola sin señal, permisos por rol, reporte)
npm run build      # build de producción + service worker (PWA)
npm run preview    # servir el build (para probar PWA / modo avión)
sh scripts/generar-iconos.sh   # regenerar íconos y logo desde branding/logo-photographicchagui.png (ffmpeg)
```

## Supabase

- Esquema: `supabase/migrations/001_esquema_fotografia.sql` (ya aplicado en el proyecto).
- Tipos: `npx supabase gen types typescript --project-id ngncfoxovnqmltktfpgd > src/shared/types/database.types.ts`
- Función para crear accesos:
  ```bash
  npx supabase login
  npx supabase link --project-ref ngncfoxovnqmltktfpgd
  npx supabase secrets set ACCESO_DOMINIO=acceso.photographicchagui.com
  npx supabase functions deploy crear-acceso
  ```

## Sin señal (cómo funciona)

1. Cada venta se guarda primero en una cola en IndexedDB con un `id` generado en el teléfono.
2. La cola se sube en orden con `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`: reintentar nunca duplica.
3. Se sincroniza al volver la señal, al abrir la app, al volver a primer plano, cada 30 s si hay pendientes y con el botón *Sincronizar*.
4. Si el servidor rechaza una operación (ej. turno cerrado, acceso desactivado) pasa a "con error" y el encargado la ve en *Ventas* / *Inicio* para reintentar o descartar. Nunca se borra sola.
5. No se puede cerrar sesión con ventas sin subir.

## Desplegar

Vercel: importar el repo, poner las 3 variables y desplegar. `vercel.json` ya hace el rewrite a `index.html` y manda `sw.js` / `index.html` sin caché.
