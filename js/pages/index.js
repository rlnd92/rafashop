// index.js
// Sitio para clientes: hero con estado de la tienda, promos del día, catálogo con
// categorías, buscador y filtros (talla, color, marca, precio), ficha de producto con
// stock por talla/color, carrito, formulario de pedido, seguimiento en vivo,
// programa de puntos y reseñas. Todo pasa por api.js (servidor simulado).

import {
  getSettings, getCatalog, findProduct, getCategories, getBrands, isStoreOpen, getActivePromos,
  computeTotals, submitOrder, getOrder, getPoints, pointsKey, ORDER_FLOW, statusLabel,
  getReviews, addReview, subscribe, seedDemo, stockOf,
  getSections, getGenders, storeTime, getOffers, getOutfits, priceFor, isOfferSize
} from "../core/api.js"
import { addToCart, changeQuantity, removeFromCart, countUnits, unitsOfVariant, MAX_QUANTITY } from "../core/cart.js"
import { formatPrice, formatBs, formatOrderNumber, formatTime, escapeHTML as esc } from "../core/format.js"
import { getData, saveData } from "../core/storage.js"
import { initTheme, mountThemeToggle } from "../core/theme.js"
import { $, $$, toast, productArt, swatch, tagBadges, typeInfo, methodName } from "../core/ui.js"
import { business, pointsCard, fulfillmentTypes, sizes as SIZE_ORDER, shoeSizes, DAY_NAMES } from "../data/data.js"

const CART_KEY = "rs-cart"
const MY_ORDERS_KEY = "rs-my-orders"
const CUSTOMER_KEY = "rs-customer"
const REVIEWED_KEY = "rs-reviewed"

seedDemo()
initTheme()
mountThemeToggle($("#demo-banner"))

let settings = getSettings()
let catalog = getCatalog()
let cart = Array.isArray(getData(CART_KEY)) ? getData(CART_KEY) : []
const filters = { gender: "", section: "", category: "", q: "", size: "", color: "", brand: "", price: "", sort: "" }

const money = formatPrice
const bs = (usd) => formatBs(usd, settings.exchangeRate)
const categoryOf = (id) => getCategories().find(c => c.id === id)
const sectionOf = (id) => getSections().find(s => s.id === id)
const genderName = (id) => getGenders().find(g => g.id === id)?.name ?? "Unisex"
// Los unisex aparecen en Damas y Caballeros; Niños solo muestra lo suyo
const fitsGender = (p, g) => !g || p.gender === g || (p.gender === "unisex" && g !== "ninos")
const iconOf = (product) => categoryOf(product.category)?.icon ?? "🛍️"
const saveCart = () => { saveData(CART_KEY, cart); renderCartCount() }

// ========================
// HERO, PROMOS, FOOTER
// ========================

const renderStatic = () => {
  $("#hero-region").textContent = business.region
  $("#hero-slogan").textContent = business.slogan + "."
  $("#hero-tagline").textContent = business.tagline + "."
  ;["#hero-wa", "#footer-wa", "#wa-float", "#about-wa"].forEach(s => { $(s).href = business.whatsappLink })
  $("#store-map").src = mapEmbedURL()
  $("#footer-ig").href = business.instagramLink
  $("#footer-ig span").textContent = `Instagram ${business.instagram}`
  $("#footer-tt").href = business.tiktokLink
  $("#footer-tt span").textContent = `TikTok ${business.tiktok}`
  $("#footer-wa span").textContent = `WhatsApp ${business.whatsapp}`
  $("#footer-address").textContent = business.address
  $("#footer-map").href = business.mapLink
  $("#points-rules").textContent = `Cada compra de $${pointsCard.minOrder} o más suma 1 punto cuando confirmamos tu pago. Con ${pointsCard.goal} puntos tienes ${pointsCard.prizeText}.`
  $("#points-prize-short").textContent = `${Math.round(pointsCard.discount * 100)}% off`
  renderPointsGrid(0)
}

// Con clave usa la Maps Embed API oficial; sin clave, el embebido público de Google Maps
const mapEmbedURL = () => {
  const q = encodeURIComponent(business.mapQuery || business.address)
  return business.mapsApiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(business.mapsApiKey)}&q=${q}&zoom=16&language=es`
    : `https://www.google.com/maps?q=${q}&z=16&hl=es&output=embed`
}

// Portada: "Abierto ahora", cuánto falta para cerrar y el avance de la jornada
const statusCard = ({ open, hours, label }) => {
  if (!open) {
    const [state, detail = ""] = label.split(" · ")
    return `<span class="status__text"><b>${esc(state)}</b>${detail ? `<span>${esc(detail[0].toUpperCase() + detail.slice(1))}</span>` : ""}</span>`
  }
  const [start, end] = [hours.open, hours.close].map(t => { const [h, m] = t.split(":").map(Number); return h * 60 + m })
  const now = storeTime().minutes
  const left = end - now
  const time = [Math.floor(left / 60) && `${Math.floor(left / 60)} h`, left % 60 && `${left % 60} min`].filter(Boolean).join(" ")
  return `<span class="status__text"><b>Abierto ahora</b><span>Cierra en ${time}, a las ${esc(hours.close)}</span>
    <span class="status__bar" aria-hidden="true"><i style="width:${Math.round((now - start) / (end - start) * 100)}%"></i></span></span>`
}

