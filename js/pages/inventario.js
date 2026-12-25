// inventario.js
// Gestión de inventario: stock por producto (talla × color), entradas y salidas
// con nota (reposición, daño, ajuste de conteo), alertas de stock bajo y
// transferencias entre tiendas. Cada cambio queda en el historial de movimientos.
// Entra con el código del encargado.

import {
  getProducts, findProduct, getCategories, stockOf, updateStock, transferStock, getLowStockProducts,
  getMovements, MOVEMENT_TYPES, getSettings, subscribe, seedDemo
} from "../core/api.js"
import { formatPrice as money, formatTime, formatDate, escapeHTML as esc } from "../core/format.js"
import { initTheme, mountThemeToggle } from "../core/theme.js"
import { $, $$, toast, setupTabs, productArt, swatch, mountPinLogin } from "../core/ui.js"
import { ADMIN_PIN, stores } from "../data/data.js"

const SESSION_KEY = "rs-admin-ok"

seedDemo()
initTheme()
mountThemeToggle($("#demo-banner"))

let current = "stock"
let tabs = null
const iconOf = (p) => getCategories().find(c => c.id === p.category)?.icon ?? "🛍️"
const cls = (n, t) => n === 0 ? "is-zero" : n <= t ? "is-low" : "is-ok"
const when = (iso) => `${formatDate(iso)} ${formatTime(iso)}`
const deltaHTML = (d) => `<span class="movement-delta ${d >= 0 ? "is-plus" : "is-minus"}">${d > 0 ? "+" : ""}${d}</span>`

const renderHeader = () => {
  const products = getProducts()
  const low = getLowStockProducts()
  $("#stat-units").textContent = products.reduce((a, p) => a + p.totalStock, 0)
  $("#stat-zero").textContent = low.filter(v => v.qty === 0).length
  $("#stat-low").textContent = low.filter(v => v.qty > 0).length
  $("#badge-low").hidden = !low.length; $("#badge-low").textContent = low.length
}

// ========================
// STOCK
// ========================

