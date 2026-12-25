// data.js
// Datos fijos del negocio: marca, contacto, horario, categorías, tallas, colores,
// formas de pago, programa de puntos, vendedores y ajustes por defecto.
// Lo que el encargado puede cambiar desde /admin (precios, horario, delivery, tasa…)
// se guarda aparte con api.js; aquí solo están los valores iniciales.

// PENDIENTE: todo lo marcado como "pendiente" o en ceros se rellena con los datos reales.
export const business = {
  name: "Rafashop",
  fullName: "Rafashop",
  slogan: "Eslogan de la tienda",
  tagline: "Descripción breve",
  region: "Ciudad",
  address: "Dirección de la tienda (pendiente)",
  mapLink: "https://www.google.com/maps",
  // Lo que se busca en el mapa de la sección Tienda
  mapQuery: "Venezuela",
  // Opcional: clave de la Maps Embed API (Google Cloud). Vacía = mapa embebido sin clave
  mapsApiKey: "",
  whatsapp: "+58 000-000-0000",
  whatsappLink: "https://wa.me/",
  instagram: "(pendiente)",
  instagramLink: "https://instagram.com/",
  tiktok: "(pendiente)",
  tiktokLink: "https://www.tiktok.com/",
  // Horario por día (0 = domingo)
  schedule: {
    0: { open: "11:00", close: "18:00" },
    1: { open: "10:00", close: "20:00" },
    2: { open: "10:00", close: "20:00" },
    3: { open: "10:00", close: "20:00" },
    4: { open: "10:00", close: "20:00" },
    5: { open: "10:00", close: "21:00" },
    6: { open: "10:00", close: "21:00" }
  },
  paymentMethods: [
    { id: "pago-movil", name: "Pago móvil", icon: "📱", needsRef: true },
    { id: "efectivo", name: "Efectivo", icon: "💵", needsRef: false },
    { id: "zelle", name: "Zelle", icon: "🏦", needsRef: true },
    { id: "binance", name: "Binance (USDT)", icon: "🪙", needsRef: true }
  ]
}

export const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

// Secciones: la clasificación sencilla del catálogo, por zona del cuerpo
export const sections = [
  { id: "torso", name: "Torso", icon: "👕" },
  { id: "piernas", name: "Piernas", icon: "👖" },
  { id: "calzado", name: "Calzado", icon: "👟" },
  { id: "cabeza", name: "Cabeza", icon: "🧢" },
  { id: "accesorios", name: "Accesorios", icon: "⌚" },
  { id: "otros", name: "Otros", icon: "📦" }
]

// Categorías específicas: cada una pertenece a una sección
export const categories = [
  { id: "franelas", name: "Franelas", icon: "👕", section: "torso" },
  { id: "camisas", name: "Camisas", icon: "👔", section: "torso" },
  { id: "sudaderas", name: "Sudaderas", icon: "🧥", section: "torso" },
  { id: "tops", name: "Tops", icon: "🎽", section: "torso" },
  { id: "pantalones", name: "Pantalones", icon: "👖", section: "piernas" },
  { id: "shorts", name: "Shorts", icon: "🩳", section: "piernas" },
  { id: "leggings", name: "Leggings", icon: "🧘", section: "piernas" },
  { id: "zapatos", name: "Zapatos", icon: "👟", section: "calzado" },
  { id: "medias", name: "Medias", icon: "🧦", section: "calzado" },
  { id: "gorras", name: "Gorras", icon: "🧢", section: "cabeza" },
  { id: "relojes", name: "Relojes", icon: "⌚", section: "accesorios" },
  { id: "bolsos", name: "Bolsos", icon: "👜", section: "accesorios" },
  { id: "cinturones", name: "Cinturones", icon: "🪢", section: "accesorios" },
  { id: "joyeria", name: "Joyería", icon: "📿", section: "accesorios" },
  { id: "accesorios", name: "Otros accesorios", icon: "🕶️", section: "accesorios" },
  { id: "conjuntos", name: "Conjuntos", icon: "🛍️", section: "otros" }
]