const renderStatus = () => {
  const status = isStoreOpen(settings)
  const el = $("#store-status")
  el.innerHTML = statusCard(status)
  el.classList.toggle("is-open", status.open)
  // Navbar: "Abierto" + "hasta las 20:00" (el detalle se oculta en pantallas pequeñas)
  const [state, ...detail] = status.label.split(" · ")
  $("#nav-status-state").textContent = state
  $("#nav-status-detail").textContent = detail.join(" · ")
  $("#nav-status").classList.toggle("is-open", status.open)
  $("#nav-status").setAttribute("aria-label", `${status.label}. Ver horario`)
  $("#paused-banner").hidden = settings.ordersOpen
  $("#stat-delivery").textContent = Number(settings.deliveryFee).toFixed(0)
  $("#stat-products").textContent = catalog.length
  $("#stat-brands").textContent = getBrands().length

  const today = storeTime().day
  $("#hours").innerHTML = `<caption class="sr-only">Horario de la tienda</caption>` +
    [1, 2, 3, 4, 5, 6, 0].map(d => {
      const h = settings.schedule[d]
      return `<tr class="${d === today ? "today" : ""}"><td>${DAY_NAMES[d]}</td><td>${!h || h.closed ? "Cerrado" : `${h.open} – ${h.close}`}</td></tr>`
    }).join("")

  const promos = getActivePromos(settings)
  $("#promo-strip").hidden = !promos.length
  // Se repite dos veces para que la marquesina sea continua
  const items = promos.map(p => `<span>${esc(p.text)}</span>`).join("")
  $("#promo-track").innerHTML = items + `<span aria-hidden="true" style="display:contents">${items}</span>`
}

// ========================
// CATÁLOGO: categorías, filtros, grid
// ========================

// Fila 1: para quién · Fila 2: sección (torso, piernas…) · Fila 3: tipo de prenda
const chip = (attr, id, label, pressed) =>
  `<button type="button" class="chip" ${attr}="${esc(id)}" aria-pressed="${pressed}">${label}</button>`

const renderCategories = () => {
  const inGender = catalog.filter(p => fitsGender(p, filters.gender))
  $("#gender-row").innerHTML = [{ id: "", name: "Todos" }, ...getGenders()]
    .map(g => chip("data-gender", g.id, esc(g.name), filters.gender === g.id)).join("")

  const secs = getSections().filter(s => inGender.some(p => p.section === s.id))
  $("#cat-row").innerHTML = [{ id: "", name: "Todo" }, ...secs]
    .map(s => chip("data-section", s.id, esc(s.name), filters.section === s.id)).join("")

  const subs = filters.section ? getCategories().filter(c => c.section === filters.section && inGender.some(p => p.category === c.id)) : []
  $("#sub-row").hidden = subs.length < 2
  $("#sub-row").innerHTML = [{ id: "", name: `Todo ${sectionOf(filters.section)?.name.toLowerCase() ?? ""}` }, ...subs]
    .map(c => chip("data-cat", c.id, esc(c.name), filters.category === c.id)).join("")
}

const sortSizes = (list) => {
  const rank = (s) => {
    const a = SIZE_ORDER.indexOf(s); if (a >= 0) return a
    const b = shoeSizes.indexOf(s); if (b >= 0) return 100 + b
    return 200 + (parseFloat(s) || 0)
  }
  return [...list].sort((x, y) => rank(x) - rank(y))
}

const fillSelect = (select, values, current, label = (v) => v) => {
  const first = select.options[0].outerHTML
  select.innerHTML = first + values.map(v => `<option value="${esc(v)}"${v === current ? " selected" : ""}>${esc(label(v))}</option>`).join("")
}

const renderFilterOptions = () => {
  fillSelect($("#f-size"), sortSizes([...new Set(catalog.flatMap(p => p.sizes))]), filters.size)
  fillSelect($("#f-color"), [...new Set(catalog.flatMap(p => p.colors))].sort(), filters.color)
  fillSelect($("#f-brand"), getBrands(), filters.brand)
}

const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

const filtered = () => {
  const q = norm(filters.q.trim())
  let list = catalog.filter(p => {
    if (!fitsGender(p, filters.gender)) return false
    if (filters.section && p.section !== filters.section) return false
    if (filters.category && p.category !== filters.category) return false
    if (filters.size && !p.sizes.includes(filters.size)) return false
    if (filters.color && !p.colors.includes(filters.color)) return false
    if (filters.size && filters.color && stockOf(p, filters.size, filters.color) === 0) return false
    if (filters.brand && p.brand !== filters.brand) return false
    if (filters.price && p.price > Number(filters.price)) return false
    if (q) {
      const hay = norm(`${p.name} ${p.brand} ${categoryOf(p.category)?.name ?? ""} ${sectionOf(p.section)?.name ?? ""} ${genderName(p.gender)} ${p.offerNote} ${p.description} ${p.tags.join(" ")} ${p.sku}`)
      if (!q.split(/\s+/).every(w => hay.includes(w))) return false
    }
    return true
  })
  const score = (p) => (p.featured ? 3 : 0) + (p.recommended ? 2 : 0) + (p.isNew ? 1 : 0) - (p.totalStock ? 0 : 10)
  if (filters.sort === "price-asc") list.sort((a, b) => a.price - b.price)
  else if (filters.sort === "price-desc") list.sort((a, b) => b.price - a.price)
  else if (filters.sort === "new") list.sort((a, b) => Number(b.isNew) - Number(a.isNew))
  else list.sort((a, b) => score(b) - score(a))
  return list
}

const productCard = (p) => {
  const out = p.totalStock === 0
  return `<article class="product-card${out ? " is-out" : ""}">
      <div class="product-card__tags">${out ? `<span class="tag tag--out">Sin stock</span>` : tagBadges(p)}</div>
      ${productArt(p, iconOf(p))}
      <div class="product-card__body">
        <span class="product-card__brand">${esc(p.brand)}</span>
        <h3 class="product-card__name"><button type="button" class="product-card__open" data-open="${esc(p.value)}">${esc(p.name)}</button></h3>
        <div class="product-card__price"><b>${money(p.price)}</b>${p.onSale ? `<s>${money(p.compareAt)}</s>` : ""}</div>
        ${settings.exchangeRate ? `<span class="product-card__bs">${bs(p.price)}</span>` : ""}
        <div class="product-card__colors" aria-label="Colores: ${esc(p.colors.join(", "))}">${p.colors.map(c => swatch(c, { label: false })).join("")}</div>
      </div>
    </article>`
}

