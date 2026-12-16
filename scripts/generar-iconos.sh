#!/usr/bin/env sh
# Genera los íconos de la PWA y las imágenes de marca desde el logo original.
# Requiere ffmpeg. Uso: sh scripts/generar-iconos.sh
set -e
cd "$(dirname "$0")/.."

SRC=branding/logo-photographicchagui.png   # 1536x1024, fondo negro
OUT=public
mkdir -p "$OUT/marca"

# Emblema: fotógrafo dentro del aro dorado (sin el nombre), cuadrado sobre negro
EMBLEMA="crop=880:712:328:0,pad=880:880:0:84:black"
# Obturador: la "O" del nombre, recortada en círculo con fondo transparente
OBTURADOR="crop=126:126:272:720,scale=512:512:flags=lanczos,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-256,Y-256),252),255,0)'"

ff() { ffmpeg -v error -y -i "$SRC" "$@"; }

# Logo completo para el login
ff -vf "scale=1200:-1:flags=lanczos" -c:v libwebp -quality 82 "$OUT/marca/logo.webp"

# Íconos de la app (Android / Chrome / iPhone)
ff -vf "$EMBLEMA,scale=192:192:flags=lanczos" "$OUT/pwa-192x192.png"
ff -vf "$EMBLEMA,scale=512:512:flags=lanczos" "$OUT/pwa-512x512.png"
ff -vf "$EMBLEMA,scale=410:410:flags=lanczos,pad=512:512:51:51:black" "$OUT/maskable-icon-512x512.png"
ff -vf "$EMBLEMA,scale=180:180:flags=lanczos" "$OUT/apple-touch-icon-180x180.png"

# Obturador: marca chica (menú, favicon)
ff -vf "$OBTURADOR,scale=128:128:flags=lanczos" "$OUT/marca/obturador.png"
ff -vf "$OBTURADOR,scale=64:64:flags=lanczos" "$OUT/pwa-64x64.png"
ff -vf "$OBTURADOR,scale=48:48:flags=lanczos" "$OUT/favicon.ico"

echo "Listo: íconos en $OUT/"
