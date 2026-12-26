// api.js
// ─────────────────────────────────────────────────────────────────────────
// ALMACÉN DE LA DEMO (SIMULADO)
//
// Todo lo que en producción haría el SERVIDOR pasa por aquí: catálogo con
// precios, stock por talla/color y agotados; categorías; pedidos (web, vendedor
// y caja); pagos; puntos; inventario (entradas, salidas, transferencias);
// reseñas y ajustes del encargado. En la demo se guarda en el localStorage del
// navegador, así que SOLO se comparte entre pestañas del mismo navegador.
//
// En producción este archivo se reemplaza por llamadas a la API manteniendo
// los mismos nombres de funciones; las páginas no deberían cambiar.
// ─────────────────────────────────────────────────────────────────────────

import { getData, saveData, removeData } from "./storage.js"
import { sanitizeCart, lineKey } from "./cart.js"
import { variantKey } from "./format.js"
import {
  DAY_NAMES, business, defaultSettings, pointsCard, fulfillmentTypes, sellers, stores,
  categories as defaultCategories, sections, genders, GENDER_IDS, UNISEX, outfitSlots
} from "../data/data.js"
import { catalogo } from "../data/catalogo.js"
import { outfits } from "../data/outfits.js"

const KEYS = {
  products: "rs-products",
  categories: "rs-categories",
  orders: "rs-orders",
  counter: "rs-order-counter",
  settings: "rs-settings",
  points: "rs-points",
  reviews: "rs-reviews",
  movements: "rs-movements",
  closures: "rs-closures"
}
const FIRST_ORDER_NUMBER = 1040
// Subir este número cuando cambien los datos de ejemplo: los navegadores que ya abrieron la
// demo descartan los datos viejos y cargan los nuevos
const VERSION_KEY = "rs-demo-version"
const DEMO_VERSION = 2

const round2 = (n) => Math.round(n * 100) / 100
const clean = (text, max) => String(text ?? "").trim().slice(0, max)
const networkDelay = (ms = 600) => new Promise(resolve => setTimeout(resolve, ms))
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
const nowIso = () => new Date().toISOString()
const slugify = (text) => String(text).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)

// ========================
// AJUSTES DEL ENCARGADO
// ========================

export const getSettings = () => {
  const saved = getData(KEYS.settings)
  const s = { ...defaultSettings, ...(saved && typeof saved === "object" ? saved : {}) }
  s.paymentDetails = { ...defaultSettings.paymentDetails, ...(s.paymentDetails ?? {}) }
  s.schedule = { ...defaultSettings.schedule, ...(s.schedule ?? {}) }
  return s
}

export const updateSettings = (changes) => {
  const settings = { ...getSettings(), ...changes }
  saveData(KEYS.settings, settings)
  return settings
}

// ¿Está abierta la tienda? Según el horario configurado en /admin
const toMinutes = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return h * 60 + (m || 0) }
// Día y hora en Venezuela, sin importar desde qué país se abra la página
export const storeTime = (date = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: business.timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date).map(p => [p.type, p.value]))
  return {
    day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday),
    minutes: Number(parts.hour) * 60 + Number(parts.minute)
  }
}

// Próxima apertura a partir de mañana: salta los días cerrados. "" si no abre ningún día
const nextOpening = (schedule, day) => {
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7
    const h = schedule?.[d]
    if (!h || h.closed || !h.open) continue
    const when = i === 1 ? "mañana" : `el ${DAY_NAMES[d].toLowerCase()}`
    return ` · abre ${when} a las ${h.open}`
  }
  return ""
}

export const isStoreOpen = (settings = getSettings(), date = new Date()) => {
  const { day, minutes } = storeTime(date)
  const hours = settings.schedule?.[day]
  if (!hours || hours.closed) return { open: false, hours: null, label: `Cerrado${nextOpening(settings.schedule, day)}` }
  const open = minutes >= toMinutes(hours.open) && minutes < toMinutes(hours.close)
  return {
    open,
    hours,
    label: open ? `Abierto · hasta las ${hours.close}`
      : minutes < toMinutes(hours.open) ? `Cerrado · abre a las ${hours.open}` : `Cerrado${nextOpening(settings.schedule, day)}`
  }
}

// Promos que salen hoy (days vacío = todos los días)
export const getActivePromos = (settings = getSettings(), date = new Date()) =>
  (settings.promos ?? []).filter(p => p.active && (!p.days?.length || p.days.includes(storeTime(date).day)))

// ========================
// CATEGORÍAS
// ========================

const SECTION_IDS = sections.map(s => s.id)
const validSection = (id) => SECTION_IDS.includes(id) ? id : "otros"

export const getSections = () => sections.map(s => ({ ...s }))
export const getGenders = () => genders.map(g => ({ ...g }))

export const getCategories = () => {
  const raw = getData(KEYS.categories)
  const list = Array.isArray(raw) && raw.length ? raw.filter(c => c && c.id && c.name) : defaultCategories
  return list.map(c => ({ ...c, section: validSection(c.section) }))
}

const writeCategories = (list) => saveData(KEYS.categories, list)