const renderGrid = () => {
  const list = filtered()
  const active = Object.entries(filters).some(([k, v]) => v && k !== "sort")
  $("#clear-filters").hidden = !active
  $("#result-count").textContent = `${list.length} producto${list.length === 1 ? "" : "s"}`
  $("#product-grid").innerHTML = list.length ? list.map(productCard).join("")
    : `<div class="empty-state" style="grid-column:1/-1">No encontramos productos con esos filtros.<br>
         <button type="button" class="btn btn--sm" data-clear style="margin-top:1rem">Quitar filtros</button></div>`
}

// ========================
// OFERTAS Y OUTFITS
// ========================

const offerSizesText = (p) => p.offerSizes?.length ? `Tallas en oferta: ${sortSizes(p.offerSizes).join(" · ")}` : ""

const offerCard = (p) => {
  const out = p.totalStock === 0
  return `<article class="product-card offer-card${out ? " is-out" : ""}">
      <div class="product-card__tags">${out ? `<span class="tag tag--out">Sin stock</span>` : tagBadges(p)}</div>
      ${productArt(p, iconOf(p))}
      <div class="product-card__body">
        <span class="product-card__brand">${esc(p.brand)} · ${esc(genderName(p.gender))}</span>
        <h3 class="product-card__name"><button type="button" class="product-card__open" data-open="${esc(p.value)}">${esc(p.name)}</button></h3>
        <div class="product-card__price"><b>${money(p.price)}</b><s>${money(p.compareAt)}</s></div>
        <p class="offer-note">${esc(p.offerNote || "Precio especial por tiempo limitado")}</p>
        ${p.offerSizes?.length ? `<p class="offer-sizes">${esc(offerSizesText(p))}</p>` : ""}
      </div>
    </article>`
}

const renderOffers = () => {
  const list = getOffers().sort((a, b) => Number(b.totalStock > 0) - Number(a.totalStock > 0))
  $("#ofertas").hidden = !list.length
  $("#offer-grid").innerHTML = list.map(offerCard).join("")
}

const outfitCard = (o, i) => `<article class="outfit" style="--i:${i}">
    <header class="outfit__head">
      <span class="outfit__for">${esc(genderName(o.gender))}</span>
      <h3>${esc(o.name)}</h3>
      ${o.description ? `<p class="muted">${esc(o.description)}</p>` : ""}
    </header>
    <ol class="outfit__pieces">${o.pieces.map(({ slot, product: p }) => `
      <li><button type="button" class="outfit__piece" data-open="${esc(p.value)}"${p.totalStock ? "" : " disabled"}>
        <span class="outfit__slot">${esc(slot.name)}</span>
        <span class="outfit__icon">${productArt(p, iconOf(p), { small: true })}</span>
        <span class="outfit__name">${esc(p.name)}<small>${esc(p.brand)}${p.totalStock ? "" : " · agotado"}</small></span>
        <b>${money(p.price)}</b>
      </button></li>`).join("")}
    </ol>
    <footer class="outfit__foot"><span>Outfit completo</span><b>${money(o.total)}</b></footer>
  </article>`

const renderOutfits = () => {
  const list = getOutfits()
  $("#outfits").hidden = !list.length
  $("#outfit-grid").innerHTML = list.map(outfitCard).join("")
}

const renderCatalog = () => { renderCategories(); renderFilterOptions(); renderGrid(); renderOffers(); renderOutfits() }

$(".cat-filters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-gender], [data-section], [data-cat]")
  if (!b) return
  if ("gender" in b.dataset) {
    filters.gender = b.dataset.gender
    // Si la sección o el tipo ya no tienen productos para ese público, se limpian
    if (filters.section && !catalog.some(p => p.section === filters.section && fitsGender(p, filters.gender))) filters.section = ""
    if (filters.category && !catalog.some(p => p.category === filters.category && fitsGender(p, filters.gender))) filters.category = ""
  } else if ("section" in b.dataset) {
    filters.section = b.dataset.section
    filters.category = ""
  } else filters.category = b.dataset.cat
  const [key, value] = Object.entries(b.dataset)[0]
  renderCategories(); renderGrid()
  // El botón se vuelve a dibujar: se devuelve el foco al equivalente
  $(`.cat-filters [data-${key}="${CSS.escape(value)}"]`)?.focus()
})
$("#offer-grid").addEventListener("click", (e) => {
  const open = e.target.closest(".product-card")?.querySelector("[data-open]")
  if (open) openProduct(open.dataset.open, open)
})
$("#outfit-grid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-open]")
  if (b) openProduct(b.dataset.open, b)
})
let searchTimer
$("#search").addEventListener("input", (e) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { filters.q = e.target.value; renderGrid() }, 150)
})
;[["#f-size", "size"], ["#f-color", "color"], ["#f-brand", "brand"], ["#f-price", "price"], ["#f-sort", "sort"]].forEach(([sel, key]) =>
  $(sel).addEventListener("change", (e) => { filters[key] = e.target.value; renderGrid() }))
const clearFilters = () => {
  Object.keys(filters).forEach(k => { filters[k] = "" })
  $("#search").value = ""
  ;["#f-size", "#f-color", "#f-brand", "#f-price", "#f-sort"].forEach(s => { $(s).value = "" })
  renderCategories(); renderGrid()
}
$("#clear-filters").addEventListener("click", clearFilters)
$("#product-grid").addEventListener("click", (e) => {
  if (e.target.closest("[data-clear]")) return clearFilters()
  const card = e.target.closest(".product-card")
  const open = card?.querySelector("[data-open]")
  if (open) openProduct(open.dataset.open, open)
})

