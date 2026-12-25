// vendedor.js
// App de vendedores en tienda (teléfono): entrar con código, ver catálogo con stock
// por talla y color, escanear etiquetas (cámara si el navegador lo permite, o el SKU a mano),
// armar el pedido del cliente y mandarlo a la caja. La caja lo ve al instante y
// el vendedor ve cuándo se preparó y se cobró.

import {
  getCatalog, findProduct, findBySku, getCategories, stockOf, computeTotals, submitOrder,
  getOrders, statusLabel, getSettings, getPoints, subscribe, seedDemo, isSameDay
} from "../core/api.js"
import { addToCart, changeQuantity, unitsOfVariant, countUnits } from "../core/cart.js"
import { formatPrice as money, formatBs, formatOrderNumber, formatElapsed, escapeHTML as esc } from "../core/format.js"
import { getData, saveData } from "../core/storage.js"
import { initTheme, mountThemeToggle } from "../core/theme.js"
import { $, $$, toast, setupTabs, productArt, swatch, statusBadge, payBadge, pickVariant, mountPinLogin } from "../core/ui.js"
import { sellers, business, pointsCard } from "../data/data.js"

const SESSION_KEY = "rs-seller"
const CART_KEY = "rs-seller-cart"

seedDemo()
initTheme()
mountThemeToggle($("#demo-banner"))

let seller = null
let cart = []
let cat = ""
let tabs = null
let statusMemo = {}   // id → estado+pago, para avisar cambios
const iconOf = (p) => getCategories().find(c => c.id === p.category)?.icon ?? "🛍️"
const saveCart = () => { saveData(`${CART_KEY}-${seller.id}`, cart); renderCounts() }

// ========================
// CATÁLOGO CON STOCK
// ========================