export const addCategory = ({ name, icon, section }) => {
  const label = clean(name, 40)
  if (!label) throw new Error("Escribe el nombre de la categoría.")
  const list = getCategories()
  let id = slugify(label) || newId("cat")
  if (list.some(c => c.id === id)) id = `${id}-${list.length + 1}`
  const category = { id, name: label, icon: clean(icon, 4) || "🏷️", section: validSection(section) }
  writeCategories([...list, category])
  return category
}

export const updateCategory = (id, changes) => {
  writeCategories(getCategories().map(c => c.id === id
    ? { ...c, name: clean(changes.name ?? c.name, 40) || c.name, icon: clean(changes.icon ?? c.icon, 4) || c.icon,
        section: validSection(changes.section ?? c.section) }
    : c))
}

export const deleteCategory = (id) => {
  const used = readProducts().filter(p => p.category === id).length
  if (used) throw new Error(`No se puede borrar: tiene ${used} producto(s). Muévelos a otra categoría primero.`)
  writeCategories(getCategories().filter(c => c.id !== id))
}

export const moveCategory = (id, delta) => {
  const list = getCategories()
  const i = list.findIndex(c => c.id === id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
  writeCategories(list)
}

// ========================
// PRODUCTOS
// ========================

const readProducts = () => {
  const raw = getData(KEYS.products)
  if (!Array.isArray(raw)) {
    const initial = structuredClone(catalogo)
    saveData(KEYS.products, initial)
    return initial
  }
  return raw.filter(p => p && typeof p.value === "string" && Array.isArray(p.sizes) && Array.isArray(p.colors))
}
const writeProducts = (list) => saveData(KEYS.products, list)

export const totalStock = (product) =>
  Object.values(product.stock ?? {}).reduce((acc, n) => acc + (Number(n) || 0), 0)

export const stockOf = (product, size, color) => Number(product?.stock?.[variantKey(size, color)]) || 0

const decorate = (p, cats = getCategories()) => ({
  ...p,
  gender: GENDER_IDS.includes(p.gender) ? p.gender : UNISEX,
  offerNote: p.offerNote ?? "",
  offerSizes: Array.isArray(p.offerSizes) ? p.offerSizes : [],
  section: cats.find(c => c.id === p.category)?.section ?? "otros",
  totalStock: totalStock(p),
  onSale: Number(p.compareAt) > Number(p.price),
  featured: p.tags.includes("destacado"),
  recommended: p.tags.includes("recomendado"),
  isNew: p.tags.includes("nuevo")
})

// Todos los productos, incluidos los agotados (para /admin, /caja e inventario)
export const getProducts = () => { const cats = getCategories(); return readProducts().map(p => decorate(p, cats)) }

// Catálogo público: los marcados como agotados no aparecen
export const getCatalog = () => getProducts().filter(p => !p.soldOut)

export const findProduct = (value, list = readProducts()) => {
  const p = list.find(x => x.value === value)
  return p ? decorate(p) : null
}

// Buscar por SKU / código de barras (scanner de /vendedor)
export const findBySku = (code) => {
  const wanted = String(code ?? "").trim().toUpperCase()
  return getProducts().find(p => p.sku.toUpperCase() === wanted) ?? null
}

export const getBrands = () => [...new Set(readProducts().map(p => p.brand).filter(Boolean))].sort()

// Normaliza lo que manda el formulario de /admin
const normalizeProduct = (input, previous = null) => {
  const name = clean(input.name ?? previous?.name, 80)
  if (!name) throw new Error("El producto necesita un nombre.")
  const price = round2(Number(input.price ?? previous?.price))
  if (!(price > 0)) throw new Error("El precio debe ser mayor que 0.")
  const category = input.category ?? previous?.category
  if (!getCategories().some(c => c.id === category)) throw new Error("Elige una categoría válida.")
  const list = (v) => [...new Set((Array.isArray(v) ? v : String(v ?? "").split(",")).map(x => clean(x, 20)).filter(Boolean))]
  const sizes = list(input.sizes ?? previous?.sizes)
  const colors = list(input.colors ?? previous?.colors)
  if (!sizes.length) throw new Error("Agrega al menos una talla.")
  if (!colors.length) throw new Error("Agrega al menos un color.")
  const rawStock = input.stock ?? previous?.stock ?? {}
  const stock = {}
  sizes.forEach(s => colors.forEach(c => {
    const k = variantKey(s, c)
    stock[k] = Math.max(0, Math.floor(Number(rawStock[k]) || 0))
  }))
  const compareAt = Number(input.compareAt ?? previous?.compareAt) || null
  const onSale = Boolean(compareAt && compareAt > price)
  const gender = input.gender ?? previous?.gender ?? UNISEX
  if (!GENDER_IDS.includes(gender)) throw new Error("Elige para quién es: damas, caballeros, niños o unisex.")
  return {
    value: previous?.value ?? input.value,
    sku: clean(input.sku ?? previous?.sku, 20).toUpperCase(),
    name,
    brand: clean(input.brand ?? previous?.brand, 40),
    category,
    gender,
    description: clean(input.description ?? previous?.description, 400),
    price,
    compareAt: onSale ? round2(compareAt) : null,
    // La nota y las tallas de oferta solo tienen sentido si hay precio anterior
    offerNote: onSale ? clean(input.offerNote ?? previous?.offerNote, 80) : "",
    offerSizes: onSale ? list(input.offerSizes ?? previous?.offerSizes).filter(sz => sizes.includes(sz)) : [],
    sizes, colors, stock,
    tags: list(input.tags ?? previous?.tags).filter(t => ["nuevo", "oferta", "destacado", "recomendado"].includes(t)),
    image: clean(input.image ?? previous?.image, 200),
    soldOut: Boolean(input.soldOut ?? previous?.soldOut)
  }
}

export const addProduct = (input) => {
  const list = readProducts()
  let value = slugify(input.name) || newId("prod")
  while (list.some(p => p.value === value)) value = `${value}-${Math.random().toString(36).slice(2, 5)}`
  const product = normalizeProduct({ ...input, value })
  if (!product.sku) product.sku = `RS${1000 + list.length + 1 + Math.floor(Math.random() * 900)}`
  if (list.some(p => p.sku === product.sku)) throw new Error(`Ya existe un producto con el código ${product.sku}.`)
  writeProducts([...list, product])
  logMovement({ product, type: "alta", delta: totalStock(product), note: "Producto nuevo" })
  return decorate(product)
}

export const updateProduct = (id, changes) => {
  const list = readProducts()
  const previous = list.find(p => p.value === id)
  if (!previous) throw new Error("Ese producto ya no existe.")
  const product = normalizeProduct(changes, previous)
  if (product.sku && list.some(p => p.sku === product.sku && p.value !== id)) throw new Error(`Ya existe un producto con el código ${product.sku}.`)
  // Si el encargado cambió cantidades en el editor, queda en el historial como ajuste
  if (changes.stock) {
    Object.keys(product.stock).forEach(k => {
      const delta = product.stock[k] - (Number(previous.stock?.[k]) || 0)
      if (delta) {
        const i = k.lastIndexOf("-")
        logMovement({ product, size: k.slice(0, i), color: k.slice(i + 1), type: "ajuste", delta, note: "Editado en /admin" })
      }
    })
  }
  writeProducts(list.map(p => p.value === id ? product : p))
  return decorate(product)
}

export const deleteProduct = (id) => writeProducts(readProducts().filter(p => p.value !== id))

// Atajos de /admin
export const setSoldOut = (id, soldOut) => updateProduct(id, { soldOut })
export const toggleTag = (id, tag) => {
  const p = readProducts().find(x => x.value === id)
  if (!p) return
  const tags = p.tags.includes(tag) ? p.tags.filter(t => t !== tag) : [...p.tags, tag]
  return updateProduct(id, { tags })
}

// ========================
// OFERTAS Y OUTFITS
// ========================

// Productos en oferta del catálogo público (con su nota breve)
export const getOffers = () => getCatalog().filter(p => p.onSale)

// ¿El producto sirve para esa pieza del outfit?
const fitsSlot = (p, slot) =>
  slot === "medias" ? p.category === "medias"
  : slot === "calzado" ? p.section === "calzado" && p.category !== "medias"
  : p.section === slot

// Outfits con sus productos. Se descartan los que perdieron una pieza obligatoria
// (producto borrado, agotado o movido a otra sección)
export const getOutfits = () => {
  const catalog = getCatalog()
  return outfits.map(o => {
    const pieces = outfitSlots.map(slot => {
      const product = catalog.find(p => p.value === o.pieces?.[slot.id])
      return product && fitsSlot(product, slot.id) ? { slot, product } : null
    }).filter(Boolean)
    const complete = outfitSlots.every(slot => slot.optional || pieces.some(x => x.slot.id === slot.id))
    if (!complete) return null
    return { ...o, gender: GENDER_IDS.includes(o.gender) ? o.gender : UNISEX, pieces, total: round2(pieces.reduce((a, x) => a + x.product.price, 0)) }
  }).filter(Boolean)
}

// ========================
// INVENTARIO
// ========================

export const MOVEMENT_TYPES = {
  entrada: { name: "Entrada / reposición", icon: "📥" },
  salida: { name: "Salida (daño, regalo…)", icon: "📤" },
  venta: { name: "Venta", icon: "🛒" },
  devolucion: { name: "Devolución / anulación", icon: "↩️" },
  ajuste: { name: "Ajuste de conteo", icon: "✏️" },
  transferencia: { name: "Transferencia", icon: "🔁" },
  alta: { name: "Producto nuevo", icon: "✨" }
}

export const getMovements = () => {
  const raw = getData(KEYS.movements)
  return Array.isArray(raw) ? raw.filter(m => m && m.id && m.at) : []
}

const logMovement = ({ product, size = null, color = null, type, delta, note = "", store = null, by = "" }) => {
  const list = getMovements()
  list.push({
    id: newId("mov"), at: nowIso(), productId: product.value, name: product.name, sku: product.sku,
    size, color, type, delta, note: clean(note, 120), store, by: clean(by, 40)
  })
  saveData(KEYS.movements, list.slice(-400))
}

// Suma o resta stock de una talla/color. Nunca baja de 0
export const updateStock = (productId, size, color, delta, { type = delta >= 0 ? "entrada" : "salida", note = "", store = null, by = "", log = true } = {}) => {
  const list = readProducts()
  const product = list.find(p => p.value === productId)
  if (!product) throw new Error("Ese producto ya no existe.")
  if (!product.sizes.includes(size) || !product.colors.includes(color)) throw new Error("Esa talla/color no existe en el producto.")
  const k = variantKey(size, color)
  const before = Number(product.stock[k]) || 0
  const after = Math.max(0, before + Math.trunc(delta))
  product.stock[k] = after
  writeProducts(list)
  if (log && after !== before) logMovement({ product, size, color, type, delta: after - before, note, store, by })
  return after
}

// Transferencia entre tiendas: sale de la tienda principal hacia otra (o entra desde otra)
export const transferStock = (productId, size, color, qty, { to = null, from = null, note = "", by = "" } = {}) => {
  const n = Math.max(1, Math.floor(Number(qty) || 0))
  const product = findProduct(productId)
  if (!product) throw new Error("Ese producto ya no existe.")
  if (to && stockOf(product, size, color) < n) throw new Error(`Solo hay ${stockOf(product, size, color)} en la tienda principal.`)
  const storeName = stores.find(s => s.id === (to ?? from))?.name ?? (to ?? from)
  return updateStock(productId, size, color, to ? -n : n, {
    type: "transferencia", store: to ?? from, by,
    note: `${to ? "Hacia" : "Desde"} ${storeName}${note ? " · " + note : ""}`
  })
}

// Variantes con stock bajo (incluye las que llegaron a 0) de productos que no están marcados agotados
export const getLowStockProducts = (threshold = getSettings().lowStockThreshold) =>
  readProducts().filter(p => !p.soldOut).flatMap(p =>
    p.sizes.flatMap(size => p.colors.map(color => ({ product: decorate(p), size, color, qty: stockOf(p, size, color) }))))
    .filter(v => v.qty <= threshold)
    .sort((a, b) => a.qty - b.qty || a.product.name.localeCompare(b.product.name))

// ========================
// PRECIOS Y TOTALES (como los calcularía el servidor)
// ========================

// Precio de una talla. Si la oferta es solo en ciertas tallas (offerSizes),
// las demás tallas se cobran al precio normal (compareAt)
export const priceFor = (product, size) => {
  const sale = Number(product?.compareAt) > Number(product?.price)
  const limited = sale && Array.isArray(product.offerSizes) && product.offerSizes.length > 0
  return limited && !product.offerSizes.includes(size) ? Number(product.compareAt) : Number(product?.price)
}
export const isOfferSize = (product, size) => Number(product?.compareAt) > Number(product?.price) && priceFor(product, size) === Number(product.price)

// Convierte líneas del carrito en líneas con nombre, precio y stock disponible
export const priceLines = (cart, list = readProducts()) => {
  const find = (v) => list.find(p => p.value === v) ?? null
  return sanitizeCart(cart, find).map(line => {
    const p = find(line.value)
    return {
      key: lineKey(line),
      value: p.value, sku: p.sku, name: p.name, brand: p.brand, category: p.category,
      size: line.size, color: line.color, note: line.note, quantity: line.quantity,
      unitPrice: priceFor(p, line.size),
      lineTotal: round2(priceFor(p, line.size) * line.quantity),
      available: stockOf(p, line.size, line.color)
    }
  })
}

// Variantes del pedido que piden más de lo que hay
const stockIssuesFor = (lines) => {
  const wanted = {}
  lines.forEach(l => {
    const k = `${l.value}|${l.size}|${l.color}`
    wanted[k] = wanted[k] ?? { name: l.name, size: l.size, color: l.color, available: l.available, wanted: 0 }
    wanted[k].wanted += l.quantity
  })
  return Object.values(wanted).filter(w => w.wanted > w.available)
}

// Descuento por puntos: 20 % del subtotal si el cliente llegó a la meta
export const pointsDiscountFor = (lines, points) => {
  if (!points || points.count < pointsCard.goal) return 0
  const subtotal = lines.reduce((acc, l) => acc + l.lineTotal, 0)
  return round2(subtotal * pointsCard.discount)
}

export const computeTotals = ({ cart, type, usePoints = false, phone = "" }, settings = getSettings()) => {
  const lines = priceLines(cart)
  const subtotal = round2(lines.reduce((acc, l) => acc + l.lineTotal, 0))
  const deliveryFee = type === "delivery" && lines.length ? Number(settings.deliveryFee) || 0 : 0
  const pointsDiscount = usePoints ? pointsDiscountFor(lines, getPoints(phone)) : 0
  const total = round2(subtotal + deliveryFee - pointsDiscount)
  return { lines, subtotal, deliveryFee, pointsDiscount, total, stockIssues: stockIssuesFor(lines) }
}

// ========================
// PUNTOS
// ========================

// "0414-123.45.67" / "+58 414 1234567" → "04141234567"
export const pointsKey = (value) => {
  let digits = String(value ?? "").replace(/\D/g, "")
  if (digits.length === 12 && digits.startsWith("58")) digits = "0" + digits.slice(2)
  if (digits.length === 10 && digits[0] === "4") digits = "0" + digits
  return digits.length === 11 && digits[0] === "0" ? digits : ""
}

const readPoints = () => {
  const raw = getData(KEYS.points)
  return raw && typeof raw === "object" ? raw : {}
}

export const getPoints = (phone) => {
  const key = pointsKey(phone)
  return key ? { key, count: Number(readPoints()[key]?.count) || 0, goal: pointsCard.goal } : null
}

// Sumar / restar puntos (caja, admin). name opcional para el listado de clientes
export const addPoints = (phone, delta, { name = "" } = {}) => {
  const key = pointsKey(phone) || (/^0\d{10}$/.test(phone) ? phone : "")
  if (!key) throw new Error("Teléfono inválido para puntos.")
  const all = readPoints()
  const count = Math.max(0, (Number(all[key]?.count) || 0) + Math.trunc(delta))
  all[key] = { count, name: clean(name, 60) || all[key]?.name || "", updatedAt: nowIso() }
  saveData(KEYS.points, all)
  return count
}

export const getAllPoints = () =>
  Object.entries(readPoints()).map(([key, v]) => ({ key, count: Number(v.count) || 0, name: v.name ?? "", updatedAt: v.updatedAt }))

// ========================
// PEDIDOS
// ========================

export const ORDER_FLOW = {
  delivery: ["nuevo", "preparando", "listo", "encamino", "entregado"],
  pickup: ["nuevo", "preparando", "listo", "entregado"],
  tienda: ["nuevo", "preparando", "entregado"]
}

// Cómo se llama cada estado según el tipo de pedido (lo que ve el cliente)
export const statusLabel = (status, type) => ({
  nuevo: "Recibido",
  preparando: type === "tienda" ? "Apartando tu pedido" : "Preparando",
  listo: type === "delivery" ? "Listo, esperando delivery" : "Listo para buscar",
  encamino: "En camino",
  entregado: type === "pickup" ? "Retirado" : "Entregado",
  cancelado: "Cancelado"
})[status] ?? status

const readOrders = () => {
  const raw = getData(KEYS.orders)
  if (!Array.isArray(raw)) return []
  return raw.filter(o =>
    o && typeof o === "object" && typeof o.id === "string" && typeof o.createdAt === "string" &&
    o.type in fulfillmentTypes && Array.isArray(o.items) && o.customer && Number.isFinite(o.total))
}
const writeOrders = (orders) => saveData(KEYS.orders, orders)

const nextOrderNumber = () => {
  const number = (Number(getData(KEYS.counter)) || FIRST_ORDER_NUMBER) + 1
  saveData(KEYS.counter, number)
  return number
}

export const getOrders = () => readOrders()
export const getOrder = (id) => readOrders().find(o => o.id === id) ?? null

const patchOrder = (id, fn) => {
  let updated = null
  writeOrders(readOrders().map(o => {
    if (o.id !== id) return o
    updated = { ...o, ...fn(o), updatedAt: nowIso() }
    return updated
  }))
  return updated
}

export const updateOrder = (id, changes) => patchOrder(id, () => changes)

// Crea un pedido (web, vendedor o venta directa en caja).
// Valida y recalcula todo; nunca confía en el navegador. Descuenta (aparta) el stock.
export const submitOrder = async (input, { delay = true } = {}) => {
  if (delay) await networkDelay()
  const settings = getSettings()
  const source = ["web", "vendedor", "caja"].includes(input.source) ? input.source : "web"
  const type = input.type in fulfillmentTypes ? input.type : null
  if (!type) throw new Error("Elige Delivery, Pick-Up o En tienda.")
  if (source === "web" && !settings.ordersOpen) throw new Error("En este momento no estamos recibiendo pedidos online. Escríbenos por WhatsApp.")

  const name = clean(input.name, 60)
  const phone = clean(input.phone, 30)
  if (source === "web" && (!name || phone.replace(/\D/g, "").length < 10)) throw new Error("Faltan tu nombre o tu teléfono.")
  const address = clean(input.address, 200)
  if (type === "delivery" && !address) throw new Error("Falta la dirección de entrega.")

  const method = business.paymentMethods.find(m => m.id === input.paymentMethod) ?? null
  if (source === "web" && !method) throw new Error("Elige la forma de pago.")
  const paymentRef = clean(input.paymentRef, 12)

  const { lines, subtotal, deliveryFee, pointsDiscount, total, stockIssues } =
    computeTotals({ cart: input.items, type, usePoints: Boolean(input.usePoints), phone }, settings)
  if (!lines.length) throw new Error("El pedido no tiene productos.")
  if (stockIssues.length) {
    const s = stockIssues[0]
    throw new Error(s.available
      ? `Solo quedan ${s.available} de ${s.name} (${s.size}, ${s.color}).`
      : `${s.name} (${s.size}, ${s.color}) se acaba de agotar.`)
  }

  const seller = source === "vendedor" ? sellers.find(w => w.id === input.sellerId) ?? null : null
  const paidNow = source === "caja" && Boolean(input.paid)
  const createdAt = nowIso()
  const order = {
    id: newId("ped"),
    number: nextOrderNumber(),
    createdAt,
    source,
    type,
    status: paidNow ? "entregado" : "nuevo",
    times: paidNow ? { entregado: createdAt } : {},
    paymentStatus: "pendiente",
    paymentMethod: method?.id ?? null,
    paymentRef,
    customer: { name: name || (source === "web" ? "Cliente" : "Cliente en tienda"), phone },
    address: type === "delivery" ? address : "",
    reference: type === "delivery" ? clean(input.reference, 200) : "",
    notes: clean(input.notes, 300),
    seller: seller ? { id: seller.id, name: seller.name } : null,
    items: lines.map(({ available, ...l }) => l),
    subtotal, deliveryFee, pointsDiscount, total,
    pointsUsed: pointsDiscount > 0,
    pointsKey: pointsKey(phone) || "",
    pointsApplied: false
  }

  // Apartar el stock
  lines.forEach(l => updateStock(l.value, l.size, l.color, -l.quantity, {
    type: "venta", note: `Pedido #${order.number}`, by: seller?.name ?? source
  }))
  writeOrders([...readOrders(), order])
  if (paidNow) return confirmPayment(order.id, { method: method?.id })
  return order
}

// Siguiente paso del flujo según el tipo
export const advanceOrder = (id) =>
  patchOrder(id, (o) => {
    const flow = ORDER_FLOW[o.type]
    const index = flow.indexOf(o.status)
    if (index < 0 || index === flow.length - 1) return {}
    const next = flow[index + 1]
    return { status: next, times: { ...(o.times ?? {}), [next]: nowIso() } }
  })

// Volver un paso atrás (por si se tocó sin querer)
export const revertOrder = (id) =>
  patchOrder(id, (o) => {
    const flow = ORDER_FLOW[o.type]
    const index = flow.indexOf(o.status)
    if (index <= 0) return {}
    const times = { ...(o.times ?? {}) }
    delete times[o.status]
    return { status: flow[index - 1], times }
  })

export const setOrderStatus = (id, status) =>
  patchOrder(id, (o) => ORDER_FLOW[o.type].includes(status)
    ? { status, times: { ...(o.times ?? {}), [status]: nowIso() } } : {})

// Anular: devuelve el stock apartado
export const cancelOrder = (id, reason = "") => {
  const order = getOrder(id)
  if (!order || order.status === "cancelado") return order
  order.items.forEach(l => {
    try { updateStock(l.value, l.size, l.color, l.quantity, { type: "devolucion", note: `Anulado #${order.number}` }) }
    catch { /* el producto o la variante ya no existe */ }
  })
  return patchOrder(id, () => ({ status: "cancelado", cancelReason: clean(reason, 120) }))
}

// Confirmar el pago: suma 1 punto si llega al mínimo, y gasta los 10 si usó el descuento
export const confirmPayment = (id, { method, ref } = {}) =>
  patchOrder(id, (o) => {
    if (o.paymentStatus === "confirmado") return {}
    const changes = { paymentStatus: "confirmado", paidAt: nowIso() }
    if (method) changes.paymentMethod = method
    if (ref) changes.paymentRef = clean(ref, 12)
    if (o.pointsKey && !o.pointsApplied) {
      if (o.pointsUsed) addPoints(o.pointsKey, -pointsCard.goal, { name: o.customer.name })
      if (o.total >= pointsCard.minOrder) addPoints(o.pointsKey, 1, { name: o.customer.name })
      else if (!o.pointsUsed) addPoints(o.pointsKey, 0, { name: o.customer.name })
      changes.pointsApplied = true
      changes.pointEarned = o.total >= pointsCard.minOrder
    }
    return changes
  })

// ========================
// CLIENTES (deducidos de pedidos y puntos)
// ========================

export const getCustomers = () => {
  const map = new Map()
  const ensure = (key, name = "", phone = "") => {
    if (!map.has(key)) map.set(key, { key, name, phone: phone || key, orders: [], spent: 0, lastAt: null, points: 0 })
    const c = map.get(key)
    if (name && !c.name) c.name = name
    return c
  }
  readOrders().forEach(o => {
    const key = pointsKey(o.customer.phone)
    if (!key) return
    const c = ensure(key, o.customer.name, o.customer.phone)
    c.orders.push(o)
    if (o.status !== "cancelado" && o.paymentStatus === "confirmado") c.spent = round2(c.spent + o.total)
    if (!c.lastAt || o.createdAt > c.lastAt) c.lastAt = o.createdAt
  })
  getAllPoints().forEach(p => { ensure(p.key, p.name).points = p.count })
  return [...map.values()].sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""))
}