// ========================
// FICHA DE PRODUCTO
// ========================

const dialog = $("#product-dialog")
let pdp = null // { product, size, color, qty, opener }

const firstAvailable = (p, size) => {
  const sizesWithStock = p.sizes.filter(s => p.colors.some(c => stockOf(p, s, c) > 0))
  const s = size && sizesWithStock.includes(size) ? size : (filters.size && sizesWithStock.includes(filters.size) ? filters.size : sizesWithStock[0] ?? p.sizes[0])
  const color = (filters.color && stockOf(p, s, filters.color) > 0 ? filters.color : p.colors.find(c => stockOf(p, s, c) > 0)) ?? p.colors[0]
  return { size: s, color }
}

const openProduct = (value, opener) => {
  const product = findProduct(value)
  if (!product || product.soldOut) return toast("Ese producto ya no está disponible.", "error")
  pdp = { product, ...firstAvailable(product), qty: 1, note: "", opener }
  renderProduct()
  dialog.showModal()
}

const renderProduct = () => {
  const p = pdp.product = findProduct(pdp.product.value) ?? pdp.product
  const available = stockOf(p, pdp.size, pdp.color)
  const inCart = unitsOfVariant(cart, p.value, pdp.size, pdp.color)
  const canAdd = Math.min(MAX_QUANTITY, available - inCart)
  pdp.qty = Math.max(1, Math.min(pdp.qty, Math.max(1, canAdd)))
  const stockText = available === 0 ? ["is-out", "Agotado en esta talla y color"]
    : canAdd <= 0 ? ["is-low", `Ya tienes en el carrito las ${available} que quedan`]
    : available <= settings.lowStockThreshold ? ["is-low", `¡Solo quedan ${available}!`]
    : ["is-ok", `✓ Disponible (${available} en tienda)`]

  const unit = priceFor(p, pdp.size)
  const offerHere = isOfferSize(p, pdp.size)
  $("#pdp-title").textContent = p.name
  $("#pdp-body").innerHTML = `
    <div class="pdp">
      <div>${productArt(p, iconOf(p), { color: pdp.color })}</div>
      <div style="display:grid;gap:1rem;align-content:start">
        <div>
          <p class="pdp__brand">${esc(p.brand)} · ${esc(categoryOf(p.category)?.name ?? "")} · ${esc(genderName(p.gender))}</p>
          <div style="display:flex;gap:.3rem;margin:.4rem 0">${tagBadges(p)}</div>
          <div class="pdp__price"><b>${money(unit)}</b>${offerHere ? `<s class="muted">${money(p.compareAt)}</s>` : ""}
            ${settings.exchangeRate ? `<span class="muted">${bs(unit)}</span>` : ""}</div>
          ${p.onSale ? `<p class="offer-note">${esc(p.offerNote || "Precio especial por tiempo limitado")}</p>${p.offerSizes?.length ? `<p class="offer-sizes">${esc(offerSizesText(p))}</p>` : ""}
            ${offerHere ? "" : `<p class="muted" style="font-size:.85rem">La talla ${esc(pdp.size)} no está en oferta: precio regular.</p>`}` : ""}
          <p class="muted">${esc(p.description)}</p>
        </div>
        <fieldset class="field">
          <legend>Talla${p.sizes.length > 1 ? "" : ""}: <b style="color:var(--text)">${esc(pdp.size)}</b></legend>
          <div class="pdp__options">${sortSizes(p.sizes).map(s => {
            const any = p.colors.some(c => stockOf(p, s, c) > 0)
            return `<button type="button" class="chip" data-size="${esc(s)}" aria-pressed="${s === pdp.size}" ${any ? "" : "disabled"} aria-label="Talla ${esc(s)}${any ? "" : ", agotada"}">${esc(s)}</button>`
          }).join("")}</div>
        </fieldset>
        <fieldset class="field">
          <legend>Color: <b style="color:var(--text)">${esc(pdp.color)}</b></legend>
          <div class="pdp__options">${p.colors.map(c => {
            const n = stockOf(p, pdp.size, c)
            return `<button type="button" class="chip" data-color="${esc(c)}" aria-pressed="${c === pdp.color}" ${n ? "" : "disabled"} aria-label="${esc(c)}${n ? "" : ", agotado en esta talla"}">${swatch(c)}</button>`
          }).join("")}</div>
        </fieldset>
        <p class="pdp__stock ${stockText[0]}" role="status">${stockText[1]}</p>
        <label class="field"><span>Notas (opcional)</span>
          <input id="pdp-note" maxlength="80" placeholder="Ej.: para regalo, sin etiqueta de precio" value="${esc(pdp.note)}">
        </label>
        <div style="display:flex;gap:.75rem;align-items:center;flex-wrap:wrap">
          <div class="qty" role="group" aria-label="Cantidad">
            <button type="button" data-qty="-1" aria-label="Quitar uno" ${pdp.qty <= 1 ? "disabled" : ""}>−</button>
            <output aria-live="polite">${pdp.qty}</output>
            <button type="button" data-qty="1" aria-label="Agregar uno" ${pdp.qty >= canAdd ? "disabled" : ""}>+</button>
          </div>
          <button type="button" class="btn btn--accent btn--big" id="pdp-add" style="flex:1" ${canAdd > 0 ? "" : "disabled"}>
            Agregar · ${money(unit * pdp.qty)}
          </button>
        </div>
        <p class="muted" style="font-size:.82rem">SKU ${esc(p.sku)} · Cambios en 7 días con la etiqueta puesta.</p>
      </div>
    </div>`
}

