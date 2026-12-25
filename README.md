# Rafashop: base funcional (sin identidad)

Demo de tienda de ropa con HTML, CSS y JavaScript nativo, sin dependencias ni compilación.
Todo es simulado y se guarda en el `localStorage` del navegador.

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

## Pendiente

- **Datos del negocio y reglas:** `js/data/data.js` (contacto, horario, pagos, delivery, tasa, puntos, promociones).
- **Catálogo:** `js/data/catalogo.js` y `js/data/outfits.js`. Los datos de ejemplo de `seedDemo` (`js/core/api.js`) usan los mismos productos.
- **Identidad:** tokens al inicio de `css/styles.css`, logo y favicon de `assets/img/` (aún sin usar) y textos de `index.html`.
