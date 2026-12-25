// cart.js
// Funciones puras para el carrito (sin DOM).
// Una línea es: { value, size, color, note, quantity }
// El mismo producto con otra talla, color o nota es otra línea.
// Nombres, precios y stock NO se guardan aquí: los calcula api.js (priceLines).

export const MAX_QUANTITY = 20

export const lineKey = (line) =>
  [line.value, line.size ?? "", line.color ?? "", (line.note ?? "").trim()].join("|")

// Agrega una línea; si ya hay una igual, suma la cantidad
export const addToCart = (cart, line) => {
  const newLine = {
    value: line.value,
    size: line.size ?? null,
    color: line.color ?? null,
    note: (line.note ?? "").trim().slice(0, 80),
    quantity: Math.max(1, Math.min(MAX_QUANTITY, Math.floor(line.quantity ?? 1)))
  }
  const key = lineKey(newLine)
  if (!cart.some(l => lineKey(l) === key)) return [...cart, newLine]
  return cart.map(l => lineKey(l) === key
    ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + newLine.quantity) }
    : l)
}

// Cambia la cantidad de una línea en `delta`. Si llega a 0, la quita
export const changeQuantity = (cart, key, delta) =>
  cart
    .map(l => lineKey(l) === key ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + delta) } : l)
    .filter(l => l.quantity > 0)

export const removeFromCart = (cart, key) => cart.filter(l => lineKey(l) !== key)

export const countUnits = (cart) => cart.reduce((acc, l) => acc + l.quantity, 0)

// Cuántas unidades de una variante (producto + talla + color) hay ya en el carrito,
// sumando líneas con notas distintas
export const unitsOfVariant = (cart, value, size, color) =>
  cart.filter(l => l.value === value && l.size === size && l.color === color)
    .reduce((acc, l) => acc + l.quantity, 0)

// Limpia datos no confiables (localStorage): solo productos que existen y no están
// agotados, con talla y color válidos y cantidades enteras
export const sanitizeCart = (raw, findProduct) => {
  if (!Array.isArray(raw)) return []
  return raw.flatMap(line => {
    if (!line || typeof line !== "object") return []
    const product = findProduct(line.value)
    if (!product || product.soldOut) return []
    if (!Number.isInteger(line.quantity) || line.quantity < 1) return []
    if (!product.sizes.includes(line.size) || !product.colors.includes(line.color)) return []
    return [{
      value: product.value,
      size: line.size,
      color: line.color,
      note: typeof line.note === "string" ? line.note.trim().slice(0, 80) : "",
      quantity: Math.min(line.quantity, MAX_QUANTITY)
    }]
  })
}
