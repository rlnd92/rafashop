# Rafa Shop · Tu Moda

Demo de una tienda venezolana de ropa casual y deportiva, con HTML, CSS y JavaScript nativo, sin
dependencias ni compilación. Todo es simulado y se guarda en el `localStorage` del navegador.

```bash
python3 -m http.server 8001
```

| Página | Uso | Clave |
|---|---|---|
| `index.html` | Tienda para clientes | |
| `caja.html` | Punto de venta y pedidos | |
| `vendedor.html` | Vendedores | 1111 / 2222 |
| `inventario.html` | Stock y transferencias | 0000 |
| `admin.html` | Encargado | 0000 |

## Identidad

| Color | Hex | Uso |
|---|---|---|
| Azul marino | `#0A2E73` | Texto, subrayados y pie |
| Rojo | `#ED1C24` | Acción principal, ofertas, estado activo |
| Blanco | `#FFFFFF` | Logo y superficies que flotan: fotos, campos, diálogos |
| Blanco hueso | `#F5F5F7` | Fondo general y texto sobre azul |
| Verde | `#25D366` | WhatsApp y estado "Abierto" |

- Los tokens están al inicio de `css/styles.css`. Los demás tonos son mezclas de estos.
- Modo oscuro: fondo azul oscuro `#061A42` (token `--bg` de `[data-theme="dark"]`, repetido en `js/core/theme.js` para la barra del navegador) y superficies en azules un poco más claros.
- En modo claro va el logo original. En modo oscuro, `styles.css` lo cambia por `rafashop-*-oscuro.png`: es `logo-alt.png` con el azul en blanco, el rojo intacto y fondo transparente. El fondo de la portada es el token `--hero`.
- Ninguna esquina es recta: los controles son píldoras (`--pill`) y las superficies usan `--radius-sm/md/lg`.
- Las secciones y tarjetas cierran con un subrayado de puntas redondas con sombra (bloque "Subrayado con sombra" de `styles.css`).
- Los selectores (menú, pestañas y filtros por sección) usan un subrayado rojo con resplandor neón (bloque "Selectores" de `styles.css`, token `--neon`) e íconos de un solo color de `assets/img/icons.svg`.
- Logo en `assets/img/`: `rafashop-logo`, `rafashop-horizontal`, `rafashop-aguila` y `favicon`. Son SVG trazados desde `logo.png`; los PNG originales traen el damero de transparencia pintado y no se usan en las páginas.
- Tipografía (`assets/fonts/`, licencia OFL): Squada One en portada y títulos, por su parecido con el logo; Barlow Condensed en precios y cifras; Barlow en el resto.
- El horario y las promociones se calculan con la hora de Venezuela, aunque la página se abra desde otro país.

## Datos ficticios por reemplazar antes de publicar

- **`js/data/data.js`**: dirección, WhatsApp, redes, horario, datos de pago, vendedores, sedes, tasa y promociones.
- **`js/data/catalogo.js` y `js/data/outfits.js`**: productos, líneas, precios y stock. Sin foto (`image`) se dibuja la prenda con `js/core/prendas.js`.
- **`js/core/api.js`** (`seedDemo`): clientes, pedidos y reseñas. Al cambiar los datos de ejemplo, subir `DEMO_VERSION`: borra lo guardado en la demo y carga lo nuevo.
- **`index.html`**: historia de "Nosotros" y descripción para buscadores. Quitar también `noindex` al publicar.