// Público. "unisex" aparece tanto en Damas como en Caballeros
export const genders = [
  { id: "damas", name: "Damas" },
  { id: "caballeros", name: "Caballeros" },
  { id: "ninos", name: "Niños" }
]
export const UNISEX = "unisex"
export const GENDER_IDS = ["damas", "caballeros", "ninos", UNISEX]

// Piezas de un outfit: un producto por pieza. Cabeza y medias son opcionales
export const outfitSlots = [
  { id: "cabeza", name: "Cabeza", optional: true },
  { id: "torso", name: "Torso" },
  { id: "piernas", name: "Piernas" },
  { id: "calzado", name: "Calzado" },
  { id: "medias", name: "Medias", optional: true }
]

// Tallas de ropa. Los zapatos usan numeración y los accesorios "Única"
export const sizes = ["XS", "S", "M", "L", "XL", "XXL"]
export const shoeSizes = ["38", "39", "40", "41", "42", "43", "44"]
export const kidSizes = ["4", "6", "8", "10", "12", "14"]
export const kidShoeSizes = ["28", "29", "30", "31", "32", "33", "34", "35"]
export const ONE_SIZE = "Única"

export const colors = ["Negro", "Blanco", "Gris", "Azul", "Rojo", "Verde", "Amarillo", "Rosa", "Beige", "Naranja"]
export const colorHex = {
  Negro: "#111113", Blanco: "#f4f4f5", Gris: "#8a8a93", Azul: "#2f6bff", Rojo: "#ff3b3b",
  Verde: "#1fbf6a", Amarillo: "#ffd400", Rosa: "#ff6fb5", Beige: "#d9c4a0", Naranja: "#ff8a1f"
}

// Programa de puntos
export const pointsCard = {
  goal: 10,           // 10 puntos = descuento
  minOrder: 50,       // compras de $50 o más suman 1 punto al confirmar el pago
  discount: 0.2,      // 20 %
  prizeText: "20% de descuento en tu próxima compra"
}

export const fulfillmentTypes = {
  delivery: { name: "Delivery", icon: "🛵", hint: "Te lo llevamos a tu dirección" },
  pickup: { name: "Pick-Up", icon: "🛍️", hint: "Lo buscas en la tienda, listo y empacado" },
  tienda: { name: "En tienda", icon: "🏬", hint: "Te lo apartamos para probártelo en la tienda" }
}

// Vendedores de piso (entran a /vendedor con su código)
export const sellers = [
  { id: "vendedor-1", name: "Vendedor 1", code: "1111" },
  { id: "vendedor-2", name: "Vendedor 2", code: "2222" }
]
export const ADMIN_PIN = "0000"

// Para transferencias de inventario
export const stores = [
  { id: "principal", name: "Tienda principal" },
  { id: "sucursal", name: "Sucursal" },
  { id: "almacen", name: "Almacén" }
]

export const defaultSettings = {
  deliveryFee: 3,              // $ por pedido de delivery
  exchangeRate: 980.5,         // Bs por $ (DEMO: tasa BCV de ejemplo; 0 = no mostrar Bs)
  lowStockThreshold: 2,        // alerta cuando una talla/color tiene esta cantidad o menos
  ordersOpen: true,            // pausar pedidos online
  schedule: business.schedule, // horario editable en /admin
  paymentDetails: {
    "pago-movil": "Banco · teléfono · documento (pendiente)",
    zelle: "Correo de Zelle (pendiente)",
    binance: "Pay ID (pendiente)",
    efectivo: "Dólares o bolívares al recibir o en tienda"
  },
  // days: días de la semana en que sale (0 = domingo); vacío = todos
  promos: [
    { id: "promo-1", text: "Promoción de ejemplo", days: [], active: true },
    { id: "promo-2", text: "Promoción de fin de semana de ejemplo", days: [0, 6], active: true }
  ]
}
