// catalogo.js
// Catálogo inicial de la demo. Al abrir la demo por primera vez se copia al
// localStorage (api.js) y desde ahí lo edita el encargado en /admin.
//
// Cada producto:
//   value       id único
//   sku         código (también sirve como "código de barras" en /vendedor)
//   name, brand, category (categoría específica: franelas, shorts…), description
//   gender      "damas" | "caballeros" | "ninos" | "unisex" (unisex sale en Damas y Caballeros)
//   price       precio en $; compareAt = precio anterior (para ofertas)
//   offerNote   texto breve de la oferta ("Oferta en tallas 40 a 43")
//   offerSizes  tallas con el precio de oferta; vacío = todas. Las demás van a precio normal
//   sizes       tallas disponibles; colors = colores disponibles
//   stock       { "M-Negro": 5, "42-Blanco": 3, ... }  ← talla-color
//   tags        "nuevo" | "oferta" | "destacado" | "recomendado"
//   image       ruta opcional a una foto (assets/img/...). Sin foto se dibuja una tarjeta de color

import { sizes as APPAREL, shoeSizes as SHOES, kidSizes as KIDS, kidShoeSizes as KID_SHOES, ONE_SIZE } from "./data.js"

// Generador pseudoaleatorio con semilla: el stock de ejemplo sale igual en cada navegador
const seeded = (seed) => () => {
  seed = (seed * 9301 + 49297) % 233280
  return seed / 233280
}

// Stock de ejemplo por talla y color. Algunas combinaciones quedan en 0 o en 1-2 (stock bajo)
const makeStock = (sizes, colors, seed, max = 8) => {
  const rand = seeded(seed)
  const stock = {}
  sizes.forEach(size => colors.forEach(color => {
    const r = rand()
    stock[`${size}-${color}`] = r < 0.05 ? 0 : r < 0.12 ? 1 + Math.floor(rand() * 2) : 3 + Math.floor(rand() * (max - 2))
  }))
  return stock
}

let n = 0
const P = ({ sizes = APPAREL, colors, stockMax, ...rest }) => {
  n += 1
  return {
    value: rest.value,
    sku: `RS${String(1000 + n)}`,
    name: rest.name,
    brand: rest.brand,
    category: rest.category,
    gender: rest.gender ?? "unisex",
    description: rest.description,
    price: rest.price,
    compareAt: rest.compareAt ?? null,
    offerNote: rest.offerNote ?? "",
    offerSizes: [...(rest.offerSizes ?? [])],
    sizes: [...sizes],
    colors: [...colors],
    stock: makeStock(sizes, colors, n * 37 + 11, stockMax),
    tags: rest.tags ?? [],
    image: rest.image ?? "",
    soldOut: false
  }
}

const U = [ONE_SIZE]
const DESC = "Descripción de ejemplo."

