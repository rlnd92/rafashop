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

// Catálogo FICTICIO: prendas, marcas de la casa, precios y stock inventados para la demo.
//   Rafa Casual  línea de calle · Rafa Sport  entrenamiento · Vuelo 58  calzado y gorras · Rafa Kids  niños
// outfits.js y seedDemo (api.js) usan estos "value": si se cambian, actualizar ambos.
export const catalogo = [
  // Torso
  P({ value: "franela-aguila", name: "Franela Águila", brand: "Rafa Casual", category: "franelas", price: 18, colors: ["Blanco", "Azul", "Rojo"], tags: ["destacado", "recomendado"], description: "La que nos representa: algodón peinado, corte recto y las franjas del águila en el pecho." }),
  P({ value: "franela-dry-cabriales", name: "Franela dry fit Cabriales", brand: "Rafa Sport", category: "franelas", gender: "caballeros", price: 16, compareAt: 22, offerNote: "Oferta en tallas S y XXL", offerSizes: ["S", "XXL"], colors: ["Rojo", "Azul", "Negro"], tags: ["oferta"], description: "Tela ligera que seca rápido. Pensada para trotar por el parque con el calor de Valencia." }),
  P({ value: "chemise-bolivar-norte", name: "Chemise Bolívar Norte", brand: "Rafa Casual", category: "chemises", gender: "caballeros", price: 26, colors: ["Azul", "Blanco", "Rojo"], tags: ["nuevo", "destacado"], description: "Piqué con cuello a contraste. Sirve para la oficina y para lo que salga después." }),
  P({ value: "camisa-manga-larga-naguanagua", name: "Camisa manga larga Naguanagua", brand: "Rafa Casual", category: "camisas", price: 32, sizes: ["S", "M", "L", "XL"], colors: ["Blanco", "Azul"], tags: ["nuevo"], description: "Algodón fresco con bolsillo al pecho. Se lleva abierta sobre una franela o abotonada." }),
  P({ value: "sueter-capucha-avila", name: "Suéter con capucha Ávila", brand: "Rafa Casual", category: "sudaderas", price: 42, colors: ["Azul", "Gris", "Rojo"], tags: ["recomendado"], description: "Felpa suave por dentro y bolsillo canguro, para la montaña o el aire acondicionado del cine." }),
  P({ value: "top-deportivo-orquidea", name: "Top deportivo Orquídea", brand: "Rafa Sport", category: "tops", gender: "damas", price: 20, sizes: ["XS", "S", "M", "L"], colors: ["Rojo", "Azul", "Blanco"], tags: ["destacado"], description: "Soporte medio y espalda cruzada. Aguanta la clase completa sin moverse." }),
  // Piernas
  P({ value: "jean-recto-valencia", name: "Jean recto Valencia", brand: "Rafa Casual", category: "pantalones", price: 35, sizes: ["S", "M", "L", "XL"], colors: ["Azul", "Negro"], tags: ["destacado"], description: "Denim con un toque de elástico, tiro medio y corte recto. El que combina con todo." }),
  P({ value: "pantalon-cargo-llanero", name: "Pantalón cargo Llanero", brand: "Rafa Casual", category: "pantalones", gender: "caballeros", price: 38, colors: ["Beige", "Negro"], description: "Bolsillos amplios a los lados y tela resistente. Para el que carga de todo." }),
  P({ value: "mono-jogger-cachamay", name: "Mono jogger Cachamay", brand: "Rafa Sport", category: "monos", price: 30, colors: ["Azul", "Gris", "Negro"], tags: ["nuevo", "recomendado"], description: "Puño en el tobillo, cordón en la cintura y franja lateral. Del gimnasio a la panadería." }),
  P({ value: "short-playero-morrocoy", name: "Short Morrocoy", brand: "Rafa Casual", category: "shorts", price: 19, compareAt: 25, offerNote: "Oferta en todas las tallas", colors: ["Rojo", "Azul"], tags: ["oferta"], description: "Seca rápido y tiene bolsillo con cierre. Va de la playa a la cancha." }),
  P({ value: "leggings-tiro-alto-canaima", name: "Leggings tiro alto Canaima", brand: "Rafa Sport", category: "leggings", gender: "damas", price: 26, sizes: ["XS", "S", "M", "L"], colors: ["Azul", "Negro", "Rojo"], tags: ["destacado"], description: "Tela gruesa que no transparenta, pretina ancha y bolsillo para el teléfono." }),
  // Calzado
  P({ value: "gomas-vuelo-58", name: "Gomas Vuelo 58", brand: "Vuelo 58", category: "zapatos", price: 68, sizes: SHOES, colors: ["Blanco", "Azul", "Rojo"], tags: ["destacado", "nuevo"], description: "Suela acolchada y las franjas del águila al costado. El 58 es por el código de casa: +58." }),
  P({ value: "gomas-running-guaire", name: "Gomas running Guaire", brand: "Vuelo 58", category: "zapatos", price: 59, compareAt: 75, offerNote: "Oferta en tallas 40 a 42", offerSizes: ["40", "41", "42"], sizes: SHOES, colors: ["Rojo", "Negro"], tags: ["oferta"], description: "Malla transpirable y suela liviana para tus primeros cinco kilómetros, o los próximos diez." }),
  P({ value: "medias-pack-tricolor", name: "Medias deportivas, pack x3", brand: "Rafa Sport", category: "medias", price: 9, sizes: ["S", "M", "L"], colors: ["Blanco", "Azul"], description: "Tres pares de media caña con talón reforzado." }),
  // Cabeza, accesorios y otros
  P({ value: "gorra-nueve-entradas", name: "Gorra Nueve Entradas", brand: "Vuelo 58", category: "gorras", price: 17, sizes: U, colors: ["Azul", "Rojo", "Blanco"], tags: ["recomendado", "destacado"], description: "Visera curva y broche ajustable. Para el estadio, la caimanera o el sol del mediodía." }),
  P({ value: "reloj-digital-cancha", name: "Reloj digital Cancha", brand: "Rafa Sport", category: "relojes", price: 28, sizes: U, colors: ["Negro", "Azul"], description: "Cronómetro, luz y correa de silicona. Resiste salpicaduras." }),
  P({ value: "bolso-cruzado-metro", name: "Bolso cruzado Metro", brand: "Rafa Casual", category: "bolsos", price: 24, sizes: U, colors: ["Azul", "Negro"], tags: ["nuevo"], description: "Va adelante, con cierre oculto: teléfono, cartera y llaves a la vista." }),
  P({ value: "correa-reversible", name: "Correa reversible", brand: "Rafa Casual", category: "cinturones", price: 14, sizes: U, colors: ["Negro", "Azul"], description: "Dos caras y hebilla giratoria: una sola correa para el jean y para vestir." }),
  P({ value: "cadena-estrella", name: "Cadena Estrella", brand: "Rafa Casual", category: "joyeria", price: 15, sizes: U, colors: ["Gris", "Amarillo"], description: "Acero con dije de estrella, igual a las del águila de la casa." }),
  P({ value: "conjunto-deportivo-carabobo", name: "Conjunto deportivo Carabobo", brand: "Rafa Sport", category: "conjuntos", price: 58, sizes: ["S", "M", "L", "XL"], colors: ["Azul", "Rojo"], tags: ["nuevo"], description: "Chaqueta y mono a juego. También puedes usarlos por separado." }),
  // Niños
  P({ value: "franela-aguilita", name: "Franela Aguilita", brand: "Rafa Kids", category: "franelas", gender: "ninos", price: 12, sizes: KIDS, colors: ["Blanco", "Rojo", "Azul"], tags: ["nuevo"], description: "La Franela Águila en versión pequeña, con costuras suaves." }),
  P({ value: "mono-recreo", name: "Mono Recreo", brand: "Rafa Kids", category: "monos", gender: "ninos", price: 17, sizes: KIDS, colors: ["Azul", "Gris"], description: "Rodillas reforzadas para que dure más de un lapso." }),
  P({ value: "gomas-recreo", name: "Gomas Recreo", brand: "Rafa Kids", category: "zapatos", gender: "ninos", price: 36, sizes: KID_SHOES, colors: ["Blanco", "Rojo"], tags: ["destacado"], description: "Suela antirresbalante y puntera firme para el patio del colegio." })
]