// ========================
// RESUMEN DEL DÍA (dashboard y cierre de caja)
// ========================

const isoDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
export const isSameDay = (iso, date = new Date()) => isoDay(iso) === isoDay(date)

export const getDaySummary = (date = new Date()) => {
  const orders = readOrders().filter(o => isSameDay(o.createdAt, date))
  const valid = orders.filter(o => o.status !== "cancelado")
  const paid = valid.filter(o => o.paymentStatus === "confirmado")
  const byMethod = {}
  business.paymentMethods.forEach(m => { byMethod[m.id] = { name: m.name, icon: m.icon, total: 0, count: 0 } })
  paid.forEach(o => {
    const m = byMethod[o.paymentMethod] ?? (byMethod[o.paymentMethod ?? "otro"] = { name: "Otro", icon: "•", total: 0, count: 0 })
    m.total = round2(m.total + o.total); m.count += 1
  })
  const products = {}
  valid.forEach(o => o.items.forEach(l => {
    products[l.value] = products[l.value] ?? { name: l.name, units: 0, total: 0 }
    products[l.value].units += l.quantity
    products[l.value].total = round2(products[l.value].total + l.lineTotal)
  }))
  const bySource = { web: 0, vendedor: 0, caja: 0 }
  valid.forEach(o => { bySource[o.source] = (bySource[o.source] ?? 0) + 1 })
  return {
    orders, valid, paid,
    sales: round2(paid.reduce((a, o) => a + o.total, 0)),
    pending: round2(valid.filter(o => o.paymentStatus !== "confirmado").reduce((a, o) => a + o.total, 0)),
    units: valid.reduce((a, o) => a + o.items.reduce((b, l) => b + l.quantity, 0), 0),
    deliveryFees: round2(paid.reduce((a, o) => a + (o.deliveryFee || 0), 0)),
    discounts: round2(paid.reduce((a, o) => a + (o.pointsDiscount || 0), 0)),
    cancelled: orders.filter(o => o.status === "cancelado").length,
    byMethod, bySource,
    topProducts: Object.values(products).sort((a, b) => b.units - a.units).slice(0, 8),
    avgTicket: paid.length ? round2(paid.reduce((a, o) => a + o.total, 0) / paid.length) : 0
  }
}

