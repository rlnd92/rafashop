// ui.js
// Piezas de interfaz compartidas por el sitio y los paneles:
// avisos (toast), pestañas accesibles, arte de producto sin foto, muestras de color,
// etiquetas de estado e impresión de tickets.

import { colorHex, business, fulfillmentTypes } from "../data/data.js"
import { escapeHTML as esc, formatPrice, formatOrderNumber, formatTime, formatBs } from "./format.js"
import { statusLabel, priceFor } from "./api.js"
import { garmentSVG, hasGarment } from "./prendas.js"

export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]

// ========================
// TOAST
// ========================

let toastTimer = null
export const toast = (message, kind = "") => {
  let el = $("#toast")
  if (!el) {
    el = document.createElement("div")
    el.id = "toast"
    el.className = "toast"
    el.setAttribute("role", "status")
    el.setAttribute("aria-live", "polite")
    document.body.appendChild(el)
  }
  el.textContent = message
  el.dataset.kind = kind
  el.classList.add("is-visible")
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3200)
}

// ========================
// PESTAÑAS (role="tablist"): flechas, Inicio/Fin y recordar la última
// ========================

export const setupTabs = (tablist, { storageKey = null, onChange = () => {} } = {}) => {
  const tabs = $$('[role="tab"]', tablist)
  const select = (tab, focus = false) => {
    tabs.forEach(t => {
      const on = t === tab
      t.setAttribute("aria-selected", String(on))
      t.tabIndex = on ? 0 : -1
      const panel = document.getElementById(t.getAttribute("aria-controls"))
      if (panel) panel.hidden = !on
    })
    if (focus) tab.focus()
    if (storageKey) try { sessionStorage.setItem(storageKey, tab.id) } catch { /* */ }
    onChange(tab.id.replace(/^tab-/, ""))
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab))
    tab.addEventListener("keydown", (e) => {
      const dir = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, Home: "first", End: "last" }[e.key]
      if (dir === undefined || dir === 0) return
      e.preventDefault()
      const next = dir === "first" ? tabs[0] : dir === "last" ? tabs.at(-1) : tabs[(i + dir + tabs.length) % tabs.length]
      select(next, true)
    })
  })
  let initial = tabs.find(t => t.getAttribute("aria-selected") === "true") ?? tabs[0]
  if (storageKey) try {
    const saved = sessionStorage.getItem(storageKey)
    if (saved && document.getElementById(saved)) initial = document.getElementById(saved)
  } catch { /* */ }
  select(initial)
  return { select: (name) => { const t = document.getElementById(`tab-${name}`); if (t) select(t) } }
}

// ========================
// PRODUCTOS
// ========================

// Foto del producto o, si no hay, la prenda ilustrada en su primer color
export const productArt = (product, icon = "🛍️", { small = false, color = null } = {}) => {
  if (product.image) {
    return `<div class="art${small ? " art--sm" : ""}"><img src="${esc(product.image)}" alt="" loading="lazy"></div>`
  }
  const drawing = hasGarment(product.category)
    ? garmentSVG(product.category, colorHex[color ?? product.colors?.[0]] ?? colorHex.Azul)
    : `<span class="art__icon">${icon}</span>`
  return `<div class="art${small ? " art--sm" : ""}" aria-hidden="true">${drawing}</div>`
}

export const swatch = (color, { label = true } = {}) =>
  `<span class="swatch" style="--sw:${colorHex[color] ?? "#888"}"></span>${label ? esc(color) : ""}`

export const tagBadges = (product) => {
  const out = []
  if (product.isNew) out.push(`<span class="tag tag--new">Nuevo</span>`)
  if (product.onSale) out.push(`<span class="tag tag--sale">-${Math.round((1 - product.price / product.compareAt) * 100)}%</span>`)
  if (product.featured) out.push(`<span class="tag tag--hot">Destacado</span>`)
  return out.join("")
}

// ========================
// PEDIDOS
// ========================

export const methodName = (id) => business.paymentMethods.find(m => m.id === id)?.name ?? "Paga en caja"
export const typeInfo = (type) => fulfillmentTypes[type] ?? { name: type, icon: "" }
export const typeBadge = (type) => `<span class="badge badge--${esc(type)}">${typeInfo(type).icon} ${esc(typeInfo(type).name)}</span>`
export const statusBadge = (order) =>
  `<span class="badge badge--st-${esc(order.status)}">${esc(statusLabel(order.status, order.type))}</span>`
export const payBadge = (order) => order.status === "cancelado" ? `<span class="muted">—</span>`
  : order.paymentStatus === "confirmado"
    ? `<span class="badge badge--paid">✓ ${esc(methodName(order.paymentMethod))}</span>`
    : `<span class="badge badge--pending">🕓 ${esc(methodName(order.paymentMethod))}</span>`
export const sourceLabel = (order) =>
  order.source === "vendedor" ? `Vendedor${order.seller ? " · " + order.seller.name : ""}` : order.source === "caja" ? "Caja" : "Web"

export const itemsSummary = (order) =>
  order.items.map(l => `${l.quantity}× ${esc(l.name)} <span class="muted">(${esc(l.size)} · ${esc(l.color)})</span>`).join("<br>")

