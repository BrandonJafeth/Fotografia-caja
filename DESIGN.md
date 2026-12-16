# Design — Fotografía Caja

Mundo visual tomado del logo de Photographic Chaguí (negro + oro metálico) y de su sitio (Playfair Display + Work Sans). Superficie de tipo **Operate**: la marca vive en detalles precisos, no en decoración.

## Escena

Cajeros de pie en salones y colegios, de noche o con luz de salón, mirando el teléfono de reojo con fila esperando. Por eso el tema **oscuro es el predeterminado**; el claro existe para sol directo.

## Color (tokens en `src/App.css`)

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `background` | `#0b0a08` | `#f5f3ee` | Fondo (negro cálido del logo) |
| `card` | `#15130f` | `#fffefb` | Paneles |
| `foreground` | `#f2ecdf` | `#1a160f` | Texto (marfil) |
| `muted-foreground` | `#a69d8b` | `#645b4b` | Texto secundario |
| `primary` | `#d8ad52` | `#8c6719` | Oro: selección, foco, acción |
| `oro` / `oro-claro` | `#e2b95e` / `#f4d995` | `#8c6719` / `#6f5114` | Texto dorado, cifras clave |
| `exito` | `#93c98a` | `#2f7a3a` | Ganancia, cuadra, turno abierto |
| `aviso` | `#f0a94a` | `#a85a0c` | Pendiente de subir, para revisar |
| `destructive` | `#ec6f57` | `#b8321f` | Anular, desactivar, error |
| `border` / `input` | `#2b261e` / `#383126` | `#ddd5c6` / `#d3cab9` | Filetes y campos |

Estrategia: **restringida**. Neutros cálidos + un acento (oro). Verde/naranja/rojo solo para estados.

## Tipografía

- **Playfair Display** (`.titular`, `font-display`): títulos de página, nombres de lugar/turno, números de paquete, total del día. Itálica solo en "Caja de eventos" del login.
- **Work Sans** (`font-sans`): todo lo demás.
- Montos y conteos llevan `.cifra` (cifras tabulares).
- Fuentes autoalojadas con `@fontsource-variable` para que funcionen sin señal.

## Componentes y materiales

- **`.btn-oro`**: el metal del logo (degradado claro→oro→bronce con brillo interno). Solo la acción principal de cada pantalla (Registrar venta, Entrar, Crear, Ver como).
- **Selección** (paquete, método de pago, rol): borde y aro interno dorado + fondo `primary/12`. Sin bordes laterales gruesos.
- **`.filete`**: línea dorada que se desvanece en los extremos, como el aro del logo. Separador de marca, con moderación.
- Paneles: `rounded-2xl border bg-card`, sin vidrio ni desenfoque.
- PIN: 6 casillas + teclado de teclas redondas con aro dorado (se llenan de oro al tocar).
- Helpers: `shared/components/app/estilos.ts` (`panelClass`, `botonPrimario`, `botonSecundario`, `campoClass`, `pildora`) y `Panel.tsx` (`Pagina`, `PageHeader`, `Vacio`, `Etiqueta`, `Dato`).

## Movimiento

- Login: el logo entra "enfocando" (desenfoque → nítido, 900 ms, ease-out exponencial). PIN equivocado: sacudida corta.
- Páginas: aparición suave 300 ms. Todo se desactiva con `prefers-reduced-motion`.

## Marca e íconos

- Fuente: `branding/logo-photographicchagui.png`. `npm run iconos` (ffmpeg) genera:
  - `public/marca/logo.webp` (login, con `mix-blend-lighten` para fundirse con el fondo),
  - `public/marca/obturador.png` (la "O" del nombre; menú y favicon),
  - íconos PWA desde el emblema (fotógrafo dentro del aro).
