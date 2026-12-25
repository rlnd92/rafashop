// admin.js
// Panel del encargado (/admin): resumen del día, catálogo (productos y categorías:
// agregar, editar, eliminar, precios, agotados, destacados), inventario por talla y color,
// pedidos con filtros, clientes con puntos e historial, reseñas y ajustes
// (delivery, tasa BCV, horario, datos de pago, promociones, pausar pedidos, datos de demo).
// Todo se guarda con api.js; las otras pestañas abiertas se actualizan solas.

import {
  getSettings, updateSettings, isStoreOpen, getProducts, findProduct, addProduct, updateProduct, deleteProduct,
  setSoldOut, toggleTag, getCategories, getSections, getGenders, addCategory, updateCategory, deleteCategory, moveCategory,
  getLowStockProducts, stockOf, totalStock, getOrders, getOrder, advanceOrder, revertOrder, cancelOrder, confirmPayment,
  ORDER_FLOW, statusLabel, getCustomers, addPoints, getReviews, getDaySummary, subscribe, seedDemo, isSameDay
} from "../core/api.js"
import { formatPrice as money, formatOrderNumber, formatTime, formatDate, formatElapsed, formatBs, escapeHTML as esc, variantKey } from "../core/format.js"
import { initTheme, mountThemeToggle } from "../core/theme.js"
import {
  $, $$, toast, setupTabs, productArt, swatch, typeBadge, statusBadge, payBadge, sourceLabel, itemsSummary,
  methodName, ticketHTML, printHTML, mountPinLogin
} from "../core/ui.js"
import { ADMIN_PIN, business, pointsCard, fulfillmentTypes, colors as COLOR_LIST, colorHex, sizes as APPAREL, shoeSizes, kidSizes, kidShoeSizes, ONE_SIZE, DAY_NAMES } from "../data/data.js"

const SESSION_KEY = "rs-admin-ok"
const TAB_KEY = "rs-admin-tab"

seedDemo()
initTheme()
mountThemeToggle($("#demo-banner"))

let current = "resumen"
const iconOf = (p) => getCategories().find(c => c.id === p.category)?.icon ?? "🛍️"
const catName = (id) => getCategories().find(c => c.id === id)?.name ?? "—"
const sectionName = (id) => getSections().find(s => s.id === id)?.name ?? "Otros"
const genderName = (id) => getGenders().find(g => g.id === id)?.name ?? "Unisex"
const GENDER_OPTIONS = () => [...getGenders(), { id: "unisex", name: "Unisex" }]
// <select> de categorías agrupado por sección (Torso › Franelas, Camisas…)
const categoryOptions = (selected, cats = getCategories()) => getSections().map(sec => {
  const list = cats.filter(c => c.section === sec.id)
  return list.length ? `<optgroup label="${sec.icon} ${esc(sec.name)}">${list.map(c =>
    `<option value="${c.id}" ${c.id === selected ? "selected" : ""}>${c.icon} ${esc(c.name)}</option>`).join("")}</optgroup>` : ""
}).join("")
const sectionOptions = (selected) => getSections().map(sec =>
  `<option value="${sec.id}" ${sec.id === selected ? "selected" : ""}>${sec.icon} ${esc(sec.name)}</option>`).join("")
const stockClass = (n, threshold) => n === 0 ? "is-zero" : n <= threshold ? "is-low" : "is-ok"

// ========================
// LOGIN
// ========================

const start = () => {
  $("#login").hidden = true
  $("#app").hidden = false
  setupTabs($(".panel-tabs"), { storageKey: TAB_KEY, onChange: (name) => { current = name; render() } })
}
$("#logout").addEventListener("click", () => { sessionStorage.removeItem(SESSION_KEY); location.reload() })

// ========================
// CABECERA
// ========================

const renderHeader = () => {
  const s = getSettings()
  const sum = getDaySummary()
  const active = getOrders().filter(o => !["entregado", "cancelado"].includes(o.status)).length
  const low = getLowStockProducts().length
  $("#stat-sales").textContent = money(sum.sales)
  $("#stat-active").textContent = active
  $("#stat-low").textContent = low
  $("#badge-low").hidden = !low; $("#badge-low").textContent = low
  const fresh = getOrders().filter(o => o.status === "nuevo").length
  $("#badge-orders").hidden = !fresh; $("#badge-orders").textContent = fresh
  const st = isStoreOpen(s)
  $("#store-status").textContent = s.ordersOpen ? st.label : "⏸ Pedidos online en pausa"
  $("#store-status").classList.toggle("is-open", st.open && s.ordersOpen)
}

// ========================
// RESUMEN
// ========================

const bars = (rows, { valueLabel = (r) => money(r.value) } = {}) => {
  const max = Math.max(1, ...rows.map(r => r.value))
  return `<div class="bars">${rows.map(r => `
    <div class="bar"><span>${r.label}</span><div class="bar__track"><div class="bar__fill" style="width:${(r.value / max) * 100}%;${r.color ? `background:${r.color}` : ""}"></div></div><b>${valueLabel(r)}</b></div>`).join("")}</div>`
}