const stockFilter = { q: "", category: "", onlyLow: false }
const renderStock = () => {
  const t = getSettings().lowStockThreshold
  const q = stockFilter.q.toLowerCase()
  const list = getProducts().filter(p =>
    (!stockFilter.category || p.category === stockFilter.category) &&
    (!q || `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(q)) &&
    (!stockFilter.onlyLow || p.sizes.some(s => p.colors.some(c => stockOf(p, s, c) <= t))))
  const focused = document.activeElement?.id
  $("#view-stock").innerHTML = `
    <div class="toolbar-row">
      <label class="field field--grow"><span>Buscar</span><input type="search" id="st-q" value="${esc(stockFilter.q)}" placeholder="Nombre, marca o SKU"></label>
      <label class="field"><span>Categoría</span><select id="st-cat"><option value="">Todas</option>${getCategories().map(c => `<option value="${c.id}" ${c.id === stockFilter.category ? "selected" : ""}>${c.icon} ${esc(c.name)}</option>`).join("")}</select></label>
      <label class="check" style="min-height:44px"><input type="checkbox" id="st-low" ${stockFilter.onlyLow ? "checked" : ""}> Solo con stock bajo</label>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Producto</th><th>Stock por talla y color</th><th class="num">Total</th><th class="num">Valor</th></tr></thead>
      <tbody>${list.map(p => `<tr class="${p.soldOut ? "row-muted" : ""}">
        <td><div class="cell-product">${productArt(p, iconOf(p), { small: true })}<div><b>${esc(p.name)}</b><small>${esc(p.brand)} · ${esc(p.sku)}${p.soldOut ? " · ⛔ agotado" : ""}</small></div></div></td>
        <td><table class="stock-grid"><thead><tr><th></th>${p.colors.map(c => `<th title="${esc(c)}">${swatch(c, { label: false })}<span class="sr-only">${esc(c)}</span></th>`).join("")}</tr></thead>
          <tbody>${p.sizes.map(s => `<tr><th>${esc(s)}</th>${p.colors.map(c => { const n = stockOf(p, s, c); return `<td><span class="stock-cell ${cls(n, t)}">${n}</span></td>` }).join("")}</tr>`).join("")}</tbody></table></td>
        <td class="num"><b>${p.totalStock}</b></td>
        <td class="num">${money(p.totalStock * p.price)}</td></tr>`).join("") || `<tr><td colspan="4" class="muted" style="text-align:center;padding:2rem">Sin resultados.</td></tr>`}</tbody>
    </table></div>`
  if (focused) document.getElementById(focused)?.focus()
}
$("#view-stock").addEventListener("input", (e) => { if (e.target.id === "st-q") { stockFilter.q = e.target.value; renderStock() } })
$("#view-stock").addEventListener("change", (e) => {
  if (e.target.id === "st-cat") stockFilter.category = e.target.value
  if (e.target.id === "st-low") stockFilter.onlyLow = e.target.checked
  renderStock()
})

// ========================
// FORMULARIO DE MOVIMIENTO (compartido por Entradas/salidas y Transferencias)
// ========================

const forms = {
  movimientos: { product: "", size: "", color: "", type: "entrada", qty: 1, note: "" },
  transferencias: { product: "", size: "", color: "", direction: "to", store: "centro", qty: 1, note: "" }
}

const variantFields = (f, prefix) => {
  const products = getProducts()
  if (!products.some(p => p.value === f.product)) f.product = products[0]?.value ?? ""
  const p = findProduct(f.product)
  if (!p) return ""
  if (!p.sizes.includes(f.size)) f.size = p.sizes[0]
  if (!p.colors.includes(f.color)) f.color = p.colors[0]
  return `
    <label class="field field--grow"><span>Producto</span><select data-f="product" id="${prefix}-product">${products.map(x => `<option value="${x.value}" ${x.value === f.product ? "selected" : ""}>${esc(x.name)} · ${esc(x.sku)}</option>`).join("")}</select></label>
    <label class="field"><span>Talla</span><select data-f="size" id="${prefix}-size">${p.sizes.map(s => `<option ${s === f.size ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
    <label class="field"><span>Color</span><select data-f="color" id="${prefix}-color">${p.colors.map(c => `<option ${c === f.color ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
    <p class="field" style="min-width:7rem"><span>Hay ahora</span><b class="stock-cell ${cls(stockOf(p, f.size, f.color), getSettings().lowStockThreshold)}" style="font-size:1.2rem">${stockOf(p, f.size, f.color)}</b></p>`
}

const bindForm = (view, key, render) => {
  $(`#view-${view}`).addEventListener("change", (e) => {
    const k = e.target.dataset.f
    if (!k) return
    forms[key][k] = e.target.type === "number" ? Number(e.target.value) : e.target.value
    if (["product", "size", "color", "direction", "type"].includes(k)) { render(); document.getElementById(e.target.id)?.focus() }
  })
  $(`#view-${view}`).addEventListener("input", (e) => {
    const k = e.target.dataset.f
    if (k === "note" || k === "qty") forms[key][k] = k === "qty" ? Number(e.target.value) : e.target.value
  })
}

// ========================
// ENTRADAS / SALIDAS
// ========================

const movFilter = { type: "" }
const renderMovimientos = () => {
  const f = forms.movimientos
  const list = getMovements().filter(m => !movFilter.type || m.type === movFilter.type).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 150)
  $("#view-movimientos").innerHTML = `
    <form class="card" id="mov-form">
      <h2 style="font-size:1.2rem">Registrar movimiento</h2>
      <div class="toolbar-row">${variantFields(f, "mv")}</div>
      <div class="toolbar-row">
        <label class="field"><span>Tipo</span><select data-f="type" id="mv-type">
          <option value="entrada" ${f.type === "entrada" ? "selected" : ""}>📥 Entrada / reposición (+)</option>
          <option value="salida" ${f.type === "salida" ? "selected" : ""}>📤 Salida: daño, regalo, uso (−)</option>
          <option value="ajuste" ${f.type === "ajuste" ? "selected" : ""}>✏️ Ajuste: fijar el conteo real (=)</option>
        </select></label>
        <label class="field" style="min-width:7rem"><span>${f.type === "ajuste" ? "Conteo real" : "Cantidad"}</span><input data-f="qty" type="number" min="${f.type === "ajuste" ? 0 : 1}" step="1" value="${f.qty}" required></label>
        <label class="field field--grow"><span>Nota</span><input data-f="note" maxlength="120" value="${esc(f.note)}" placeholder="Ej.: factura proveedor 0045"></label>
        <button class="btn btn--accent" type="submit">Guardar</button>
      </div>
    </form>
    <div class="section-title"><h2>Historial</h2>
      <label class="field"><span>Tipo</span><select id="mov-filter"><option value="">Todos</option>${Object.entries(MOVEMENT_TYPES).map(([k, v]) => `<option value="${k}" ${k === movFilter.type ? "selected" : ""}>${v.icon} ${esc(v.name)}</option>`).join("")}</select></label></div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Talla</th><th>Color</th><th class="num">Cambio</th><th>Nota</th><th>Quién</th></tr></thead>
      <tbody>${list.map(m => `<tr><td>${when(m.at)}</td><td>${MOVEMENT_TYPES[m.type]?.icon ?? ""} ${esc(MOVEMENT_TYPES[m.type]?.name ?? m.type)}</td>
        <td>${esc(m.name)}<br><small class="muted">${esc(m.sku ?? "")}</small></td><td>${esc(m.size ?? "—")}</td><td>${m.color ? swatch(m.color) : "—"}</td>
        <td class="num">${deltaHTML(m.delta)}</td><td>${esc(m.note)}</td><td>${esc(m.by || "—")}</td></tr>`).join("") || `<tr><td colspan="8" class="muted" style="text-align:center;padding:2rem">Sin movimientos.</td></tr>`}</tbody>
    </table></div>`
}
bindForm("movimientos", "movimientos", renderMovimientos)
$("#view-movimientos").addEventListener("change", (e) => { if (e.target.id === "mov-filter") { movFilter.type = e.target.value; renderMovimientos() } })
$("#view-movimientos").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = forms.movimientos
  const p = findProduct(f.product)
  const qty = Math.max(0, Math.floor(f.qty || 0))
  const before = stockOf(p, f.size, f.color)
  const delta = f.type === "entrada" ? qty : f.type === "salida" ? -qty : qty - before
  if (f.type !== "ajuste" && !qty) return toast("La cantidad debe ser mayor que 0", "error")
  if (f.type === "salida" && qty > before) return toast(`Solo hay ${before} en esa talla y color`, "error")
  if (!delta) return toast("El conteo es igual al stock actual: no hay nada que ajustar", "error")
  const after = updateStock(f.product, f.size, f.color, delta, { type: f.type, note: f.note, by: "Encargado" })
  toast(`✓ ${p.name} ${f.size} ${f.color}: ${before} → ${after}`, "ok")
  f.note = ""; f.qty = 1
  render()
})

