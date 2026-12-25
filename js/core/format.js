// format.js
// Formatos compartidos por el sitio y los paneles.

// 8 → "$8.00"
export const formatPrice = (price) => `$${Number(price || 0).toFixed(2)}`

// 10, 980.5 → "Bs 9.805,00"  (rate 0 → "")
export const formatBs = (usd, rate) => {
  if (!rate) return ""
  return "Bs " + (Number(usd) * Number(rate)).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// 42 → "#1042"
export const formatOrderNumber = (number) => `#${String(number).padStart(4, "0")}`

// ISO → "19:42"
export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })

// ISO → "22 dic"
export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short" })

// ISO → "hace 5 min"
export const formatElapsed = (iso, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return "ahora mismo"
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h ${minutes % 60} min`
  const days = Math.floor(hours / 24)
  return days === 1 ? "ayer" : `hace ${days} días`
}

// Escapa texto escrito por el usuario antes de meterlo en una plantilla HTML
export const escapeHTML = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char])

// "S-Negro" ↔ { size, color }
export const variantKey = (size, color) => `${size}-${color}`
export const parseVariant = (key) => {
  const i = key.lastIndexOf("-")
  return { size: key.slice(0, i), color: key.slice(i + 1) }
}