const renderResumen = () => {
  const s = getSettings()
  const sum = getDaySummary()
  const yesterday = getDaySummary(new Date(Date.now() - 864e5))
  const delta = yesterday.sales ? Math.round((sum.sales / yesterday.sales - 1) * 100) : null
  const low = getLowStockProducts()
  const recent = getOrders().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)
  $("#view-resumen").innerHTML = `
    <div class="section-title"><h2>Hoy · ${new Date().toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" })}</h2>
      <label class="switch"><input type="checkbox" id="quick-pause" ${s.ordersOpen ? "checked" : ""}> Pedidos online ${s.ordersOpen ? "activos" : "en pausa"}</label></div>
    <dl class="kpis">
      <div class="kpi kpi--accent"><dt>Ventas cobradas</dt><dd>${money(sum.sales)}</dd><small>${delta === null ? "—" : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}% vs. ayer`}${s.exchangeRate ? ` · ${formatBs(sum.sales, s.exchangeRate)}` : ""}</small></div>
      <div class="kpi"><dt>Pedidos</dt><dd>${sum.valid.length}</dd><small>Web ${sum.bySource.web} · Vendedor ${sum.bySource.vendedor} · Caja ${sum.bySource.caja}</small></div>
      <div class="kpi"><dt>Productos vendidos</dt><dd>${sum.units}</dd><small>unidades</small></div>
      <div class="kpi"><dt>Ticket promedio</dt><dd>${money(sum.avgTicket)}</dd><small>${sum.paid.length} cobrados</small></div>
      <div class="kpi"><dt>Por cobrar</dt><dd>${money(sum.pending)}</dd><small>${sum.cancelled} anulado(s)</small></div>
    </dl>
    <div class="grid-2">
      <div class="card"><h3>Ventas por forma de pago</h3>
        ${bars(Object.values(sum.byMethod).map(m => ({ label: `${m.icon} ${esc(m.name)}`, value: m.total })))}
      </div>
      <div class="card"><h3>Lo más vendido hoy</h3>
        ${sum.topProducts.length ? bars(sum.topProducts.map(p => ({ label: esc(p.name), value: p.units, color: "var(--hot)" })), { valueLabel: (r) => `${r.value} u` }) : `<p class="muted">Aún no hay ventas hoy.</p>`}
      </div>
    </div>
    <div class="grid-2 grid-2--wide">
      <div class="card"><div class="section-title"><h3>Últimos pedidos</h3><button type="button" class="btn btn--sm" data-goto="pedidos">Ver todos</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Cliente</th><th>Tipo</th><th class="num">Total</th><th>Estado</th></tr></thead>
        <tbody>${recent.map(o => `<tr><td><button type="button" class="link-btn" data-order="${o.id}">${formatOrderNumber(o.number)}</button><br><small class="muted">${formatElapsed(o.createdAt)}</small></td>
          <td>${esc(o.customer.name)}</td><td>${typeBadge(o.type)}</td><td class="num">${money(o.total)}</td><td>${statusBadge(o)}</td></tr>`).join("")}</tbody></table></div>
      </div>
      <div class="card ${low.length ? "card--warn" : ""}"><div class="section-title"><h3>⚠ Stock bajo (${low.length})</h3><button type="button" class="btn btn--sm" data-goto="inventario">Inventario</button></div>
        ${low.length ? `<ul style="list-style:none;padding:0;display:grid;gap:.4rem">${low.slice(0, 8).map(v => `
          <li style="display:flex;justify-content:space-between;gap:.5rem"><span>${esc(v.product.name)} <span class="muted">· ${esc(v.size)} · ${esc(v.color)}</span></span>
          <span class="stock-cell ${stockClass(v.qty, s.lowStockThreshold)}">${v.qty}</span></li>`).join("")}</ul>
          ${low.length > 8 ? `<p class="muted">y ${low.length - 8} más…</p>` : ""}` : `<p class="muted">Todo en orden ✓</p>`}
      </div>
    </div>`
}

// ========================
// CATÁLOGO
// ========================

const catFilter = { q: "", category: "", gender: "", state: "" }

const renderCatalogo = () => {
  const s = getSettings()
  const cats = getCategories()
  const q = catFilter.q.toLowerCase()
  const products = getProducts().filter(p =>
    (!catFilter.category || p.category === catFilter.category) &&
    (!catFilter.gender || p.gender === catFilter.gender) &&
    (!q || `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(q)) &&
    (!catFilter.state || (catFilter.state === "agotado" ? p.soldOut : catFilter.state === "sinstock" ? p.totalStock === 0 : p.tags.includes(catFilter.state))))
  const scrollY = window.scrollY
  const focused = document.activeElement?.id
  $("#view-catalogo").innerHTML = `
    <div class="section-title"><h2>Productos (${getProducts().length})</h2>
      <button type="button" class="btn btn--accent" data-new-product>+ Nuevo producto</button></div>
    <div class="toolbar-row">
      <label class="field field--grow"><span>Buscar</span><input id="cat-q" type="search" value="${esc(catFilter.q)}" placeholder="Nombre, marca o SKU"></label>
      <label class="field"><span>Categoría</span><select id="cat-cat"><option value="">Todas</option>${categoryOptions(catFilter.category, cats)}</select></label>
      <label class="field"><span>Para</span><select id="cat-gender"><option value="">Todos</option>${GENDER_OPTIONS().map(g => `<option value="${g.id}" ${g.id === catFilter.gender ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Mostrar</span><select id="cat-state">
        ${[["", "Todos"], ["destacado", "⭐ Destacados"], ["recomendado", "👍 Recomendados"], ["oferta", "🔥 En oferta"], ["nuevo", "✨ Nuevos"], ["agotado", "⛔ Marcados agotados"], ["sinstock", "📭 Sin stock"]]
          .map(([v, l]) => `<option value="${v}" ${v === catFilter.state ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Producto</th><th>Categoría</th><th>Precio ($)</th><th class="num">Stock</th><th>Tallas / colores</th><th>Destacado</th><th>Recom.</th><th>Agotado</th><th class="num">Acciones</th></tr></thead>
      <tbody>${products.map(p => {
        const lows = p.sizes.flatMap(sz => p.colors.map(c => stockOf(p, sz, c))).filter(n => n <= s.lowStockThreshold).length
        return `<tr class="${p.soldOut ? "row-muted" : ""}">
          <td><div class="cell-product">${productArt(p, iconOf(p), { small: true })}<div><b>${esc(p.name)}</b><small>${esc(p.brand)} · ${esc(p.sku)}</small></div></div></td>
          <td>${esc(catName(p.category))}<br><small class="muted">${esc(sectionName(p.section))} · ${esc(genderName(p.gender))}</small></td>
          <td><input class="input price-input" type="number" min="0.5" step="0.5" value="${p.price}" data-price="${p.value}" aria-label="Precio de ${esc(p.name)}" style="width:6.5rem;min-height:36px">
            ${p.onSale ? `<br><small class="muted">antes <s>${money(p.compareAt)}</s>${p.offerSizes.length ? ` · solo ${esc(p.offerSizes.join(", "))}` : ""}</small>` : ""}</td>
          <td class="num"><span class="stock-cell ${stockClass(p.totalStock, s.lowStockThreshold)}">${p.totalStock}</span>${lows ? `<br><small class="muted">${lows} bajo</small>` : ""}</td>
          <td><small>${esc(p.sizes.join(" · "))}</small><br>${p.colors.map(c => swatch(c, { label: false })).join("")}</td>
          <td><button type="button" class="chip" data-tag="destacado" data-id="${p.value}" aria-pressed="${p.featured}" aria-label="Destacado">⭐</button></td>
          <td><button type="button" class="chip" data-tag="recomendado" data-id="${p.value}" aria-pressed="${p.recommended}" aria-label="Recomendado">👍</button></td>
          <td><label class="switch"><input type="checkbox" data-soldout="${p.value}" ${p.soldOut ? "checked" : ""} aria-label="Marcar ${esc(p.name)} como agotado"></label></td>
          <td><div class="actions"><button type="button" class="btn btn--sm" data-edit="${p.value}">Editar</button>
            <button type="button" class="btn btn--sm btn--danger" data-delete="${p.value}" aria-label="Eliminar ${esc(p.name)}">🗑</button></div></td>
        </tr>`
      }).join("") || `<tr><td colspan="9" class="muted" style="text-align:center;padding:2rem">Sin productos con esos filtros.</td></tr>`}</tbody>
    </table></div>

    <div class="card">
      <div class="section-title"><h3>Categorías</h3></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Ícono</th><th>Nombre</th><th>Sección</th><th class="num">Productos</th><th class="num">Orden / acciones</th></tr></thead>
        <tbody>${cats.map((c, i) => `<tr>
          <td><input class="input" value="${esc(c.icon)}" maxlength="4" data-cat-icon="${c.id}" aria-label="Ícono de ${esc(c.name)}" style="width:4rem;min-height:36px;text-align:center"></td>
          <td><input class="input" value="${esc(c.name)}" maxlength="40" data-cat-name="${c.id}" aria-label="Nombre de la categoría" style="min-height:36px"></td>
          <td><select class="input" data-cat-section="${c.id}" aria-label="Sección de ${esc(c.name)}" style="min-height:36px">${sectionOptions(c.section)}</select></td>
          <td class="num">${getProducts().filter(p => p.category === c.id).length}</td>
          <td><div class="actions">
            <button type="button" class="btn btn--sm" data-cat-move="-1" data-cat="${c.id}" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
            <button type="button" class="btn btn--sm" data-cat-move="1" data-cat="${c.id}" ${i === cats.length - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
            <button type="button" class="btn btn--sm btn--danger" data-cat-delete="${c.id}" aria-label="Borrar ${esc(c.name)}">🗑</button></div></td></tr>`).join("")}</tbody></table></div>
      <form class="toolbar-row" id="cat-add">
        <label class="field" style="min-width:5rem;flex:0"><span>Ícono</span><input name="icon" maxlength="4" placeholder="🏷️" style="width:5rem"></label>
        <label class="field field--grow"><span>Nueva categoría</span><input name="name" maxlength="40" placeholder="Ej.: Lentes de sol" required></label>
        <label class="field"><span>Sección</span><select name="section">${sectionOptions("accesorios")}</select></label>
        <button class="btn btn--accent" type="submit">Agregar categoría</button>
      </form>
    </div>`
  if (focused) { const el = document.getElementById(focused); el?.focus(); if (el?.setSelectionRange && el.type === "search") el.setSelectionRange(el.value.length, el.value.length) }
  window.scrollTo(0, scrollY)
}

$("#view-catalogo").addEventListener("input", (e) => {
  if (e.target.id === "cat-q") { catFilter.q = e.target.value; renderCatalogo() }
})
$("#view-catalogo").addEventListener("change", (e) => {
  const t = e.target
  try {
    if (t.id === "cat-cat") { catFilter.category = t.value; renderCatalogo() }
    else if (t.id === "cat-state") { catFilter.state = t.value; renderCatalogo() }
    else if (t.id === "cat-gender") { catFilter.gender = t.value; renderCatalogo() }
    else if (t.dataset.catSection) {
      updateCategory(t.dataset.catSection, { section: t.value })
      toast(`${catName(t.dataset.catSection)} ahora está en ${sectionName(t.value)}`, "ok"); refresh()
    }
    else if (t.dataset.price) {
      const p = updateProduct(t.dataset.price, { price: Number(t.value) })
      toast(`Precio de ${p.name}: ${money(p.price)}`, "ok"); refresh()
    } else if (t.dataset.soldout) {
      const p = setSoldOut(t.dataset.soldout, t.checked)
      toast(p.soldOut ? `${p.name} marcado agotado: ya no aparece en el sitio` : `${p.name} vuelve al catálogo`, "ok"); refresh()
    } else if (t.dataset.catName || t.dataset.catIcon) {
      updateCategory(t.dataset.catName ?? t.dataset.catIcon, t.dataset.catName ? { name: t.value } : { icon: t.value })
      toast("Categoría actualizada", "ok"); refresh()
    }
  } catch (err) { toast(err.message, "error"); refresh() }
})
$("#view-catalogo").addEventListener("click", (e) => {
  const t = e.target.closest("button")
  if (!t) return
  try {
    if (t.matches("[data-new-product]")) openEditor(null)
    else if (t.dataset.edit) openEditor(t.dataset.edit)
    else if (t.dataset.tag) { toggleTag(t.dataset.id, t.dataset.tag); refresh() }
    else if (t.dataset.delete) {
      const p = findProduct(t.dataset.delete)
      if (confirm(`¿Eliminar "${p.name}" del catálogo? Esta acción no se puede deshacer.`)) { deleteProduct(p.value); toast(`${p.name} eliminado`, "ok"); refresh() }
    }
    else if (t.dataset.catMove) { moveCategory(t.dataset.cat, Number(t.dataset.catMove)); refresh() }
    else if (t.dataset.catDelete) {
      if (confirm(`¿Borrar la categoría "${catName(t.dataset.catDelete)}"?`)) { deleteCategory(t.dataset.catDelete); toast("Categoría borrada", "ok"); refresh() }
    }
  } catch (err) { toast(err.message, "error") }
})
$("#view-catalogo").addEventListener("submit", (e) => {
  if (e.target.id !== "cat-add") return
  e.preventDefault()
  try {
    const c = addCategory({ name: e.target.elements.name.value, icon: e.target.icon.value, section: e.target.section.value })
    toast(`Categoría ${c.icon} ${c.name} creada`, "ok"); refresh()
  } catch (err) { toast(err.message, "error") }
})

// ========================
// EDITOR DE PRODUCTO (agregar / editar)
// ========================

const editor = $("#product-editor")
let editing = null   // { id, sizes, colors, stock }

const SIZE_PRESETS = { ropa: APPAREL, zapatos: shoeSizes, ninos: kidSizes, "zapatos-ninos": kidShoeSizes, unica: [ONE_SIZE] }

const openEditor = (id) => {
  const p = id ? findProduct(id) : null
  editing = {
    id,
    sizes: p ? [...p.sizes] : ["S", "M", "L", "XL"],
    colors: p ? [...p.colors] : ["Negro", "Blanco"],
    stock: p ? { ...p.stock } : {}
  }
  $("#editor-title").textContent = p ? `Editar · ${p.name}` : "Nuevo producto"
  $("#editor-error").textContent = ""
  const cats = getCategories()
  $("#editor-body").innerHTML = `
    <div class="editor-grid">
      <label class="field"><span>Nombre *</span><input name="name" required maxlength="80" value="${esc(p?.name ?? "")}"></label>
      <label class="field"><span>Marca</span><input name="brand" maxlength="40" value="${esc(p?.brand ?? "")}" list="brand-list"></label>
      <datalist id="brand-list">${[...new Set(getProducts().map(x => x.brand))].map(b => `<option value="${esc(b)}">`).join("")}</datalist>
      <label class="field"><span>Categoría *</span><select name="category">${categoryOptions(p?.category, cats)}</select></label>
      <label class="field"><span>Para *</span><select name="gender">${GENDER_OPTIONS().map(g => `<option value="${g.id}" ${g.id === (p?.gender ?? "unisex") ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
      <label class="field"><span>SKU / código de barras</span><input name="sku" maxlength="20" value="${esc(p?.sku ?? "")}" placeholder="Se genera solo"></label>
      <label class="field"><span>Precio ($) *</span><input name="price" type="number" min="0.5" step="0.5" required value="${p?.price ?? ""}"></label>
      <label class="field"><span>Precio anterior ($) <small>para mostrar oferta</small></span><input name="compareAt" type="number" min="0" step="0.5" value="${p?.compareAt ?? ""}"></label>
    </div>
    <fieldset class="field"><legend>Oferta <small>solo aplica si el precio anterior es mayor al precio</small></legend>
      <div class="editor-grid" style="margin-top:.5rem">
        <label class="field"><span>Descripción breve</span><input name="offerNote" maxlength="80" value="${esc(p?.offerNote ?? "")}" placeholder="Ej.: Oferta en tallas seleccionadas"></label>
        <label class="field"><span>Tallas en oferta</span><input name="offerSizes" maxlength="80" value="${esc((p?.offerSizes ?? []).join(", "))}" placeholder="Vacío = todas las tallas"></label>
      </div>
      <span class="field-hint">Separadas por coma. Las tallas que no estén en la lista se cobran al precio anterior.</span>
    </fieldset>
    <label class="field"><span>Descripción</span><textarea name="description" maxlength="400" rows="2">${esc(p?.description ?? "")}</textarea></label>
    <fieldset class="field"><legend>Etiquetas</legend><div class="toolbar-row">${[["nuevo", "✨ Nuevo"], ["oferta", "🔥 Oferta"], ["destacado", "⭐ Destacado"], ["recomendado", "👍 Recomendado"]].map(([v, l]) =>
      `<label class="check"><input type="checkbox" name="tags" value="${v}" ${p?.tags.includes(v) ? "checked" : ""}> ${l}</label>`).join("")}
      <label class="check"><input type="checkbox" name="soldOut" ${p?.soldOut ? "checked" : ""}> ⛔ Agotado (oculto en el sitio)</label></div></fieldset>
    <fieldset class="field"><legend>Tallas</legend>
      <div class="toolbar-row">
        <input class="input" id="ed-sizes" value="${esc(editing.sizes.join(", "))}" style="flex:1 1 14rem" aria-label="Tallas separadas por coma">
        <button type="button" class="btn btn--sm" data-preset="ropa">XS–XXL</button>
        <button type="button" class="btn btn--sm" data-preset="zapatos">38–44</button>
        <button type="button" class="btn btn--sm" data-preset="ninos">Niños 4–14</button>
        <button type="button" class="btn btn--sm" data-preset="zapatos-ninos">Niños 28–35</button>
        <button type="button" class="btn btn--sm" data-preset="unica">Única</button>
      </div>
      <span class="field-hint">Separadas por coma. Ej.: S, M, L · 40, 41, 42 · Única</span>
    </fieldset>
    <fieldset class="field"><legend>Colores</legend>
      <div class="toolbar-row">${[...new Set([...COLOR_LIST, ...editing.colors])].map(c =>
        `<label class="chip"><input type="checkbox" name="colors" value="${esc(c)}" ${editing.colors.includes(c) ? "checked" : ""} style="accent-color:var(--accent)"> ${swatch(c)}</label>`).join("")}</div>
    </fieldset>
    <label class="field"><span>Foto (opcional)</span><input name="image" maxlength="200" value="${esc(p?.image ?? "")}" placeholder="assets/img/mi-producto.jpg"></label>
    <fieldset class="field"><legend>Stock por talla y color</legend><div id="ed-stock" style="overflow-x:auto"></div></fieldset>`
  renderStockGrid()
  editor.showModal()
  $("#editor-body [name=name]").focus()
}

const readStockInputs = () => $$("#ed-stock input").forEach(i => { editing.stock[i.dataset.k] = Number(i.value) || 0 })

const renderStockGrid = () => {
  const total = editing.sizes.reduce((a, s) => a + editing.colors.reduce((b, c) => b + (Number(editing.stock[variantKey(s, c)]) || 0), 0), 0)
  $("#ed-stock").innerHTML = editing.sizes.length && editing.colors.length ? `
    <table class="stock-grid"><thead><tr><th>Talla \\ Color</th>${editing.colors.map(c => `<th>${swatch(c)}</th>`).join("")}</tr></thead>
    <tbody>${editing.sizes.map(s => `<tr><th>${esc(s)}</th>${editing.colors.map(c => {
      const k = variantKey(s, c)
      return `<td><input type="number" min="0" step="1" data-k="${esc(k)}" value="${Number(editing.stock[k]) || 0}" aria-label="Stock talla ${esc(s)} color ${esc(c)}"></td>`
    }).join("")}</tr>`).join("")}</tbody></table>
    <p class="field-hint" style="margin-top:.4rem">Total: <b id="ed-total">${total}</b> unidades</p>` : `<p class="muted">Agrega tallas y colores para cargar el stock.</p>`
}

editor.addEventListener("click", (e) => {
  if (e.target === editor || e.target.closest("[data-close]")) return editor.close()
  const preset = e.target.closest("[data-preset]")
  if (preset) {
    readStockInputs()
    editing.sizes = [...SIZE_PRESETS[preset.dataset.preset]]
    $("#ed-sizes").value = editing.sizes.join(", ")
    renderStockGrid()
  }
})
editor.addEventListener("change", (e) => {
  if (e.target.id === "ed-sizes") {
    readStockInputs()
    editing.sizes = [...new Set(e.target.value.split(",").map(x => x.trim()).filter(Boolean))]
    renderStockGrid()
  } else if (e.target.name === "colors") {
    readStockInputs()
    editing.colors = $$("#editor-body [name=colors]:checked").map(i => i.value)
    renderStockGrid()
  }
})
editor.addEventListener("input", (e) => {
  if (e.target.closest("#ed-stock")) {
    readStockInputs()
    const t = $("#ed-total"); if (t) t.textContent = Object.entries(editing.stock)
      .filter(([k]) => editing.sizes.some(s => editing.colors.some(c => variantKey(s, c) === k)))
      .reduce((a, [, v]) => a + (Number(v) || 0), 0)
  }
})
$("#editor-form").addEventListener("submit", (e) => {
  e.preventDefault()
  readStockInputs()
  const f = e.target
  const data = {
    name: f.elements.name.value, brand: f.brand.value, category: f.category.value, gender: f.gender.value, sku: f.sku.value,
    offerNote: f.offerNote.value, offerSizes: f.offerSizes.value.split(",").map(x => x.trim()).filter(Boolean),
    price: Number(f.price.value), compareAt: Number(f.compareAt.value) || null, description: f.description.value,
    tags: $$("#editor-body [name=tags]:checked").map(i => i.value), soldOut: f.soldOut.checked, image: f.image.value,
    sizes: editing.sizes, colors: editing.colors, stock: editing.stock
  }
  try {
    const p = editing.id ? updateProduct(editing.id, data) : addProduct(data)
    editor.close()
    toast(editing.id ? `✓ ${p.name} guardado` : `✓ ${p.name} agregado al catálogo`, "ok")
    refresh()
  } catch (err) { $("#editor-error").textContent = err.message }
})

// ========================
// INVENTARIO (stock por talla y color)
// ========================

let invProduct = null

const renderInventario = () => {
  const s = getSettings()
  const products = getProducts()
  invProduct = invProduct && products.some(p => p.value === invProduct) ? invProduct : products[0]?.value
  const p = findProduct(invProduct)
  const low = getLowStockProducts()
  $("#view-inventario").innerHTML = `
    <div class="section-title"><h2>Inventario</h2><a class="btn" href="inventario.html" target="_blank" rel="noopener">Entradas, salidas y transferencias ↗</a></div>
    <dl class="kpis">
      <div class="kpi"><dt>Unidades en tienda</dt><dd>${products.reduce((a, x) => a + x.totalStock, 0)}</dd></div>
      <div class="kpi"><dt>Valor del inventario</dt><dd>${money(products.reduce((a, x) => a + x.totalStock * x.price, 0))}</dd><small>a precio de venta</small></div>
      <div class="kpi"><dt>Variantes en 0</dt><dd>${low.filter(v => v.qty === 0).length}</dd></div>
      <div class="kpi"><dt>Stock bajo (≤ ${s.lowStockThreshold})</dt><dd>${low.filter(v => v.qty > 0).length}</dd></div>
    </dl>
    <div class="grid-2 grid-2--wide">
      <div class="card">
        <label class="field"><span>Producto</span><select id="inv-product">${products.map(x => `<option value="${x.value}" ${x.value === invProduct ? "selected" : ""}>${esc(x.name)} · ${esc(x.brand)} (${x.totalStock})</option>`).join("")}</select></label>
        ${p ? `<div style="overflow-x:auto"><table class="stock-grid"><thead><tr><th>Talla</th>${p.colors.map(c => `<th>${swatch(c)}</th>`).join("")}<th>Total</th></tr></thead>
          <tbody>${p.sizes.map(sz => `<tr><th>${esc(sz)}</th>${p.colors.map(c => {
            const n = stockOf(p, sz, c)
            return `<td><div style="display:flex;gap:.2rem;align-items:center;justify-content:center">
              <button type="button" class="btn btn--sm" data-inv="-1" data-s="${esc(sz)}" data-c="${esc(c)}" aria-label="Restar uno a ${esc(sz)} ${esc(c)}" ${n ? "" : "disabled"}>−</button>
              <span class="stock-cell ${stockClass(n, s.lowStockThreshold)}">${n}</span>
              <button type="button" class="btn btn--sm" data-inv="1" data-s="${esc(sz)}" data-c="${esc(c)}" aria-label="Sumar uno a ${esc(sz)} ${esc(c)}">+</button></div></td>`
          }).join("")}<td><b>${p.colors.reduce((a, c) => a + stockOf(p, sz, c), 0)}</b></td></tr>`).join("")}</tbody></table></div>
          <p class="field-hint">Los botones registran un ajuste de conteo. Para reposiciones con nota, usa la página de Inventario.</p>` : ""}
      </div>
      <div class="card ${low.length ? "card--warn" : ""}"><h3>⚠ Alertas de stock (${low.length})</h3>
        <div class="table-wrap" style="max-height:28rem;overflow:auto"><table class="data-table"><thead><tr><th>Producto</th><th>Talla</th><th>Color</th><th class="num">Quedan</th></tr></thead>
        <tbody>${low.map(v => `<tr><td><button type="button" class="link-btn" data-inv-open="${v.product.value}">${esc(v.product.name)}</button></td><td>${esc(v.size)}</td><td>${swatch(v.color)}</td>
          <td class="num"><span class="stock-cell ${stockClass(v.qty, s.lowStockThreshold)}">${v.qty}</span></td></tr>`).join("")}</tbody></table></div>
      </div>
    </div>`
}
$("#view-inventario").addEventListener("change", (e) => { if (e.target.id === "inv-product") { invProduct = e.target.value; renderInventario() } })
$("#view-inventario").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.inv) {
    const p = findProduct(invProduct)
    const n = stockOf(p, b.dataset.s, b.dataset.c) + Number(b.dataset.inv)
    updateProduct(invProduct, { stock: { ...p.stock, [variantKey(b.dataset.s, b.dataset.c)]: n } })
    refresh()
    $(`[data-inv="${b.dataset.inv}"][data-s="${CSS.escape(b.dataset.s)}"][data-c="${CSS.escape(b.dataset.c)}"]`)?.focus()
  } else if (b.dataset.invOpen) { invProduct = b.dataset.invOpen; renderInventario(); $("#inv-product").focus() }
})

// ========================
// PEDIDOS
// ========================

const ordFilter = { status: "", type: "", source: "", q: "", day: "hoy" }

const renderPedidos = () => {
  const q = ordFilter.q.toLowerCase()
  const all = getOrders().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const list = all.filter(o =>
    (!ordFilter.status || (ordFilter.status === "activos" ? !["entregado", "cancelado"].includes(o.status) : o.status === ordFilter.status)) &&
    (!ordFilter.type || o.type === ordFilter.type) &&
    (!ordFilter.source || o.source === ordFilter.source) &&
    (ordFilter.day !== "hoy" || isSameDay(o.createdAt)) &&
    (!q || `${o.number} ${o.customer.name} ${o.customer.phone}`.toLowerCase().includes(q)))
  const count = (st) => all.filter(o => (ordFilter.day !== "hoy" || isSameDay(o.createdAt)) && (st === "activos" ? !["entregado", "cancelado"].includes(o.status) : !st || o.status === st)).length
  const focused = document.activeElement?.id
  $("#view-pedidos").innerHTML = `
    <div class="section-title"><h2>Pedidos</h2>
      <div class="chips" role="group" aria-label="Periodo">${[["hoy", "Hoy"], ["todo", "Todos"]].map(([v, l]) => `<button type="button" class="chip" data-day="${v}" aria-pressed="${ordFilter.day === v}">${l}</button>`).join("")}</div></div>
    <div class="toolbar-row">
      <div class="chips" role="group" aria-label="Estado">${[["", "Todos"], ["activos", "En curso"], ["nuevo", "Nuevos"], ["preparando", "Preparando"], ["listo", "Listos"], ["encamino", "En camino"], ["entregado", "Entregados"], ["cancelado", "Cancelados"]]
        .map(([v, l]) => `<button type="button" class="chip" data-status="${v}" aria-pressed="${ordFilter.status === v}">${l} <small>${count(v)}</small></button>`).join("")}</div>
    </div>
    <div class="toolbar-row">
      <label class="field field--grow"><span>Buscar</span><input type="search" id="ord-q" value="${esc(ordFilter.q)}" placeholder="Número, nombre o teléfono"></label>
      <label class="field"><span>Tipo</span><select id="ord-type"><option value="">Todos</option>${Object.entries(fulfillmentTypes).map(([k, f]) => `<option value="${k}" ${ordFilter.type === k ? "selected" : ""}>${f.icon} ${f.name}</option>`).join("")}</select></label>
      <label class="field"><span>Origen</span><select id="ord-source">${[["", "Todos"], ["web", "Web"], ["vendedor", "Vendedor"], ["caja", "Caja"]].map(([v, l]) => `<option value="${v}" ${ordFilter.source === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>#</th><th>Hora</th><th>Cliente</th><th>Tipo / origen</th><th>Productos</th><th class="num">Total</th><th>Pago</th><th>Estado</th><th></th></tr></thead>
      <tbody>${list.map(o => `<tr class="${o.status === "cancelado" ? "row-muted" : ""}">
        <td><b>${formatOrderNumber(o.number)}</b></td>
        <td>${isSameDay(o.createdAt) ? formatTime(o.createdAt) : `${formatDate(o.createdAt)} ${formatTime(o.createdAt)}`}</td>
        <td>${esc(o.customer.name)}<br><small class="muted">${esc(o.customer.phone)}</small></td>
        <td>${typeBadge(o.type)}<br><small class="muted">${esc(sourceLabel(o))}</small></td>
        <td><small>${itemsSummary(o)}</small></td>
        <td class="num"><b>${money(o.total)}</b></td>
        <td>${payBadge(o)}</td>
        <td>${statusBadge(o)}</td>
        <td><button type="button" class="btn btn--sm" data-order="${o.id}">Ver</button></td></tr>`).join("") || `<tr><td colspan="9" class="muted" style="text-align:center;padding:2rem">No hay pedidos con esos filtros.</td></tr>`}</tbody>
    </table></div>`
  if (focused) document.getElementById(focused)?.focus()
}
$("#view-pedidos").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.status !== undefined) { ordFilter.status = b.dataset.status; renderPedidos() }
  else if (b.dataset.day) { ordFilter.day = b.dataset.day; renderPedidos() }
})
$("#view-pedidos").addEventListener("input", (e) => { if (e.target.id === "ord-q") { ordFilter.q = e.target.value; renderPedidos() } })
$("#view-pedidos").addEventListener("change", (e) => {
  if (e.target.id === "ord-type") { ordFilter.type = e.target.value; renderPedidos() }
  if (e.target.id === "ord-source") { ordFilter.source = e.target.value; renderPedidos() }
})

// Detalle de pedido (desde Resumen, Pedidos o Clientes)
const orderDialog = $("#order-dialog")
let openOrderId = null
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-order]")
  if (b && !orderDialog.contains(b)) { openOrderId = b.dataset.order; renderOrderDialog(); orderDialog.showModal() }
})
const renderOrderDialog = () => {
  const o = getOrder(openOrderId)
  if (!o) return orderDialog.close()
  const flow = ORDER_FLOW[o.type]
  const s = getSettings()
  $("#order-title").textContent = `Pedido ${formatOrderNumber(o.number)}`
  $("#order-body").innerHTML = `
    <div class="order-card__meta">${typeBadge(o.type)} ${statusBadge(o)} ${payBadge(o)} <span class="badge">${esc(sourceLabel(o))}</span></div>
    <p><b>${esc(o.customer.name)}</b> ${o.customer.phone ? `· <a href="https://wa.me/58${esc(o.customer.phone.replace(/\D/g, "").replace(/^0/, ""))}" target="_blank" rel="noopener">${esc(o.customer.phone)}</a>` : ""}<br>
      <span class="muted">${new Date(o.createdAt).toLocaleString("es-VE")}</span>
      ${o.address ? `<br>📍 ${esc(o.address)}${o.reference ? ` <span class="muted">(${esc(o.reference)})</span>` : ""}` : ""}
      ${o.notes ? `<br>📝 ${esc(o.notes)}` : ""}${o.cancelReason ? `<br>✕ ${esc(o.cancelReason)}` : ""}</p>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>Producto</th><th>Talla</th><th>Color</th><th class="num">Cant.</th><th class="num">Total</th></tr></thead>
      <tbody>${o.items.map(l => `<tr><td>${esc(l.name)}${l.note ? `<br><small class="muted">“${esc(l.note)}”</small>` : ""}</td><td>${esc(l.size)}</td><td>${swatch(l.color)}</td><td class="num">${l.quantity}</td><td class="num">${money(l.lineTotal)}</td></tr>`).join("")}</tbody></table></div>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
      ${o.deliveryFee ? `<div><span>Delivery</span><span>${money(o.deliveryFee)}</span></div>` : ""}
      ${o.pointsDiscount ? `<div class="is-discount"><span>Descuento puntos</span><span>−${money(o.pointsDiscount)}</span></div>` : ""}
      <div class="is-total"><span>Total</span><span>${money(o.total)}</span></div>
      ${s.exchangeRate ? `<div class="bs"><span>${formatBs(o.total, s.exchangeRate)}</span></div>` : ""}
    </div>
    <p class="muted">Pago: ${esc(methodName(o.paymentMethod))}${o.paymentRef ? ` · Ref ${esc(o.paymentRef)}` : ""}</p>
    ${o.status !== "cancelado" ? `<ol class="track-steps">${flow.map((st, i) => `<li class="${i <= flow.indexOf(o.status) ? "done" : ""}">${esc(statusLabel(st, o.type))}</li>`).join("")}</ol>` : ""}
    <div class="order-card__actions">
      ${o.status !== "cancelado" && o.status !== "entregado" ? `<button type="button" class="btn btn--accent" data-act="advance">→ ${esc(statusLabel(flow[flow.indexOf(o.status) + 1], o.type))}</button>` : ""}
      ${o.status !== "cancelado" && flow.indexOf(o.status) > 0 ? `<button type="button" class="btn" data-act="revert">↩ Volver un paso</button>` : ""}
      ${o.status !== "cancelado" && o.paymentStatus !== "confirmado" ? `<button type="button" class="btn" data-act="pay">✓ Confirmar pago</button>` : ""}
      <button type="button" class="btn" data-act="print">🖨 Ticket</button>
      ${o.status !== "cancelado" && o.status !== "entregado" ? `<button type="button" class="btn btn--danger" data-act="cancel">Anular</button>` : ""}
    </div>`
}
orderDialog.addEventListener("click", (e) => {
  if (e.target === orderDialog || e.target.closest("[data-close]")) return orderDialog.close()
  const act = e.target.closest("[data-act]")?.dataset.act
  if (!act) return
  if (act === "advance") advanceOrder(openOrderId)
  if (act === "revert") revertOrder(openOrderId)
  if (act === "pay") { const o = confirmPayment(openOrderId); toast(o.pointEarned ? "Pago confirmado · +1 punto al cliente ⭐" : "Pago confirmado", "ok") }
  if (act === "print") return printHTML(ticketHTML(getOrder(openOrderId), { rate: getSettings().exchangeRate }))
  if (act === "cancel") {
    const reason = prompt("Motivo de la anulación (el stock vuelve al inventario):", "")
    if (reason === null) return
    cancelOrder(openOrderId, reason)
    toast("Pedido anulado · stock devuelto", "ok")
  }
  renderOrderDialog(); refresh()
})