dialog.addEventListener("click", (e) => {
  if (e.target === dialog || e.target.closest("[data-close]")) return dialog.close()
  if (!pdp) return
  const noteInput = $("#pdp-note"); if (noteInput) pdp.note = noteInput.value
  const size = e.target.closest("[data-size]")
  const color = e.target.closest("[data-color]")
  const qty = e.target.closest("[data-qty]")
  if (size) {
    pdp.size = size.dataset.size
    if (stockOf(pdp.product, pdp.size, pdp.color) === 0) pdp.color = pdp.product.colors.find(c => stockOf(pdp.product, pdp.size, c) > 0) ?? pdp.color
    renderProduct(); $(`[data-size="${CSS.escape(pdp.size)}"]`)?.focus()
  }
  else if (color) { pdp.color = color.dataset.color; renderProduct(); $(`[data-color="${CSS.escape(pdp.color)}"]`)?.focus() }
  else if (qty) { pdp.qty += Number(qty.dataset.qty); renderProduct(); $(`[data-qty="${qty.dataset.qty}"]`)?.focus() }
  else if (e.target.closest("#pdp-add")) {
    cart = addToCart(cart, { value: pdp.product.value, size: pdp.size, color: pdp.color, note: pdp.note, quantity: pdp.qty })
    saveCart()
    dialog.close()
    toast(`✓ ${pdp.product.name} (${pdp.size}, ${pdp.color}) al carrito`, "ok")
    $("#cart-open").classList.remove("bump"); void $("#cart-open").offsetWidth; $("#cart-open").classList.add("bump")
  }
})
dialog.addEventListener("close", () => { pdp?.opener?.focus(); pdp = null })

// ========================
// CARRITO Y PEDIDO
// ========================

const drawer = $("#cart")
let step = 1                 // 1 carrito · 2 datos · 3 confirmado
let lastOrder = null
let lastFocus = null
const form = { name: "", phone: "", type: "delivery", address: "", reference: "", paymentMethod: "pago-movil", paymentRef: "", notes: "", usePoints: false, ...(getData(CUSTOMER_KEY) ?? {}) }

const renderCartCount = () => { $("#cart-count").textContent = countUnits(cart) }

const openCart = () => {
  lastFocus = document.activeElement
  if (step === 3) step = 1
  renderCart()
  drawer.classList.add("is-open"); $("#cart-backdrop").classList.add("is-open")
  document.body.style.overflow = "hidden"
  drawer.focus()
}
const closeCart = () => {
  drawer.classList.remove("is-open"); $("#cart-backdrop").classList.remove("is-open")
  document.body.style.overflow = ""
  lastFocus?.focus()
}
$("#cart-open").addEventListener("click", openCart)
$("#cart-close").addEventListener("click", closeCart)
$("#cart-backdrop").addEventListener("click", closeCart)
drawer.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return closeCart()
  if (e.key !== "Tab") return
  // Mantener el foco dentro del carrito
  const items = $$('button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex="0"]', drawer).filter(x => x.offsetParent !== null)
  if (!items.length) return
  const first = items[0], last = items.at(-1)
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
})

const totalsHTML = (t) => `
  <div class="totals">
    <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
    ${t.deliveryFee ? `<div><span>Delivery</span><span>${money(t.deliveryFee)}</span></div>` : ""}
    ${t.pointsDiscount ? `<div class="is-discount"><span>Descuento Puntos (${Math.round(pointsCard.discount * 100)}%)</span><span>−${money(t.pointsDiscount)}</span></div>` : ""}
    <div class="is-total"><span>Total</span><span>${money(t.total)}</span></div>
    ${settings.exchangeRate ? `<div class="bs"><span>${bs(t.total)} · tasa BCV ${settings.exchangeRate}</span></div>` : ""}
  </div>`

const renderSteps = () => {
  $$("#cart-steps span").forEach((s, i) => {
    s.classList.toggle("done", i + 1 < step)
    if (i + 1 === step) s.setAttribute("aria-current", "step"); else s.removeAttribute("aria-current")
  })
}