// ========================
// ALERTAS
// ========================

const renderAlertas = () => {
  const t = getSettings().lowStockThreshold
  const low = getLowStockProducts()
  $("#view-alertas").innerHTML = `
    <div class="section-title"><h2>Stock bajo (≤ ${t}) y agotados por talla/color</h2><p class="muted">El umbral se cambia en /admin → Ajustes.</p></div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Producto</th><th>Talla</th><th>Color</th><th class="num">Quedan</th><th class="num">Reponer</th></tr></thead>
      <tbody>${low.map(v => `<tr>
        <td><div class="cell-product">${productArt(v.product, iconOf(v.product), { small: true })}<div><b>${esc(v.product.name)}</b><small>${esc(v.product.brand)} · ${esc(v.product.sku)}</small></div></div></td>
        <td>${esc(v.size)}</td><td>${swatch(v.color)}</td>
        <td class="num"><span class="stock-cell ${cls(v.qty, t)}">${v.qty}</span></td>
        <td><div class="actions">${[3, 6, 12].map(n => `<button type="button" class="btn btn--sm" data-restock="${n}" data-p="${v.product.value}" data-s="${esc(v.size)}" data-c="${esc(v.color)}">+${n}</button>`).join("")}</div></td></tr>`).join("")
        || `<tr><td colspan="5" class="muted" style="text-align:center;padding:2rem">✓ No hay alertas de stock.</td></tr>`}</tbody>
    </table></div>`
}
$("#view-alertas").addEventListener("click", (e) => {
  const b = e.target.closest("[data-restock]"); if (!b) return
  const after = updateStock(b.dataset.p, b.dataset.s, b.dataset.c, Number(b.dataset.restock), { type: "entrada", note: "Reposición rápida (alertas)", by: "Encargado" })
  toast(`✓ Repuesto: ahora hay ${after}`, "ok")
  render()
})