// ========================
// TICKET 80 mm (se imprime con window.print)
// ========================

export const ticketHTML = (order, { rate = 0, title = "Comprobante de venta" } = {}) => `
  <div class="ticket">
    <p class="ticket__brand">${esc(business.name)}</p>
    <p class="ticket__small">${esc(business.fullName)}<br>${esc(business.address)}<br>WhatsApp ${esc(business.whatsapp)}</p>
    <p class="ticket__title">${esc(title)}</p>
    <p class="ticket__small">Pedido ${formatOrderNumber(order.number)} · ${new Date(order.createdAt).toLocaleDateString("es-VE")} ${formatTime(order.createdAt)}<br>
      ${esc(typeInfo(order.type).name)} · ${esc(order.customer.name)}${order.customer.phone ? " · " + esc(order.customer.phone) : ""}
      ${order.seller ? `<br>Atendió: ${esc(order.seller.name)}` : ""}</p>
    <table>
      ${order.items.map(l => `<tr><td>${l.quantity}× ${esc(l.name)}<br><small>${esc(l.size)} · ${esc(l.color)} · ${esc(l.sku ?? "")}</small></td><td>${formatPrice(l.lineTotal)}</td></tr>`).join("")}
    </table>
    <table class="ticket__totals">
      <tr><td>Subtotal</td><td>${formatPrice(order.subtotal)}</td></tr>
      ${order.deliveryFee ? `<tr><td>Delivery</td><td>${formatPrice(order.deliveryFee)}</td></tr>` : ""}
      ${order.pointsDiscount ? `<tr><td>Descuento puntos</td><td>−${formatPrice(order.pointsDiscount)}</td></tr>` : ""}
      <tr class="ticket__total"><td>TOTAL</td><td>${formatPrice(order.total)}</td></tr>
      ${rate ? `<tr><td colspan="2" class="ticket__small">${formatBs(order.total, rate)} (tasa ${rate})</td></tr>` : ""}
    </table>
    <p class="ticket__small">Pago: ${esc(methodName(order.paymentMethod))} ${order.paymentStatus === "confirmado" ? "✓ confirmado" : "(pendiente)"}${order.paymentRef ? " · Ref " + esc(order.paymentRef) : ""}</p>
    <p class="ticket__small">Cambios dentro de 7 días con este ticket y la etiqueta puesta.<br>${esc(business.instagram)} · ¡Gracias por tu compra!</p>
    <p class="ticket__small"><b>DEMO · no es un comprobante válido</b></p>
  </div>`

export const printHTML = (html) => {
  let area = $("#print-area")
  if (!area) {
    area = document.createElement("div")
    area.id = "print-area"
    document.body.appendChild(area)
  }
  area.innerHTML = html
  window.print()
}

// ========================
// LOGIN CON CÓDIGO (admin, vendedor, inventario)
// check(code) → usuario o null. Teclado numérico en pantalla + teclado físico
// ========================

// Logo para fondo claro y para fondo azul: el CSS muestra el que toca según el tema
export const logoHTML = (kind) =>
  `<img class="logo-light" src="assets/img/rafashop-${kind}.svg" alt="Rafa Shop, Tu Moda"><img class="logo-dark" src="assets/img/rafashop-${kind}-blanco.svg" alt="Rafa Shop, Tu Moda">`

export const mountPinLogin = (container, { title, subtitle = "", hint = "", length = 4, check, onSuccess }) => {
  let code = ""
  container.innerHTML = `
    <div class="login">
      <form class="login__box" autocomplete="off">
        <div>${logoHTML("logo")}</div>
        <div><h1 style="font-size:1.9rem">${esc(title)}</h1>${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ""}</div>
        <label class="sr-only" for="pin-input">Código</label>
        <input id="pin-input" class="sr-only" inputmode="numeric" maxlength="${length}" autocomplete="one-time-code">
        <div class="pin-display" aria-hidden="true">${"<span></span>".repeat(length)}</div>
        <p class="login__error" role="alert"></p>
        <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "OK"].map(k =>
          `<button type="button" data-k="${k}" aria-label="${k === "⌫" ? "Borrar" : k === "OK" ? "Entrar" : k}">${k}</button>`).join("")}</div>
        ${hint ? `<p class="demo-info">${hint}</p>` : ""}
      </form>
    </div>`
  const box = $(".login__box", container)
  const input = $("#pin-input", container)
  const dots = $$(".pin-display span", container)
  const error = $(".login__error", container)
  const paint = () => dots.forEach((d, i) => d.classList.toggle("on", i < code.length))
  const attempt = () => {
    const user = check(code)
    if (user) return onSuccess(user)
    error.textContent = "Código incorrecto"
    box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake")
    code = ""; input.value = ""; paint()
  }
  const press = (k) => {
    error.textContent = ""
    if (k === "⌫") code = code.slice(0, -1)
    else if (k === "OK") return attempt()
    else if (code.length < length) code += k
    input.value = code
    paint()
    if (code.length === length) setTimeout(attempt, 120)
  }
  box.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) press(b.dataset.k) })
  box.addEventListener("submit", (e) => { e.preventDefault(); attempt() })
  input.addEventListener("input", () => {
    code = input.value.replace(/\D/g, "").slice(0, length); input.value = code; paint(); error.textContent = ""
    if (code.length === length) setTimeout(attempt, 120)
  })
  box.addEventListener("click", () => input.focus({ preventScroll: true }))
  input.focus()
}

