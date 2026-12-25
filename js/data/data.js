// data.js
// Datos fijos del negocio: marca, contacto, horario, categorías, tallas, colores,
// formas de pago, programa de puntos, vendedores y ajustes por defecto.
// Lo que el encargado puede cambiar desde /admin (precios, horario, delivery, tasa…)
// se guarda aparte con api.js; aquí solo están los valores iniciales.

// DATOS FICTICIOS: dirección, teléfono, redes, cuentas de pago y personal son inventados para
// la demo. Los teléfonos llevan ceros y los enlaces no apuntan a ninguna cuenta, para no enviar
// clientes ni pagos a un tercero. Reemplazar todo antes de publicar.
export const business = {
  name: "Rafa Shop",
  fullName: "Rafa Shop · Tu Moda",
  slogan: "Ropa casual y deportiva",
  tagline: "Franelas, monos, gomas y gorras para salir, entrenar o quedarte en la cuadra. Escoge tu talla y te lo llevamos",
  region: "Valencia, estado Carabobo",
  address: "Av. Bolívar Norte, Centro Comercial El Águila, planta baja, local 14. Valencia, estado Carabobo, Venezuela",
  timeZone: "America/Caracas",
  mapLink: "https://www.google.com/maps/search/?api=1&query=Avenida%20Bol%C3%ADvar%20Norte%2C%20Valencia%2C%20Carabobo%2C%20Venezuela",
  // Lo que se busca en el mapa de la sección Tienda
  mapQuery: "Avenida Bolívar Norte, Valencia, Carabobo, Venezuela",
  // Opcional: clave de la Maps Embed API (Google Cloud). Vacía = mapa embebido sin clave
  mapsApiKey: "",
  whatsapp: "+58 414-000-0000",
  whatsappLink: "https://wa.me/",
  instagram: "@rafashop.demo",
  instagramLink: "https://instagram.com/",
  tiktok: "@rafashop.demo",
  tiktokLink: "https://www.tiktok.com/",
  // Horario por día (0 = domingo)
  schedule: {
    0: { open: "10:00", close: "15:00" },
    1: { open: "09:00", close: "19:00" },
    2: { open: "09:00", close: "19:00" },
    3: { open: "09:00", close: "19:00" },
    4: { open: "09:00", close: "19:00" },
    5: { open: "09:00", close: "20:00" },
    6: { open: "09:00", close: "20:00" }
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
  { id: "chemises", name: "Chemises", icon: "👕", section: "torso" },
  { id: "camisas", name: "Camisas", icon: "👔", section: "torso" },
  { id: "sudaderas", name: "Suéteres", icon: "🧥", section: "torso" },
  { id: "tops", name: "Tops", icon: "🎽", section: "torso" },
  { id: "pantalones", name: "Pantalones y jeans", icon: "👖", section: "piernas" },
  { id: "monos", name: "Monos", icon: "👖", section: "piernas" },
  { id: "shorts", name: "Shorts", icon: "🩳", section: "piernas" },
  { id: "leggings", name: "Leggings", icon: "🧘", section: "piernas" },
  { id: "zapatos", name: "Gomas y zapatos", icon: "👟", section: "calzado" },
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
// Azul, Rojo y Blanco son los del logo; el resto son colores reales de tela
export const colorHex = {
  Negro: "#111113", Blanco: "#FFFFFF", Gris: "#8a8a93", Azul: "#0A2E73", Rojo: "#ED1C24",
  Verde: "#5c6b4a", Amarillo: "#e3b23c", Rosa: "#ff6fb5", Beige: "#d9c4a0", Naranja: "#ff8a1f"
}

// Programa de puntos
export const pointsCard = {
  goal: 10,           // 10 puntos = descuento
  minOrder: 50,       // compras de $50 o más suman 1 punto al confirmar el pago
  discount: 0.2,      // 20 %
  prizeText: "20% de descuento en tu próxima compra"
}

export const fulfillmentTypes = {
  delivery: { name: "Delivery", icon: "🛵", hint: "En moto por Valencia, Naguanagua y San Diego" },
  pickup: { name: "Retiro en tienda", icon: "🛍️", hint: "Pasas por el local 14 y está listo y empacado" },
  tienda: { name: "Apartado", icon: "🏬", hint: "Te lo guardamos para que te lo pruebes en la tienda" }
}

// Vendedores de piso (entran a /vendedor con su código)
export const sellers = [
  { id: "vendedor-1", name: "Yorgelis", code: "1111" },
  { id: "vendedor-2", name: "Luis Miguel", code: "2222" }
]
export const ADMIN_PIN = "0000"

// Para transferencias de inventario
export const stores = [
  { id: "principal", name: "Valencia (principal)" },
  { id: "sucursal", name: "Naguanagua" },
  { id: "almacen", name: "Almacén San Diego" }
]

export const defaultSettings = {
  deliveryFee: 3,              // $ por pedido de delivery
  exchangeRate: 980.5,         // Bs por $ (DEMO: tasa BCV de ejemplo; 0 = no mostrar Bs)
  lowStockThreshold: 2,        // alerta cuando una talla/color tiene esta cantidad o menos
  ordersOpen: true,            // pausar pedidos online
  schedule: business.schedule, // horario editable en /admin
  paymentDetails: {
    "pago-movil": "Banco Demo (0000) · 0414-0000000 · J-00000000-0 · Rafa Shop",
    zelle: "pagos@rafashop.example · Rafa Shop",
    binance: "Pay ID 000000000 · RafaShop",
    efectivo: "Dólares o bolívares al recibir, o en la tienda. Avísanos si necesitas vuelto"
  },
  // days: días de la semana en que sale (0 = domingo); vacío = todos
  promos: [
    { id: "promo-1", text: "Delivery en Valencia, Naguanagua y San Diego", days: [], active: true },
    { id: "promo-2", text: "Paga con pago móvil, Zelle, Binance o efectivo", days: [], active: true },
    { id: "promo-3", text: "Junta 10 puntos y llévate 20% de descuento", days: [], active: true },
    { id: "promo-4", text: "Fin de semana: ven a probarte las gomas Vuelo 58", days: [0, 6], active: true }
  ]
}