const renderCart = () => {
  renderSteps()
  const body = $("#cart-body"), foot = $("#cart-foot")
  if (step === 3 && lastOrder) return renderConfirmation(body, foot)
  const t = computeTotals({ cart, type: step === 2 ? form.type : "pickup", usePoints: form.usePoints, phone: form.phone }, settings)

  if (!t.lines.length) {
    step = 1; renderSteps()
    $("#cart-title").textContent = "Tu carrito"
    body.innerHTML = `<div class="empty-state">Tu carrito está vacío.<br>Empieza por la Franela Águila, la favorita de la casa.</div>`
    foot.innerHTML = `<button type="button" class="btn btn--accent btn--block" data-go-catalog>Ver catálogo</button>`
    return
  }

  if (step === 1) {
    $("#cart-title").textContent = "Tu carrito"
    body.innerHTML = t.lines.map(l => {
      const p = findProduct(l.value)
      const wantedVariant = t.lines.filter(x => x.value === l.value && x.size === l.size && x.color === l.color).reduce((a, x) => a + x.quantity, 0)
      return `<div class="cart-line">
          ${productArt(p, iconOf(p), { small: true, color: l.color })}
          <div>
            <p class="cart-line__name">${esc(l.name)}</p>
            <p class="cart-line__meta"><span>Talla ${esc(l.size)}</span><span>${swatch(l.color)}</span>${l.note ? `<span>“${esc(l.note)}”</span>` : ""}</p>
            ${wantedVariant > l.available ? `<p class="cart-line__warn">⚠ ${l.available ? `Solo quedan ${l.available}` : "Se agotó"}: ajusta la cantidad</p>` : ""}
            <button type="button" class="link-btn" data-remove="${esc(l.key)}">Quitar</button>
          </div>
          <div class="cart-line__side">
            <b>${money(l.lineTotal)}</b>
            <div class="qty" role="group" aria-label="Cantidad de ${esc(l.name)}">
              <button type="button" data-line="${esc(l.key)}" data-delta="-1" aria-label="Quitar uno">−</button>
              <output>${l.quantity}</output>
              <button type="button" data-line="${esc(l.key)}" data-delta="1" aria-label="Agregar uno" ${wantedVariant >= l.available ? "disabled" : ""}>+</button>
            </div>
          </div>
        </div>`
    }).join("")
    foot.innerHTML = `${totalsHTML(t)}
      <p class="muted" style="font-size:.8rem">El delivery ($${Number(settings.deliveryFee).toFixed(2)}) se suma en el siguiente paso si lo eliges.</p>
      <button type="button" class="btn btn--accent btn--big btn--block" data-next ${t.stockIssues.length || !settings.ordersOpen ? "disabled" : ""}>
        ${settings.ordersOpen ? "Continuar" : "Pedidos online en pausa"}
      </button>`
    return
  }

  // Paso 2: datos del cliente
  $("#cart-title").textContent = "Tus datos"
  const pts = getPoints(form.phone)
  const method = business.paymentMethods.find(m => m.id === form.paymentMethod)
  body.innerHTML = `
    <form id="order-form" novalidate style="display:grid;gap:1rem">
      <label class="field"><span>Nombre y apellido</span><input name="name" required autocomplete="name" value="${esc(form.name)}"></label>
      <label class="field"><span>Teléfono (WhatsApp)</span><input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="0414-1234567" value="${esc(form.phone)}"></label>
      <fieldset class="field"><legend>¿Cómo lo quieres?</legend>
        <div class="option-cards">${Object.entries(fulfillmentTypes).map(([id, f]) => `
          <label class="option-card"><input type="radio" name="type" value="${id}" ${form.type === id ? "checked" : ""}>
            <span><b>${esc(f.name)}${id === "delivery" ? ` · ${money(settings.deliveryFee)}` : ""}</b><small>${esc(f.hint)}</small></span></label>`).join("")}
        </div>
      </fieldset>
      ${form.type === "delivery" ? `
        <label class="field"><span>Dirección de entrega</span><textarea name="address" required rows="2" autocomplete="street-address" placeholder="Urbanización, calle, casa / edificio">${esc(form.address)}</textarea></label>
        <label class="field"><span>Punto de referencia (opcional)</span><input name="reference" value="${esc(form.reference)}" placeholder="Frente a la panadería…"></label>` : ""}
      ${form.type === "tienda" ? `<p class="pay-details">Te apartamos todo en el probador por 24 h. Pagas en la tienda después de probártelo (o paga ahora para que quede listo).</p>` : ""}
      <fieldset class="field"><legend>Forma de pago</legend>
        <div class="option-cards option-cards--grid">${business.paymentMethods.map(m => `
          <label class="option-card"><input type="radio" name="paymentMethod" value="${m.id}" ${form.paymentMethod === m.id ? "checked" : ""}><span><b>${esc(m.name)}</b></span></label>`).join("")}
        </div>
      </fieldset>
      <div class="pay-details"><b>${esc(method.name)}</b><br>${esc(settings.paymentDetails[method.id] ?? "")}
        ${method.id === "pago-movil" && settings.exchangeRate ? `<br>Monto: <b>${bs(t.total)}</b>` : ""}</div>
      ${method.needsRef ? `<label class="field"><span>Últimos dígitos de la referencia (opcional)</span>
        <input name="paymentRef" inputmode="numeric" maxlength="12" value="${esc(form.paymentRef)}" placeholder="Puedes enviarla después por WhatsApp"></label>` : ""}
      ${pts ? `<div class="points-box">
          <b>Tienes ${pts.count} de ${pts.goal} Puntos</b>
          ${pts.count >= pts.goal
            ? `<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="usePoints" ${form.usePoints ? "checked" : ""}> Usar mi ${esc(pointsCard.prizeText)}</label>`
            : `<span class="muted" style="font-size:.85rem">${t.total >= pointsCard.minOrder ? "Esta compra te suma 1 punto ✓" : `Compras de $${pointsCard.minOrder} o más suman 1 punto.`}</span>`}
        </div>` : ""}
      <label class="field"><span>Notas para la tienda (opcional)</span><textarea name="notes" rows="2" maxlength="300">${esc(form.notes)}</textarea></label>
      <p class="field-error" id="order-error" role="alert"></p>
    </form>`
  foot.innerHTML = `${totalsHTML(t)}
    <div style="display:flex;gap:.5rem">
      <button type="button" class="btn" data-back>← Atrás</button>
      <button type="submit" form="order-form" class="btn btn--accent btn--big" style="flex:1" id="send-order">Enviar pedido · ${money(t.total)}</button>
    </div>`
}

const readForm = () => {
  const f = $("#order-form")
  if (!f) return
  const data = new FormData(f)
  ;["name", "phone", "type", "address", "reference", "paymentMethod", "paymentRef", "notes"].forEach(k => { if (data.has(k)) form[k] = data.get(k) })
  form.usePoints = data.has("usePoints")
}

$("#cart").addEventListener("click", (e) => {
  const t = e.target
  if (t.closest("[data-go-catalog]")) { closeCart(); location.hash = "#catalogo"; return }
  if (t.closest("[data-remove]")) { cart = removeFromCart(cart, t.closest("[data-remove]").dataset.remove); saveCart(); return renderCart() }
  const q = t.closest("[data-line]")
  if (q) { cart = changeQuantity(cart, q.dataset.line, Number(q.dataset.delta)); saveCart(); renderCart(); return }
  if (t.closest("[data-next]")) { step = 2; renderCart(); $("#order-form input[name=name]")?.focus(); return }
  if (t.closest("[data-back]")) { readForm(); step = 1; renderCart(); return }
  if (t.closest("[data-track]")) { closeCart(); location.hash = "#seguimiento"; return }
})