// ========================
// TRANSFERENCIAS
// ========================

const renderTransferencias = () => {
  const f = forms.transferencias
  const others = stores.filter(s => s.id !== "principal")
  const list = getMovements().filter(m => m.type === "transferencia").sort((a, b) => b.at.localeCompare(a.at))
  $("#view-transferencias").innerHTML = `
    <form class="card" id="tr-form">
      <h2 style="font-size:1.2rem">Nueva transferencia</h2>
      <p class="muted">El stock de esta demo es el de la <b>${esc(stores[0].name)}</b>. Enviar resta; recibir suma.</p>
      <div class="toolbar-row">${variantFields(f, "tr")}</div>
      <div class="toolbar-row">
        <label class="field"><span>Movimiento</span><select data-f="direction" id="tr-direction">
          <option value="to" ${f.direction === "to" ? "selected" : ""}>📤 Enviar a…</option>
          <option value="from" ${f.direction === "from" ? "selected" : ""}>📥 Recibir de…</option></select></label>
        <label class="field"><span>Tienda</span><select data-f="store" id="tr-store">${others.map(s => `<option value="${s.id}" ${s.id === f.store ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
        <label class="field" style="min-width:7rem"><span>Cantidad</span><input data-f="qty" type="number" min="1" step="1" value="${f.qty}" required></label>
        <label class="field field--grow"><span>Nota</span><input data-f="note" maxlength="120" value="${esc(f.note)}" placeholder="Ej.: lo pidió un cliente en Naguanagua"></label>
        <button class="btn btn--accent" type="submit">Transferir</button>
      </div>
    </form>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Fecha</th><th>Producto</th><th>Talla</th><th>Color</th><th class="num">Cambio</th><th>Detalle</th></tr></thead>
      <tbody>${list.map(m => `<tr><td>${when(m.at)}</td><td>${esc(m.name)}</td><td>${esc(m.size)}</td><td>${swatch(m.color)}</td><td class="num">${deltaHTML(m.delta)}</td><td>${esc(m.note)}</td></tr>`).join("")
        || `<tr><td colspan="6" class="muted" style="text-align:center;padding:2rem">Sin transferencias.</td></tr>`}</tbody>
    </table></div>`
}
bindForm("transferencias", "transferencias", renderTransferencias)
$("#view-transferencias").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = forms.transferencias
  try {
    transferStock(f.product, f.size, f.color, f.qty, { [f.direction]: f.store, note: f.note, by: "Encargado" })
    toast("✓ Transferencia registrada", "ok")
    f.note = ""; f.qty = 1
    render()
  } catch (err) { toast(err.message, "error") }
})

// ========================
// ARRANQUE
// ========================

const VIEWS = { stock: renderStock, movimientos: renderMovimientos, alertas: renderAlertas, transferencias: renderTransferencias }
function render() { renderHeader(); VIEWS[current]?.() }

const start = () => {
  $("#login").hidden = true
  $("#app").hidden = false
  tabs = setupTabs($(".panel-tabs"), { storageKey: "rs-inv-tab", onChange: (name) => { current = name; render() } })
  subscribe(() => {
    // No pisar un formulario a medio llenar
    if (document.activeElement?.closest("form")) return renderHeader()
    render()
  })
}
$("#logout").addEventListener("click", () => { sessionStorage.removeItem(SESSION_KEY); location.reload() })

if (sessionStorage.getItem(SESSION_KEY)) start()
else mountPinLogin($("#login"), {
  title: "Inventario", subtitle: "Código del encargado", hint: "Demo: el código es <b>0000</b>",
  check: (code) => code === ADMIN_PIN ? { ok: true } : null,
  onSuccess: () => { sessionStorage.setItem(SESSION_KEY, "1"); start() }
})