// ========================
// CLIENTES Y RESEÑAS
// ========================

let custQ = ""
const renderClientes = () => {
  const q = custQ.toLowerCase()
  const list = getCustomers().filter(c => !q || `${c.name} ${c.phone} ${c.key}`.toLowerCase().includes(q))
  const reviews = getReviews().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const avg = reviews.length ? (reviews.reduce((a, r) => a + r.stars, 0) / reviews.length).toFixed(1) : "—"
  const focused = document.activeElement?.id
  $("#view-clientes").innerHTML = `
    <div class="section-title"><h2>Clientes (${getCustomers().length})</h2>
      <p class="muted">Puntos: ${pointsCard.goal} puntos = ${esc(pointsCard.prizeText)} · compras desde $${pointsCard.minOrder}</p></div>
    <div class="toolbar-row"><label class="field field--grow"><span>Buscar</span><input type="search" id="cust-q" value="${esc(custQ)}" placeholder="Nombre o teléfono"></label></div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>Cliente</th><th class="num">Compras</th><th class="num">Gastado</th><th>Última</th><th>Puntos</th><th>Historial</th></tr></thead>
      <tbody>${list.map(c => `<tr>
        <td><b>${esc(c.name || "Sin nombre")}</b><br><small class="muted">${esc(c.phone)}</small></td>
        <td class="num">${c.orders.filter(o => o.status !== "cancelado").length}</td>
        <td class="num">${money(c.spent)}</td>
        <td>${c.lastAt ? formatElapsed(c.lastAt) : "—"}</td>
        <td><div style="display:flex;gap:.3rem;align-items:center">
          <button type="button" class="btn btn--sm" data-pts="-1" data-key="${c.key}" aria-label="Restar punto a ${esc(c.name)}" ${c.points ? "" : "disabled"}>−</button>
          <b style="min-width:3.5rem;text-align:center">${c.points}/${pointsCard.goal}${c.points >= pointsCard.goal ? " 🎁" : ""}</b>
          <button type="button" class="btn btn--sm" data-pts="1" data-key="${c.key}" aria-label="Sumar punto a ${esc(c.name)}">+</button></div></td>
        <td>${c.orders.length ? `<details><summary>${c.orders.length} pedido(s)</summary><ul style="padding-left:1rem;margin-top:.4rem">${c.orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o =>
          `<li><button type="button" class="link-btn" data-order="${o.id}">${formatOrderNumber(o.number)}</button> · ${formatDate(o.createdAt)} · ${money(o.total)} · ${esc(statusLabel(o.status, o.type))}</li>`).join("")}</ul></details>` : `<span class="muted">—</span>`}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="card"><h3>Reseñas · ★ ${avg} (${reviews.length})</h3>
      <div class="reviews">${reviews.map(r => `<article class="review"><span class="stars">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span><p>${esc(r.text || "—")}</p>
        <footer>${esc(r.name)}${r.orderNumber ? ` · ${formatOrderNumber(r.orderNumber)}` : ""} · ${formatElapsed(r.createdAt)}</footer></article>`).join("")}</div></div>`
  if (focused) document.getElementById(focused)?.focus()
}
$("#view-clientes").addEventListener("input", (e) => { if (e.target.id === "cust-q") { custQ = e.target.value; renderClientes() } })
$("#view-clientes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pts]"); if (!b) return
  const n = addPoints(b.dataset.key, Number(b.dataset.pts))
  toast(`Puntos: ${n}/${pointsCard.goal}`, "ok"); refresh()
})

// ========================
// AJUSTES
// ========================

const renderAjustes = () => {
  const s = getSettings()
  $("#view-ajustes").innerHTML = `
    <div class="section-title"><h2>Ajustes</h2></div>
    <div class="grid-2">
      <form class="card" id="set-general">
        <h3>Ventas</h3>
        <label class="switch"><input type="checkbox" name="ordersOpen" ${s.ordersOpen ? "checked" : ""}> Recibir pedidos online</label>
        <p class="field-hint">Si lo apagas, el sitio muestra un aviso y no deja enviar pedidos (útil en inventario o temporada alta).</p>
        <label class="field"><span>Costo del delivery ($)</span><input name="deliveryFee" type="number" min="0" step="0.5" value="${s.deliveryFee}"></label>
        <label class="field"><span>Tasa de cambio BCV (Bs por $)</span><input name="exchangeRate" type="number" min="0" step="0.01" value="${s.exchangeRate}"><span class="field-hint">0 = no mostrar precios en bolívares. Demo: tasa de ejemplo.</span></label>
        <label class="field"><span>Alerta de stock bajo (unidades o menos)</span><input name="lowStockThreshold" type="number" min="0" step="1" value="${s.lowStockThreshold}"></label>
        <button class="btn btn--accent" type="submit">Guardar</button>
      </form>
      <form class="card" id="set-schedule">
        <h3>Horario de la tienda</h3>
        <table class="data-table"><tbody>${[1, 2, 3, 4, 5, 6, 0].map(d => {
          const h = s.schedule[d] ?? { open: "10:00", close: "20:00" }
          return `<tr><th scope="row">${DAY_NAMES[d]}</th>
            <td><input class="input" type="time" name="open-${d}" value="${h.open}" aria-label="${DAY_NAMES[d]} abre" style="min-height:36px"></td>
            <td><input class="input" type="time" name="close-${d}" value="${h.close}" aria-label="${DAY_NAMES[d]} cierra" style="min-height:36px"></td>
            <td><label class="check"><input type="checkbox" name="closed-${d}" ${h.closed ? "checked" : ""}> Cerrado</label></td></tr>`
        }).join("")}</tbody></table>
        <button class="btn btn--accent" type="submit">Guardar horario</button>
      </form>
    </div>
    <form class="card" id="set-payments">
      <h3>Datos de pago (los ve el cliente al pagar)</h3>
      <div class="grid-2">${business.paymentMethods.map(m => `
        <label class="field"><span>${m.icon} ${esc(m.name)}</span><textarea name="pay-${m.id}" rows="2" maxlength="200">${esc(s.paymentDetails[m.id] ?? "")}</textarea></label>`).join("")}</div>
      <button class="btn btn--accent" type="submit" style="justify-self:start">Guardar datos de pago</button>
    </form>
    <div class="card">
      <h3>Promociones (banner del sitio)</h3>
      <p class="field-hint">Elige qué días sale cada una. Sin días marcados = todos los días.</p>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Activa</th><th>Texto</th><th>Días</th><th></th></tr></thead>
      <tbody>${s.promos.map(p => `<tr>
        <td><label class="switch"><input type="checkbox" data-promo-active="${p.id}" ${p.active ? "checked" : ""} aria-label="Promo activa"></label></td>
        <td><input class="input" data-promo-text="${p.id}" value="${esc(p.text)}" maxlength="90" aria-label="Texto de la promo" style="min-height:36px"></td>
        <td><div style="display:flex;gap:.2rem;flex-wrap:wrap">${[1, 2, 3, 4, 5, 6, 0].map(d =>
          `<button type="button" class="chip" style="min-height:30px;padding:.2rem .5rem" data-promo-day="${d}" data-promo="${p.id}" aria-pressed="${p.days.includes(d)}" aria-label="${DAY_NAMES[d]}">${DAY_NAMES[d].slice(0, 2)}</button>`).join("")}</div></td>
        <td><button type="button" class="btn btn--sm btn--danger" data-promo-delete="${p.id}" aria-label="Borrar promo">🗑</button></td></tr>`).join("")}</tbody></table></div>
      <form class="toolbar-row" id="promo-add"><label class="field field--grow"><span>Nueva promo</span><input name="text" maxlength="90" placeholder="Ej.: 🔥 2 franelas básicas por $35" required></label><button class="btn btn--accent" type="submit">Agregar</button></form>
    </div>
    <div class="card card--warn">
      <h3>Datos de la demo</h3>
      <p>Vuelve a cargar el catálogo, pedidos, clientes, puntos y reseñas de ejemplo. Borra todo lo que se hizo en esta demo.</p>
      <button type="button" class="btn btn--danger" id="reset-demo" style="justify-self:start">↺ Restablecer datos de ejemplo</button>
    </div>`
}

const savePromos = (fn) => { updateSettings({ promos: fn(getSettings().promos) }); toast("Promos actualizadas", "ok"); refresh() }

$("#view-ajustes").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = e.target
  if (f.id === "set-general") {
    updateSettings({ ordersOpen: f.ordersOpen.checked, deliveryFee: Math.max(0, Number(f.deliveryFee.value) || 0), exchangeRate: Math.max(0, Number(f.exchangeRate.value) || 0), lowStockThreshold: Math.max(0, Math.floor(Number(f.lowStockThreshold.value) || 0)) })
    toast("Ajustes guardados · el sitio se actualiza solo", "ok")
  } else if (f.id === "set-schedule") {
    const schedule = {}
    for (let d = 0; d < 7; d++) schedule[d] = { open: f[`open-${d}`].value || "10:00", close: f[`close-${d}`].value || "20:00", closed: f[`closed-${d}`].checked }
    updateSettings({ schedule }); toast("Horario guardado", "ok")
  } else if (f.id === "set-payments") {
    const paymentDetails = {}
    business.paymentMethods.forEach(m => { paymentDetails[m.id] = f[`pay-${m.id}`].value.trim() })
    updateSettings({ paymentDetails }); toast("Datos de pago guardados", "ok")
  } else if (f.id === "promo-add") {
    const text = f.text.value.trim(); if (!text) return
    savePromos(list => [...list, { id: `promo-${Date.now().toString(36)}`, text, days: [], active: true }])
  }
  refresh()
})
$("#view-ajustes").addEventListener("change", (e) => {
  const t = e.target
  if (t.dataset.promoActive) savePromos(list => list.map(p => p.id === t.dataset.promoActive ? { ...p, active: t.checked } : p))
  if (t.dataset.promoText) savePromos(list => list.map(p => p.id === t.dataset.promoText ? { ...p, text: t.value.trim() || p.text } : p))
})
$("#view-ajustes").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.promoDay) {
    const d = Number(b.dataset.promoDay)
    savePromos(list => list.map(p => p.id === b.dataset.promo ? { ...p, days: p.days.includes(d) ? p.days.filter(x => x !== d) : [...p.days, d] } : p))
    $(`[data-promo-day="${d}"][data-promo="${b.dataset.promo}"]`)?.focus()
  }
  if (b.dataset.promoDelete) savePromos(list => list.filter(p => p.id !== b.dataset.promoDelete))
  if (b.id === "reset-demo" && confirm("¿Restablecer todos los datos de ejemplo? Se pierde lo hecho en esta demo.")) {
    seedDemo({ force: true }); toast("Datos de ejemplo restablecidos", "ok"); refresh()
  }
})

// Atajos del resumen
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-goto]")
  if (g) document.getElementById(`tab-${g.dataset.goto}`)?.click()
})
document.addEventListener("change", (e) => {
  if (e.target.id === "quick-pause") { updateSettings({ ordersOpen: e.target.checked }); toast(e.target.checked ? "Pedidos online activos" : "Pedidos online en pausa", "ok"); refresh() }
})

// ========================
// RENDER Y TIEMPO REAL
// ========================

const VIEWS = { resumen: renderResumen, catalogo: renderCatalogo, inventario: renderInventario, pedidos: renderPedidos, clientes: renderClientes, ajustes: renderAjustes }

function render() {
  if ($("#app").hidden) return
  renderHeader()
  VIEWS[current]?.()
}
function refresh() { render() }

subscribe((name) => {
  // No redibujar Ajustes mientras el encargado escribe en un formulario
  if (current === "ajustes" && name !== "all" && document.activeElement?.closest("#view-ajustes form")) { renderHeader(); return }
  render()
  if (orderDialog.open) renderOrderDialog()
})
setInterval(() => { if (current === "resumen") render(); else renderHeader() }, 60000)

// Arranque (al final: las vistas ya están definidas)
if (sessionStorage.getItem(SESSION_KEY)) start()
else mountPinLogin($("#login"), {
  title: "Panel del encargado", subtitle: "Rafa Shop", hint: "Demo: el código del encargado es <b>0000</b>",
  check: (code) => code === ADMIN_PIN ? { ok: true } : null,
  onSuccess: () => { sessionStorage.setItem(SESSION_KEY, "1"); start() }
})