export const getClosures = () => {
  const raw = getData(KEYS.closures)
  return Array.isArray(raw) ? raw : []
}

export const closeRegister = ({ countedCash = 0, note = "" } = {}) => {
  const s = getDaySummary()
  const closure = {
    id: newId("cie"), at: nowIso(), sales: s.sales, orders: s.paid.length,
    byMethod: s.byMethod, countedCash: round2(Number(countedCash) || 0),
    expectedCash: s.byMethod.efectivo?.total ?? 0, note: clean(note, 200)
  }
  saveData(KEYS.closures, [...getClosures(), closure])
  return closure
}

// ========================
// RESEÑAS
// ========================

export const getReviews = () => {
  const raw = getData(KEYS.reviews)
  return Array.isArray(raw) ? raw.filter(r => r && r.id && Number.isFinite(r.stars)) : []
}

export const addReview = ({ orderNumber, stars, text, name }) => {
  const review = {
    id: newId("rev"), createdAt: nowIso(),
    orderNumber: Number(orderNumber) || null,
    stars: Math.max(1, Math.min(5, Number(stars) || 5)),
    text: clean(text, 300), name: clean(name, 60) || "Cliente"
  }
  saveData(KEYS.reviews, [...getReviews(), review])
  return review
}

// ========================
// TIEMPO REAL (entre pestañas del mismo navegador)
// ========================