// Cambiar tipo, pago o puntos re-dibuja (cambian los totales y campos)
$("#cart").addEventListener("change", (e) => {
  if (["type", "paymentMethod", "usePoints"].includes(e.target.name)) {
    readForm(); renderCart()
    $(`#order-form [name="${e.target.name}"]${e.target.type === "radio" ? `[value="${e.target.value}"]` : ""}`)?.focus()
  }
})
// Al escribir el teléfono, mostrar los puntos cuando el número esté completo
$("#cart").addEventListener("focusout", (e) => {
  if (e.target.name === "phone") {
    const before = pointsKey(form.phone)
    readForm()
    if (pointsKey(form.phone) !== before) renderCart()
  }
})

$("#cart").addEventListener("submit", async (e) => {
  e.preventDefault()
  readForm()
  const err = $("#order-error")
  err.textContent = ""
  const button = $("#send-order")
  button.disabled = true
  button.textContent = "Enviando…"
  try {
    const order = await submitOrder({ ...form, items: cart, source: "web" })
    saveData(CUSTOMER_KEY, { name: form.name, phone: form.phone, type: form.type, address: form.address, reference: form.reference, paymentMethod: form.paymentMethod })
    const mine = getData(MY_ORDERS_KEY) ?? []
    saveData(MY_ORDERS_KEY, [order.id, ...mine].slice(0, 10))
    cart = []; saveCart()
    form.usePoints = false; form.paymentRef = ""; form.notes = ""
    lastOrder = order
    step = 3
    renderCart()
    renderTracking()
  } catch (error) {
    err.textContent = error.message
    button.disabled = false
    button.textContent = "Enviar pedido"
    catalog = getCatalog()
  }
})

const renderConfirmation = (body, foot) => {
  const o = lastOrder
  $("#cart-title").textContent = "¡Pedido enviado!"
  const waText = encodeURIComponent(`Hola, Rafa Shop. Acabo de hacer el pedido ${formatOrderNumber(o.number)} por ${money(o.total)} (${methodName(o.paymentMethod)}).`)
  body.innerHTML = `
    <div class="order-sent on-light">
      <img src="assets/img/rafashop-aguila.svg" alt="" width="130" height="107" style="margin-inline:auto">
      <h3 style="font-size:2rem">${formatOrderNumber(o.number)}</h3>
      <p>Gracias, <b>${esc(o.customer.name)}</b>. Recibimos tu pedido: <b>${esc(typeInfo(o.type).name)}</b>.</p>
      <p class="muted">Te avisaremos por WhatsApp. Puedes seguirlo aquí mismo en tiempo real.</p>
    </div>
    ${totalsHTML(o)}
    <div class="pay-details"><b>Pago: ${esc(methodName(o.paymentMethod))}</b><br>${esc(settings.paymentDetails[o.paymentMethod] ?? "")}<br>
      <span class="muted">La tienda confirma el pago y empieza a preparar tu pedido.</span></div>`
  foot.innerHTML = `
    <button type="button" class="btn btn--accent btn--big btn--block" data-track>Seguir mi pedido</button>
    <a class="btn btn--block" href="${business.whatsappLink}?text=${waText}" target="_blank" rel="noopener">Enviar comprobante por WhatsApp</a>`
}

// ========================
// SEGUIMIENTO
// ========================

const myOrders = () => (getData(MY_ORDERS_KEY) ?? []).map(getOrder).filter(Boolean)

const renderTracking = () => {
  const orders = myOrders().filter(o => o.status !== "entregado" || Date.now() - new Date(o.updatedAt ?? o.createdAt) < 864e5).slice(0, 4)
  $("#seguimiento").hidden = !orders.length
  $("#nav-orders").hidden = !orders.length
  if (!orders.length) return
  const reviewed = getData(REVIEWED_KEY) ?? []
  $("#track-list").innerHTML = orders.map(o => {
    const flow = ORDER_FLOW[o.type]
    const current = flow.indexOf(o.status)
    const steps = o.status === "cancelado"
      ? `<p class="badge badge--st-cancelado">Pedido cancelado${o.cancelReason ? ": " + esc(o.cancelReason) : ""}</p>`
      : `<ol class="track-steps">${flow.map((s, i) => {
          const time = s === "nuevo" ? o.createdAt : o.times?.[s]
          return `<li class="${i < current || (i === current && i === flow.length - 1) ? "done" : i === current ? "current" : ""}" ${i === current ? 'aria-current="step"' : ""}>
            ${esc(statusLabel(s, o.type))}${time && i <= current ? `<time>${formatTime(time)}</time>` : ""}</li>`
        }).join("")}</ol>`
    const canReview = o.status === "entregado" && !reviewed.includes(o.id)
    return `<article class="tracker">
        <div class="tracker__head">
          <h3>${formatOrderNumber(o.number)} · ${esc(typeInfo(o.type).name)}</h3>
          <span class="badge ${o.paymentStatus === "confirmado" ? "badge--paid" : "badge--pending"}">${o.paymentStatus === "confirmado" ? "✓ Pago confirmado" : "Pago por confirmar"}</span>
        </div>
        ${steps}
        <p class="muted" style="font-size:.88rem">${o.items.map(l => `${l.quantity}× ${esc(l.name)} (${esc(l.size)}, ${esc(l.color)})`).join(" · ")} — <b style="color:var(--text)">${money(o.total)}</b></p>
        ${o.pointEarned ? `<p class="badge badge--paid">+1 punto</p>` : ""}
        ${canReview ? reviewForm(o) : ""}
      </article>`
  }).join("")
}