// ========================
// SELECTOR DE TALLA / COLOR / CANTIDAD (caja y vendedor)
// Devuelve una promesa con { size, color, quantity, note } o null si se cancela
// inCart(size, color) → unidades de esa variante que ya están en el carrito
// ========================

export const pickVariant = (product, { icon = "🛍️", inCart = () => 0, stockOf }) => new Promise(resolve => {
  const dlg = document.createElement("dialog")
  dlg.className = "modal"
  dlg.setAttribute("aria-labelledby", "vp-title")
  document.body.appendChild(dlg)
  const firstSize = product.sizes.find(s => product.colors.some(c => stockOf(product, s, c) - inCart(s, c) > 0)) ?? product.sizes[0]
  const state = {
    size: firstSize,
    color: product.colors.find(c => stockOf(product, firstSize, c) - inCart(firstSize, c) > 0) ?? product.colors[0],
    qty: 1, note: ""
  }
  let result = null
  const left = (s, c) => stockOf(product, s, c) - inCart(s, c)
  const render = () => {
    const max = Math.max(0, left(state.size, state.color))
    state.qty = Math.max(1, Math.min(state.qty, Math.max(1, max)))
    dlg.innerHTML = `
      <div class="modal__head"><h2 id="vp-title">${esc(product.name)}</h2><button type="button" class="icon-btn" data-x aria-label="Cerrar">✕</button></div>
      <div class="modal__body variant-picker">
        <div style="display:flex;gap:.8rem;align-items:center">${productArt(product, icon, { small: true })}
          <div><b>${formatPrice(priceFor(product, state.size))}</b> · <span class="muted">${esc(product.brand)} · ${esc(product.sku)}</span></div></div>
        <fieldset class="field"><legend>Talla</legend><div class="opts">${product.sizes.map(s => {
          const n = product.colors.reduce((a, c) => a + Math.max(0, left(s, c)), 0)
          return `<button type="button" class="chip" data-s="${esc(s)}" aria-pressed="${s === state.size}" ${n ? "" : "disabled"}>${esc(s)} <small>${n}</small></button>`
        }).join("")}</div></fieldset>
        <fieldset class="field"><legend>Color</legend><div class="opts">${product.colors.map(c => {
          const n = Math.max(0, left(state.size, c))
          return `<button type="button" class="chip" data-c="${esc(c)}" aria-pressed="${c === state.color}" ${n ? "" : "disabled"}>${swatch(c)} <small>${n}</small></button>`
        }).join("")}</div></fieldset>
        <label class="field"><span>Nota (opcional)</span><input data-note maxlength="80" value="${esc(state.note)}"></label>
        <div style="display:flex;gap:.8rem;align-items:center;flex-wrap:wrap">
          <div class="qty" role="group" aria-label="Cantidad">
            <button type="button" data-q="-1" aria-label="Quitar uno" ${state.qty <= 1 ? "disabled" : ""}>−</button>
            <output>${state.qty}</output>
            <button type="button" data-q="1" aria-label="Agregar uno" ${state.qty >= max ? "disabled" : ""}>+</button>
          </div>
          <span class="muted">${max ? `${max} disponible${max === 1 ? "" : "s"}` : "Sin stock en esta combinación"}</span>
        </div>
      </div>
      <div class="modal__foot">
        <button type="button" class="btn" data-x>Cancelar</button>
        <button type="button" class="btn btn--accent" data-ok ${max ? "" : "disabled"}>Agregar · ${formatPrice(priceFor(product, state.size) * state.qty)}</button>
      </div>`
  }
  dlg.addEventListener("click", (e) => {
    const note = $("[data-note]", dlg); if (note) state.note = note.value
    if (e.target === dlg || e.target.closest("[data-x]")) return dlg.close()
    const s = e.target.closest("[data-s]"), c = e.target.closest("[data-c]"), q = e.target.closest("[data-q]")
    if (s) {
      state.size = s.dataset.s
      if (left(state.size, state.color) <= 0) state.color = product.colors.find(x => left(state.size, x) > 0) ?? state.color
      render(); $(`[data-s="${CSS.escape(state.size)}"]`, dlg)?.focus()
    } else if (c) { state.color = c.dataset.c; render(); $(`[data-c="${CSS.escape(state.color)}"]`, dlg)?.focus() }
    else if (q) { state.qty += Number(q.dataset.q); render(); $(`[data-q="${q.dataset.q}"]`, dlg)?.focus() }
    else if (e.target.closest("[data-ok]")) { result = { size: state.size, color: state.color, quantity: state.qty, note: state.note }; dlg.close() }
  })
  dlg.addEventListener("close", () => { dlg.remove(); resolve(result) })
  render()
  dlg.showModal()
})