// callback(nombre) con "orders", "products", "settings", "points"… o "all"
export const subscribe = (callback) => {
  const handler = (e) => {
    if (e.key === null) return callback("all")
    const name = Object.keys(KEYS).find(k => KEYS[k] === e.key)
    if (name) callback(name)
  }
  window.addEventListener("storage", handler)
  return () => window.removeEventListener("storage", handler)
}

// ========================
// DATOS DE EJEMPLO
// ========================

export const resetDemo = () => Object.values(KEYS).forEach(removeData)

// Llena la demo con datos creíbles para presentar (solo si está vacía, salvo force)
export const seedDemo = ({ force = false } = {}) => {
  const outdated = getData(VERSION_KEY) !== DEMO_VERSION
  if (!force && !outdated && getData(KEYS.orders) !== null) return false
  resetDemo()
  // Con otro catálogo, el carrito y los pedidos guardados apuntan a productos que ya no existen
  if (outdated) ["rs-cart", "rs-my-orders", "rs-reviewed"].forEach(removeData)
  saveData(VERSION_KEY, DEMO_VERSION)
  readProducts() // copia el catálogo inicial
  const settings = getSettings()

  const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString()
  const L = (value, size, color, quantity = 1) => ({ value, size, color, quantity, note: "" })

  // Pedido sin tocar el stock (el catálogo de ejemplo ya viene "después" de estas ventas)
  const mk = (data, minutes, extra = {}) => {
    const { lines, subtotal, deliveryFee, total } = computeTotals({ cart: data.items, type: data.type }, settings)
    const createdAt = minutesAgo(minutes)
    return {
      id: newId("ped"), number: nextOrderNumber(), createdAt, updatedAt: createdAt,
      source: data.source ?? "web", type: data.type, status: "entregado",
      times: { entregado: minutesAgo(Math.max(0, minutes - 40)) },
      paymentStatus: "confirmado", paidAt: createdAt, paymentMethod: data.paymentMethod ?? "pago-movil", paymentRef: data.ref ?? "",
      customer: { name: data.name, phone: data.phone ?? "" },
      address: data.type === "delivery" ? data.address ?? "Urb. Prebo, calle 128, edificio Los Mangos, apto. 4-B, Valencia" : "",
      reference: "", notes: data.notes ?? "", seller: data.seller ?? null,
      items: lines.map(({ available, ...l }) => l), subtotal, deliveryFee, pointsDiscount: 0, total,
      pointsUsed: false, pointsKey: pointsKey(data.phone ?? ""), pointsApplied: true, ...extra
    }
  }
  const [seller1, seller2] = sellers.map(({ id, name }) => ({ id, name }))

  const history = [
    // Días anteriores
    mk({ type: "delivery", name: "María Fernanda Rojas", phone: "0414-5550101", items: [L("gomas-vuelo-58", "39", "Blanco"), L("medias-pack-tricolor", "M", "Blanco")] }, 60 * 50),
    mk({ type: "pickup", name: "José Gregorio Parra", phone: "0424-5550202", items: [L("jean-recto-valencia", "M", "Azul"), L("franela-aguila", "L", "Blanco", 2)], paymentMethod: "zelle", ref: "8812" }, 60 * 30),
    mk({ type: "tienda", source: "vendedor", seller: seller1, name: "Cliente en tienda", items: [L("gorra-nueve-entradas", "Única", "Azul")], paymentMethod: "efectivo" }, 60 * 27),
    // Hoy
    mk({ type: "tienda", source: "caja", name: "Andreína Colmenares", phone: "0416-5550404", items: [L("gomas-running-guaire", "42", "Rojo")], paymentMethod: "efectivo" }, 300),
    mk({ type: "delivery", name: "Carlos Eduardo Pinto", phone: "0414-1234567", items: [L("sueter-capucha-avila", "M", "Gris")], paymentMethod: "binance", ref: "7740" }, 190),
    mk({ type: "tienda", source: "vendedor", seller: seller2, name: "Cliente en tienda", items: [L("short-playero-morrocoy", "M", "Azul")], paymentMethod: "pago-movil", ref: "4410" }, 140),
    mk({ type: "delivery", name: "Wilmer Sánchez", phone: "0426-5550505", items: [L("reloj-digital-cancha", "Única", "Negro")], paymentMethod: "efectivo" }, 110,
      { status: "cancelado", paymentStatus: "pendiente", cancelReason: "El cliente no respondió" })
  ]

  // En curso ahora mismo (para /caja y el seguimiento)
  const live = [
    mk({ type: "delivery", name: "María Fernanda Rojas", phone: "0414-5550101", items: [L("conjunto-deportivo-carabobo", "M", "Azul")], paymentMethod: "pago-movil", ref: "3321" }, 35,
      { status: "listo", times: { preparando: minutesAgo(28), listo: minutesAgo(8) }, paymentStatus: "confirmado", pointsApplied: true }),
    mk({ type: "pickup", name: "José Gregorio Parra", phone: "0424-5550202", items: [L("chemise-bolivar-norte", "M", "Rojo")], paymentMethod: "zelle", ref: "9055" }, 18,
      { status: "preparando", times: { preparando: minutesAgo(10) }, paymentStatus: "pendiente", paidAt: undefined, pointsApplied: false }),
    mk({ type: "tienda", source: "vendedor", seller: seller1, name: "Génesis Urdaneta", items: [L("pantalon-cargo-llanero", "L", "Beige")], paymentMethod: null }, 3,
      { status: "nuevo", times: {}, paymentStatus: "pendiente", paidAt: undefined, paymentMethod: null, pointsApplied: false })
  ]
  writeOrders([...history, ...live])

  saveData(KEYS.points, {
    "04141234567": { count: 10, name: "Carlos Eduardo Pinto", updatedAt: minutesAgo(190) },
    "04145550101": { count: 7, name: "María Fernanda Rojas", updatedAt: minutesAgo(35) },
    "04245550202": { count: 4, name: "José Gregorio Parra", updatedAt: minutesAgo(60 * 30) },
    "04165550404": { count: 5, name: "Andreína Colmenares", updatedAt: minutesAgo(300) }
  })

  saveData(KEYS.reviews, [
    { id: newId("rev"), createdAt: minutesAgo(60 * 70), orderNumber: 1012, stars: 5, text: "Pedí las gomas un martes y me llegaron el mismo día a Prebo. La talla quedó exacta.", name: "María" },
    { id: newId("rev"), createdAt: minutesAgo(60 * 40), orderNumber: 1023, stars: 4, text: "La franela no encogió al lavarla. Le quito una estrella porque no había jean en mi talla.", name: "José" },
    { id: newId("rev"), createdAt: minutesAgo(90), orderNumber: 1036, stars: 5, text: "Pagué con pago móvil y me confirmaron rapidito. Ya voy por cinco puntos.", name: "Andreína" }
  ])

  const p = (id) => readProducts().find(x => x.value === id)
  const mv = (id, size, color, type, delta, note, minutes, store = null) => {
    const prod = p(id)
    return { id: newId("mov"), at: minutesAgo(minutes), productId: id, name: prod.name, sku: prod.sku, size, color, type, delta, note, store, by: "Encargado" }
  }
  saveData(KEYS.movements, [
    mv("gomas-vuelo-58", "40", "Blanco", "entrada", 6, "Reposición", 60 * 48),
    mv("jean-recto-valencia", "L", "Azul", "transferencia", -3, "Hacia Naguanagua", 60 * 22, "sucursal"),
    mv("leggings-tiro-alto-canaima", "M", "Azul", "salida", -1, "Defecto de fábrica", 60 * 8)
  ])
  return true
}