const reviewForm = (o) => `
  <form class="review-form" data-review="${esc(o.id)}" style="display:grid;gap:.6rem;border-top:1px dashed var(--line);padding-top:1rem">
    <b>¿Qué tal tu compra?</b>
    <div class="star-input" role="group" aria-label="Calificación">${[1, 2, 3, 4, 5].map(n =>
      `<button type="button" data-star="${n}" aria-pressed="${n <= 5}" aria-label="${n} estrella${n > 1 ? "s" : ""}">★</button>`).join("")}</div>
    <input type="hidden" name="stars" value="5">
    <label class="field"><span>Cuéntanos (opcional)</span><textarea name="text" rows="2" maxlength="300"></textarea></label>
    <button class="btn btn--accent" type="submit">Enviar reseña</button>
  </form>`

$("#track-list").addEventListener("click", (e) => {
  const star = e.target.closest("[data-star]")
  if (!star) return
  const formEl = star.closest("form")
  const n = Number(star.dataset.star)
  formEl.stars.value = n
  $$("[data-star]", formEl).forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.star) <= n)))
})
$("#track-list").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = e.target.closest("[data-review]")
  const order = getOrder(f.dataset.review)
  addReview({ orderNumber: order?.number, stars: f.stars.value, text: f.text.value, name: order?.customer.name.split(" ")[0] })
  saveData(REVIEWED_KEY, [...(getData(REVIEWED_KEY) ?? []), f.dataset.review])
  toast("¡Gracias por tu reseña!", "ok")
  renderTracking(); renderReviews()
})

// ========================
// PUNTOS
// ========================

const renderPointsGrid = (count) => {
  $("#points-grid").innerHTML = Array.from({ length: pointsCard.goal }, (_, i) =>
    `<span class="${i < count ? "on" : ""}" style="animation-delay:${i * 60}ms">${i < count ? "" : i + 1}</span>`).join("")
}

$("#points-form").addEventListener("submit", (e) => {
  e.preventDefault()
  const phone = $("#points-phone").value
  const pts = getPoints(phone)
  const out = $("#points-result")
  if (!pts) { out.textContent = "Escribe un teléfono válido, por ejemplo 0414-1234567."; renderPointsGrid(0); return }
  renderPointsGrid(Math.min(pts.count, pointsCard.goal))
  out.innerHTML = pts.count >= pts.goal
    ? `<b>¡Tienes ${pts.count} puntos!</b> Ganaste ${esc(pointsCard.prizeText)}. Márcalo al hacer el pedido.`
    : pts.count ? `Tienes <b>${pts.count} de ${pts.goal}</b> puntos. Te faltan ${pts.goal - pts.count} para tu descuento.`
    : `Aún no tienes puntos con ese número. ¡Tu primera compra de $${pointsCard.minOrder}+ suma el primero!`
})

// ========================
// RESEÑAS
// ========================

const renderReviews = () => {
  const list = getReviews().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8)
  const avg = list.length ? list.reduce((a, r) => a + r.stars, 0) / list.length : 0
  $("#reviews-avg").textContent = list.length ? `★ ${avg.toFixed(1)} de 5 · ${getReviews().length} reseñas (de demostración)` : ""
  $("#reviews").innerHTML = list.map(r => `
    <article class="review">
      <span class="stars" aria-label="${r.stars} de 5 estrellas">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span>
      <p>${esc(r.text || "¡Excelente!")}</p>
      <footer>${esc(r.name)}${r.orderNumber ? ` · pedido ${formatOrderNumber(r.orderNumber)}` : ""}</footer>
    </article>`).join("")
}

// ========================
// MENÚ: marca la sección que se está viendo
// ========================

const siteNav = $(".site-nav")
const markSection = () => {
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
  const line = atEnd ? Infinity : window.innerHeight * .4
  // La última sección visible cuyo inicio ya pasó la línea (el orden del menú no es el de la página)
  let active = null, best = -Infinity
  $$("a", siteNav).forEach(a => {
    const sec = $(a.getAttribute("href"))
    if (!sec || sec.hidden) return
    const { top } = sec.getBoundingClientRect()
    if (top <= line && top > best) { best = top; active = a }
  })
  const previous = $("[aria-current]", siteNav)
  if (active === previous) return
  previous?.removeAttribute("aria-current")
  if (!active) return
  active.setAttribute("aria-current", "location")
  // En el teléfono el menú se desliza: centra el enlace activo
  siteNav.scrollTo({ left: active.offsetLeft - siteNav.offsetLeft - (siteNav.clientWidth - active.offsetWidth) / 2 })
}
let markPending = false
const queueMark = () => {
  if (markPending) return
  markPending = true
  requestAnimationFrame(() => { markPending = false; markSection() })
}
window.addEventListener("scroll", queueMark, { passive: true })
window.addEventListener("resize", queueMark)

// ========================
// TIEMPO REAL
// ========================

subscribe((name) => {
  if (["settings", "products", "categories", "all"].includes(name)) {
    settings = getSettings()
    catalog = getCatalog()
    renderStatus(); renderCatalog(); renderCartCount()
    if (drawer.classList.contains("is-open") && step !== 3) { readForm(); renderCart() }
    if (pdp && dialog.open) renderProduct()
  }
  if (["orders", "all"].includes(name)) renderTracking()
  if (["reviews", "all"].includes(name)) renderReviews()
  if (name === "all") { cart = Array.isArray(getData(CART_KEY)) ? getData(CART_KEY) : []; renderCartCount() }
})
// El estado abierto/cerrado cambia con la hora
setInterval(renderStatus, 60000)

renderStatic()
renderStatus()
renderCatalog()
renderCartCount()
renderTracking()
renderReviews()
markSection()