// Productos genéricos de relleno: cubren cada categoría, público, etiqueta y tipo de
// oferta para probar la tienda. Se sustituyen por el catálogo real.
// outfits.js y seedDemo (api.js) usan estos "value": si se cambian, actualizar ambos.
export const catalogo = [
  // Torso
  P({ value: "franela-basica", name: "Franela básica", brand: "Marca A", category: "franelas", price: 20, colors: ["Negro", "Blanco", "Gris"], tags: ["destacado", "recomendado"], description: DESC }),
  P({ value: "franela-estampada", name: "Franela estampada", brand: "Marca B", category: "franelas", gender: "caballeros", price: 25, compareAt: 32, offerNote: "Oferta en tallas S y XXL", offerSizes: ["S", "XXL"], colors: ["Negro", "Rojo"], tags: ["oferta"], description: DESC }),
  P({ value: "camisa-cuadros", name: "Camisa de cuadros", brand: "Marca A", category: "camisas", price: 34, sizes: ["S", "M", "L", "XL"], colors: ["Rojo", "Verde"], tags: ["nuevo"], description: DESC }),
  P({ value: "sudadera-capucha", name: "Sudadera con capucha", brand: "Marca C", category: "sudaderas", price: 55, colors: ["Negro", "Gris"], tags: ["recomendado"], description: DESC }),
  P({ value: "top-basico", name: "Top básico", brand: "Marca B", category: "tops", gender: "damas", price: 22, sizes: ["XS", "S", "M", "L"], colors: ["Negro", "Blanco"], description: DESC }),
  // Piernas
  P({ value: "jean-recto", name: "Jean recto", brand: "Marca A", category: "pantalones", price: 38, sizes: ["S", "M", "L", "XL"], colors: ["Azul", "Negro"], tags: ["destacado"], description: DESC }),
  P({ value: "pantalon-cargo", name: "Pantalón cargo", brand: "Marca C", category: "pantalones", gender: "caballeros", price: 42, colors: ["Verde", "Beige"], tags: ["nuevo"], description: DESC }),
  P({ value: "short-casual", name: "Short casual", brand: "Marca B", category: "shorts", price: 24, compareAt: 30, offerNote: "Oferta en todas las tallas", colors: ["Negro", "Azul"], tags: ["oferta"], description: DESC }),
  P({ value: "leggings-basicos", name: "Leggings básicos", brand: "Marca A", category: "leggings", gender: "damas", price: 28, sizes: ["XS", "S", "M", "L"], colors: ["Negro", "Gris"], tags: ["destacado"], description: DESC }),
  // Calzado
  P({ value: "zapato-casual", name: "Zapato casual", brand: "Marca B", category: "zapatos", price: 85, sizes: SHOES, colors: ["Blanco", "Negro"], tags: ["destacado"], description: DESC }),
  P({ value: "zapato-alto", name: "Zapato alto", brand: "Marca C", category: "zapatos", price: 95, compareAt: 115, offerNote: "Oferta en tallas 40 a 42", offerSizes: ["40", "41", "42"], sizes: SHOES, colors: ["Gris", "Azul"], tags: ["oferta"], description: DESC }),
  P({ value: "medias-pack", name: "Medias pack x3", brand: "Marca A", category: "medias", price: 12, sizes: ["S", "M", "L"], colors: ["Blanco", "Negro"], description: DESC }),
  // Cabeza, accesorios y otros
  P({ value: "gorra-ajustable", name: "Gorra ajustable", brand: "Marca A", category: "gorras", price: 18, sizes: U, colors: ["Negro", "Beige"], tags: ["recomendado"], description: DESC }),
  P({ value: "reloj-basico", name: "Reloj básico", brand: "Marca C", category: "relojes", price: 45, sizes: U, colors: ["Negro", "Gris"], description: DESC }),
  P({ value: "bolso-cruzado", name: "Bolso cruzado", brand: "Marca B", category: "bolsos", price: 30, sizes: U, colors: ["Negro"], tags: ["nuevo"], description: DESC }),
  P({ value: "cinturon-basico", name: "Cinturón básico", brand: "Marca A", category: "cinturones", price: 15, sizes: U, colors: ["Negro"], description: DESC }),
  P({ value: "cadena-basica", name: "Cadena básica", brand: "Marca A", category: "joyeria", price: 20, sizes: U, colors: ["Gris", "Amarillo"], description: DESC }),
  P({ value: "conjunto-dos-piezas", name: "Conjunto dos piezas", brand: "Marca C", category: "conjuntos", price: 70, sizes: ["S", "M", "L", "XL"], colors: ["Negro", "Azul"], tags: ["nuevo"], description: DESC }),
  // Niños
  P({ value: "franela-ninos", name: "Franela niños", brand: "Marca A", category: "franelas", gender: "ninos", price: 14, sizes: KIDS, colors: ["Blanco", "Azul"], tags: ["nuevo"], description: DESC }),
  P({ value: "pantalon-ninos", name: "Pantalón niños", brand: "Marca A", category: "pantalones", gender: "ninos", price: 20, sizes: KIDS, colors: ["Gris", "Negro"], description: DESC }),
  P({ value: "zapato-ninos", name: "Zapato niños", brand: "Marca B", category: "zapatos", gender: "ninos", price: 45, sizes: KID_SHOES, colors: ["Blanco", "Azul"], description: DESC })
]
