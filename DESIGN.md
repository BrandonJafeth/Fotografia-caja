# Design — Fotografía Caja

Neutro (grises y blanco) con tipografía Poppins, por pedido del dueño. El oro queda solo en el logo. Todo cumple WCAG 2.1 AA. Superficie de tipo **Operate**: la marca vive en detalles precisos, no en decoración.

## Escena

Cajeros de pie en salones y colegios, de noche o con luz de salón, mirando el teléfono de reojo con fila esperando. Por eso el tema **oscuro es el predeterminado**; el claro existe para sol directo.

## Color (tokens en `src/App.css`)

| Token | Oscuro | Claro | Contraste |
|---|---|---|---|
| `background` | `#111111` | `#f4f4f5` | |
| `card` | `#1b1b1b` | `#ffffff` | |
| `foreground` | `#ededed` | `#18181b` | 16:1 |
| `muted-foreground` | `#a8a8a8` | `#52525b` | ≥ 7:1 |
| `primary` (botón principal) | `#f5f5f5` / texto `#111` | `#18181b` / texto `#fafafa` | 17:1 |
| `acento` (selección, íconos activos) | `#ffffff` | `#09090b` | |
| `exito` | `#6fcf86` | `#166534` | ≥ 5:1 (también sobre su tinte y sobre `primary/12`) |
| `aviso` | `#f5b454` | `#92400e` | ≥ 5.5:1 (también sobre su tinte) |
| `destructive` | `#f87171` | `#b91c1c` | ≥ 6:1 |
| `input` (borde de campos) | `#707070` | `#82828b` | ≥ 3.4:1 (controles) |

Color solo para estados y para la plata: verde = ganancia, naranja = lo que se gastó, rojo = pérdida. Lo vendido va en el color del texto. Selección = borde y aro del color de texto.

## Tipografía

- **Poppins** 400/500/600/700, autoalojada (`@fontsource/poppins`, solo latín) para que funcione sin señal.
- `.titular`: Poppins 700, tracking -0.02em. Montos y conteos: `.cifra` (cifras tabulares).

- **Letra grande** (112,5 % en `html`, `shared/hooks/useLetra.ts`): por defecto para el super admin; se cambia en el menú. Medir siempre en rem.
- Cuentas de plata como en libreta: renglones con `Linea` y el total abajo.

## Componentes y materiales

- **`.btn-primario`**: sólido, color `primary`. Solo la acción principal de cada pantalla (Registrar venta, Entrar, Crear, Ver como).
- **Selección** (paquete, método de pago, rol): borde y aro interno `primary` + fondo `primary/12`. Sin bordes laterales gruesos.
- **Barra de lugares**: una sola fila siempre. Hasta 1280 px, un botón con el lugar elegido que abre la hoja; desde ahí, además 3 lugares con evento abierto. Hoja: abiertos a la vista, los demás con buscador.
- **`CuentaCorta`**: Vendido, Se gastó y Ganancia (o Pérdida), con las mismas palabras y orden en toda la app. Angosto, en renglones; ancho, en columnas.
- **`BarraInferior`**: teléfono, encargado y super admin. 4 pantallas que no cambian de lugar + Más (`MenuMas`: hoja que sube desde abajo, solo con lo que no está en la barra). Todo lo que se abre sale del lado del botón que lo abre.
- **`Buscador`**: en toda lista de más de 8 opciones. Nombres de lugar largos bajan de renglón, no se cortan.
- **`.filete`**: línea que se desvanece en los extremos (separador del login).
- Paneles: `rounded-2xl border bg-card`, sin vidrio ni desenfoque.
- PIN: 6 casillas + teclado de teclas redondas (se rellenan al tocar).
- Helpers: `shared/components/app/estilos.ts` (`panelClass`, `botonPrimario`, `botonSecundario`, `campoClass`, `pildora`) y `Panel.tsx` (`Pagina`, `PageHeader`, `Vacio`, `Etiqueta`, `Dato`).

## Movimiento

- Login: el logo entra "enfocando" (desenfoque → nítido, 900 ms, ease-out exponencial). PIN equivocado: sacudida corta.
- Páginas: aparición suave 300 ms. Todo se desactiva con `prefers-reduced-motion`.

## Marca e íconos

- Fuente: `branding/logo-photographicchagui.png`. `npm run iconos` (ffmpeg) genera:
  - `public/marca/logo.webp` (login, con `mix-blend-lighten` para fundirse con el fondo),
  - `public/marca/obturador.png` (la "O" del nombre; menú y favicon),
  - íconos PWA desde el emblema (fotógrafo dentro del aro).