const renderCatalog = () => {
  const q = $("#v-search").value.trim().toLowerCase()
  $("#v-cats").innerHTML = [{ id: "", icon: "🛍️", name: "Todo" }, ...getCategories()].map(c =>
    `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${cat === c.id}">${c.icon} ${esc(c.name)}</button>`).join("")
  const s = getSettings()
  const list = getCatalog().filter(p => (!cat || p.category === cat) && (!q || `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(q)))
  $("#v-list").innerHTML = list.map(p => {
    const bySize = p.sizes.map(sz => ({ sz, n: p.colors.reduce((a, c) => a + stockOf(p, sz, c), 0) }))
    return `<button type="button" class="v-item" data-product="${p.value}" ${p.totalStock ? "" : "aria-disabled=\"true\""}>
        ${productArt(p, iconOf(p), { small: true })}
        <span class="v-item__body">
          <b>${esc(p.name)}</b>
          <small class="muted">${esc(p.brand)} · ${esc(p.sku)} · ${money(p.price)}</small>
          <span class="v-sizes">${bySize.map(({ sz, n }) => `<span class="stock-cell ${n === 0 ? "is-zero" : n <= s.lowStockThreshold ? "is-low" : "is-ok"}">${esc(sz)}<small>·${n}</small></span>`).join("")}</span>
        </span>
      </button>`
  }).join("") || `<p class="muted" style="padding:1rem">Sin resultados.</p>`
}

const addProduct = async (product) => {
  if (!product || product.soldOut) return toast("Producto no disponible", "error")
  if (!product.totalStock) return toast(`${product.name}: sin stock`, "error")
  const pick = await pickVariant(product, { icon: iconOf(product), stockOf, inCart: (s, c) => unitsOfVariant(cart, product.value, s, c) })
  if (!pick) return
  cart = addToCart(cart, { value: product.value, ...pick })
  saveCart()
  toast(`🛒 ${product.name} (${pick.size}, ${pick.color})`, "ok")
}

$("#v-search").addEventListener("input", renderCatalog)
$("#view-catalogo").addEventListener("click", (e) => {
  const c = e.target.closest("[data-cat]")
  if (c) { cat = c.dataset.cat; renderCatalog(); return }
  const p = e.target.closest("[data-product]")
  if (p) addProduct(findProduct(p.dataset.product))
})

// ========================
// ESCANEAR
// ========================

const scan = (code) => {
  const p = findBySku(code)
  const out = $("#v-scan-result")
  if (!p) { out.innerHTML = `<span class="field-error">No hay ningún producto con el código ${esc(code)}.</span>`; return }
  out.innerHTML = `✓ <b>${esc(p.name)}</b> · ${money(p.price)} · ${p.totalStock} en tienda`
  addProduct(p)
}
$("#v-scan-form").addEventListener("submit", (e) => { e.preventDefault(); const code = $("#v-code").value.trim(); if (code) { scan(code); $("#v-code").value = "" } })
$("#v-simulate").addEventListener("click", () => {
  const list = getCatalog().filter(p => p.totalStock)
  const p = list[Math.floor(Math.random() * list.length)]
  $("#v-code").value = p.sku
  setTimeout(() => { $("#v-code").value = ""; scan(p.sku) }, 350)
})

// Cámara con BarcodeDetector (Chrome / Android). Si no existe, solo queda el código a mano
let stream = null
if ("BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia) $("#v-cam-btn").hidden = false
const stopCamera = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; $("#v-camera").hidden = true; $("#v-cam-btn").textContent = "📷 Usar la cámara" }
$("#v-cam-btn").addEventListener("click", async () => {
  if (stream) return stopCamera()
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
    const video = $("#v-video")
    video.srcObject = stream
    await video.play()
    $("#v-camera").hidden = false
    $("#v-cam-btn").textContent = "✕ Cerrar cámara"
    const detector = new window.BarcodeDetector()
    const loop = async () => {
      if (!stream) return
      try {
        const codes = await detector.detect(video)
        if (codes.length) { stopCamera(); scan(codes[0].rawValue); return }
      } catch { /* sigue intentando */ }
      requestAnimationFrame(loop)
    }
    loop()
  } catch { toast("No se pudo abrir la cámara. Escribe el código.", "error"); stopCamera() }
})

// ========================
// CARRITO → CAJA
// ========================

let customer = { name: "", phone: "", notes: "" }
const renderCart = () => {
  const t = computeTotals({ cart, type: "tienda" })
  const pts = getPoints(customer.phone)
  const rate = getSettings().exchangeRate
  $("#view-carrito").innerHTML = `
    <div class="card">
      <div class="section-title"><h2 style="font-size:1.3rem">Pedido del cliente</h2>${t.lines.length ? `<button type="button" class="btn btn--sm btn--ghost" data-empty>Vaciar</button>` : ""}</div>
      <div class="pos-lines">${t.lines.map(l => `
        <div class="pos-line">
          <div><b>${esc(l.name)}</b><br><small class="muted">${esc(l.size)} · ${swatch(l.color)}${l.note ? ` · “${esc(l.note)}”` : ""}</small></div>
          <div style="display:grid;justify-items:end;gap:.3rem"><b>${money(l.lineTotal)}</b>
            <div class="qty" role="group" aria-label="Cantidad de ${esc(l.name)}">
              <button type="button" data-line="${esc(l.key)}" data-d="-1" aria-label="Quitar uno">−</button><output>${l.quantity}</output>
              <button type="button" data-line="${esc(l.key)}" data-d="1" aria-label="Agregar uno" ${unitsOfVariant(cart, l.value, l.size, l.color) >= l.available ? "disabled" : ""}>+</button>
            </div></div>
        </div>`).join("") || `<p class="muted">Agrega productos desde el catálogo o escaneando la etiqueta.</p>`}</div>
      ${t.lines.length ? `
        <div class="totals"><div class="is-total"><span>Total</span><span>${money(t.total)}</span></div>${rate ? `<div class="bs"><span>${formatBs(t.total, rate)}</span></div>` : ""}</div>
        <label class="field"><span>Nombre del cliente (opcional)</span><input id="c-name" value="${esc(customer.name)}" autocomplete="off"></label>
        <label class="field"><span>Teléfono (para sus puntos)</span><input id="c-phone" type="tel" inputmode="tel" value="${esc(customer.phone)}" placeholder="0414-1234567" autocomplete="off"></label>
        ${pts ? `<p class="badge badge--paid">⭐ ${pts.count}/${pts.goal} puntos${pts.count >= pts.goal ? " · tiene su descuento: avisa en caja" : ""}</p>` : ""}
        <label class="field"><span>Nota para la caja</span><input id="c-notes" value="${esc(customer.notes)}" maxlength="300" placeholder="Ej.: quiere envolver para regalo"></label>
        <p class="field-error" id="v-error" role="alert"></p>
        <button type="button" class="btn btn--accent btn--big btn--block" id="v-send" ${t.stockIssues.length ? "disabled" : ""}>Enviar a caja · ${money(t.total)}</button>
        <p class="field-hint">El cliente paga en caja. Los productos quedan apartados del inventario.</p>` : ""}
    </div>`
}
$("#view-carrito").addEventListener("input", (e) => {
  if (e.target.id === "c-name") customer.name = e.target.value
  if (e.target.id === "c-notes") customer.notes = e.target.value
  if (e.target.id === "c-phone") { customer.phone = e.target.value; if (getPoints(customer.phone)) { renderCart(); $("#c-phone").focus() } }
})
$("#view-carrito").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.line) { cart = changeQuantity(cart, b.dataset.line, Number(b.dataset.d)); saveCart(); renderCart() }
  else if (b.dataset.empty !== undefined) { cart = []; saveCart(); renderCart() }
  else if (b.id === "v-send") {
    b.disabled = true; b.textContent = "Enviando…"
    try {
      const order = await submitOrder({ source: "vendedor", sellerId: seller.id, type: "tienda", items: cart, name: customer.name, phone: customer.phone, notes: customer.notes })
      cart = []; customer = { name: "", phone: "", notes: "" }; saveCart()
      toast(`✓ Pedido ${formatOrderNumber(order.number)} enviado a caja`, "ok")
      tabs.select("pedidos")
    } catch (err) { $("#v-error").textContent = err.message; b.disabled = false; b.textContent = "Enviar a caja" }
  }
})

// ========================
// MIS PEDIDOS (en vivo)
// ========================

const myOrders = () => getOrders().filter(o => o.seller?.id === seller.id && isSameDay(o.createdAt)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

const renderOrders = () => {
  const list = myOrders()
  const sold = list.filter(o => o.status !== "cancelado" && o.paymentStatus === "confirmado")
  $("#view-pedidos").innerHTML = `
    <dl class="kpis" style="grid-template-columns:1fr 1fr">
      <div class="kpi kpi--accent"><dt>Vendido hoy</dt><dd>${money(sold.reduce((a, o) => a + o.total, 0))}</dd><small>${sold.length} venta(s) cobradas</small></div>
      <div class="kpi"><dt>En caja</dt><dd>${list.filter(o => o.paymentStatus !== "confirmado" && o.status !== "cancelado").length}</dd><small>por cobrar</small></div>
    </dl>
    ${list.map(o => `<article class="order-card">
        <div class="order-card__head"><b>${formatOrderNumber(o.number)}</b><small class="muted">${formatElapsed(o.createdAt)}</small></div>
        <div class="order-card__meta">${statusBadge(o)} ${payBadge(o)}</div>
        <div>${esc(o.customer.name)}</div>
        <div class="order-card__items">${o.items.map(l => `${l.quantity}× ${esc(l.name)} <span class="muted">· ${esc(l.size)} · ${esc(l.color)}</span>`).join("<br>")}</div>
        <div class="order-card__foot"><span class="order-card__total">${money(o.total)}</span></div>
      </article>`).join("") || `<p class="muted" style="padding:1rem">Hoy todavía no has enviado pedidos.</p>`}`
}

// Aviso cuando la caja cambia un pedido mío
const notifyChanges = () => {
  myOrders().forEach(o => {
    const key = `${o.status}|${o.paymentStatus}`
    const prev = statusMemo[o.id]
    if (prev && prev !== key) {
      const msg = o.paymentStatus === "confirmado" && !prev.endsWith("confirmado") ? `💵 ${formatOrderNumber(o.number)} cobrado`
        : `${formatOrderNumber(o.number)}: ${statusLabel(o.status, o.type)}`
      toast(msg, "ok")
      navigator.vibrate?.(120)
    }
    statusMemo[o.id] = key
  })
}

const renderCounts = () => {
  const n = countUnits(cart)
  $("#v-cart-count").hidden = !n; $("#v-cart-count").textContent = n
  const pending = seller ? myOrders().filter(o => !["entregado", "cancelado"].includes(o.status)).length : 0
  $("#v-orders-count").hidden = !pending; $("#v-orders-count").textContent = pending
}

// ========================
// ARRANQUE
// ========================

let current = "catalogo"
const render = () => {
  renderCounts()
  if (current === "catalogo") renderCatalog()
  if (current === "carrito") renderCart()
  if (current === "pedidos") renderOrders()
}

const start = (user) => {
  seller = user
  sessionStorage.setItem(SESSION_KEY, user.id)
  const saved = getData(`${CART_KEY}-${user.id}`)
  cart = Array.isArray(saved) ? saved : []
  $("#login").hidden = true
  $("#app").hidden = false
  $("#v-hello").textContent = `Hola, ${user.name}`
  myOrders().forEach(o => { statusMemo[o.id] = `${o.status}|${o.paymentStatus}` })
  tabs = setupTabs($(".v-nav"), { storageKey: "rs-seller-tab", onChange: (name) => { current = name; if (name !== "escanear") stopCamera(); render(); window.scrollTo(0, 0) } })
  subscribe((name) => {
    notifyChanges()
    // No redibujar el carrito mientras se escribe el nombre o teléfono
    if (current === "carrito" && document.activeElement?.closest("#view-carrito input")) return renderCounts()
    render()
  })
}

$("#logout").addEventListener("click", () => { sessionStorage.removeItem(SESSION_KEY); location.reload() })

const savedSeller = sellers.find(s => s.id === sessionStorage.getItem(SESSION_KEY))
if (savedSeller) start(savedSeller)
else mountPinLogin($("#login"), {
  title: "Vendedores", subtitle: business.fullName,
  hint: `Demo: ${sellers.map(s => `<b>${esc(s.name)} ${s.code}</b>`).join(" · ")}`,
  check: (code) => sellers.find(s => s.code === code) ?? null,
  onSuccess: start
})
