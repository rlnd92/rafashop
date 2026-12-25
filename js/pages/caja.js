// caja.js
// Punto de venta (PC fijo en la tienda): pedidos online y de vendedores por estado
// (Nuevos → Preparando → Listos → En camino → Entregados), verificación de pagos
// (Pago móvil, Zelle, Binance, efectivo), venta presencial con carrito, puntos de
// clientes, ticket de 80 mm y cierre de caja del día.

import {
  getSettings, getOrders, getOrder, advanceOrder, revertOrder, cancelOrder, confirmPayment, ORDER_FLOW, statusLabel,
  getCatalog, findProduct, findBySku, getCategories, stockOf, computeTotals, submitOrder, getPoints, addPoints, pointsKey,
  getDaySummary, closeRegister, getClosures, getAllPoints, subscribe, seedDemo, isSameDay
} from "../core/api.js"
import { addToCart, changeQuantity, removeFromCart, unitsOfVariant } from "../core/cart.js"
import { formatPrice as money, formatBs, formatOrderNumber, formatTime, formatElapsed, escapeHTML as esc } from "../core/format.js"
import { initTheme, mountThemeToggle } from "../core/theme.js"
import {
  $, $$, toast, setupTabs, productArt, swatch, typeBadge, payBadge, sourceLabel, methodName,
  ticketHTML, printHTML, pickVariant
} from "../core/ui.js"
import { business, pointsCard } from "../data/data.js"

seedDemo()
initTheme()
mountThemeToggle($("#demo-banner"))

let current = "pedidos"
const iconOf = (p) => getCategories().find(c => c.id === p.category)?.icon ?? "🛍️"
const rate = () => getSettings().exchangeRate

// ========================
// SONIDO (aviso de pedido nuevo)
// ========================

let soundOn = false
let audio = null
const beep = () => {
  if (!soundOn || !audio) return
  const now = audio.currentTime
  ;[0, 0.18].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain()
    o.frequency.value = i ? 1046 : 784
    g.gain.setValueAtTime(0.0001, now + t)
    g.gain.exponentialRampToValueAtTime(0.25, now + t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.16)
    o.connect(g).connect(audio.destination); o.start(now + t); o.stop(now + t + 0.17)
  })
}
$("#sound-toggle").addEventListener("click", (e) => {
  soundOn = !soundOn
  if (soundOn && !audio) audio = new (window.AudioContext || window.webkitAudioContext)()
  e.currentTarget.setAttribute("aria-pressed", String(soundOn))
  e.currentTarget.textContent = soundOn ? "🔔 Sonido activo" : "🔕 Activar sonido"
  beep()
})

// ========================
// CABECERA
// ========================

const renderHeader = () => {
  const orders = getOrders()
  const active = orders.filter(o => !["entregado", "cancelado"].includes(o.status))
  const pending = orders.filter(o => o.status !== "cancelado" && o.paymentStatus !== "confirmado")
  $("#stat-active").textContent = active.length
  $("#stat-pending").textContent = money(pending.reduce((a, o) => a + o.total, 0))
  $("#stat-total").textContent = money(getDaySummary().sales)
  const fresh = orders.filter(o => o.status === "nuevo").length
  $("#badge-new").hidden = !fresh; $("#badge-new").textContent = fresh
}
const tick = () => { $("#panel-clock").textContent = new Date().toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" }) }

// ========================
// PEDIDOS POR ESTADO
// ========================

const COLUMNS = [
  { status: "nuevo", title: "🆕 Nuevos" },
  { status: "preparando", title: "📦 Preparando" },
  { status: "listo", title: "✅ Listos" },
  { status: "encamino", title: "🛵 En camino" },
  { status: "entregado", title: "🏁 Entregados hoy" }
]
let seen = null   // ids ya vistos (para resaltar y sonar con los nuevos)

const nextLabel = (o) => {
  const flow = ORDER_FLOW[o.type]
  const next = flow[flow.indexOf(o.status) + 1]
  if (!next) return null
  return { preparando: "📦 Preparar", listo: "✅ Listo", encamino: "🛵 Despachar", entregado: o.type === "pickup" ? "🤝 Retirado" : "🏁 Entregado" }[next]
}

const orderCard = (o, fresh) => {
  const next = nextLabel(o)
  return `<article class="order-card${fresh ? " is-new" : ""}" aria-label="Pedido ${formatOrderNumber(o.number)}">
      <div class="order-card__head"><b>${formatOrderNumber(o.number)}</b><small class="muted">${formatElapsed(o.createdAt)}</small></div>
      <div class="order-card__meta">${typeBadge(o.type)} <span class="badge">${esc(sourceLabel(o))}</span></div>
      <div><b>${esc(o.customer.name)}</b>${o.customer.phone ? ` · <span class="muted">${esc(o.customer.phone)}</span>` : ""}
        ${o.address ? `<br><small>📍 ${esc(o.address)}</small>` : ""}${o.notes ? `<br><small>📝 ${esc(o.notes)}</small>` : ""}</div>
      <div class="order-card__items">${o.items.map(l => `${l.quantity}× ${esc(l.name)} <span class="muted">· ${esc(l.size)} · ${esc(l.color)}</span>${l.note ? `<br><small class="muted">“${esc(l.note)}”</small>` : ""}`).join("<br>")}</div>
      <div class="order-card__foot">
        <span class="order-card__total">${money(o.total)}</span>
        ${payBadge(o)}
      </div>
      ${o.paymentRef ? `<small class="muted">Ref. ${esc(o.paymentRef)}</small>` : ""}
      <div class="order-card__actions">
        ${o.paymentStatus !== "confirmado" ? `<button type="button" class="btn btn--sm btn--hot" data-pay="${o.id}">💳 Verificar pago</button>` : ""}
        ${next ? `<button type="button" class="btn btn--sm btn--accent" data-advance="${o.id}">${next}</button>` : ""}
        ${ORDER_FLOW[o.type].indexOf(o.status) > 0 ? `<button type="button" class="btn btn--sm" data-revert="${o.id}" aria-label="Volver un paso">↩</button>` : ""}
        <button type="button" class="btn btn--sm" data-print="${o.id}" aria-label="Imprimir ticket">🖨</button>
        ${o.status !== "entregado" ? `<button type="button" class="btn btn--sm btn--danger" data-cancel="${o.id}" aria-label="Anular pedido">✕</button>` : ""}
      </div>
    </article>`
}

const renderBoard = () => {
  const orders = getOrders().filter(o => o.status !== "cancelado").sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const isFirst = seen === null
  const ids = new Set(orders.map(o => o.id))
  const freshIds = isFirst ? new Set() : new Set(orders.filter(o => !seen.has(o.id)).map(o => o.id))
  if (freshIds.size) { beep(); toast(`🆕 ${freshIds.size === 1 ? "Pedido nuevo" : `${freshIds.size} pedidos nuevos`}`, "ok") }
  seen = ids
  $("#view-pedidos").innerHTML = COLUMNS.map(col => {
    let list = orders.filter(o => o.status === col.status)
    if (col.status === "entregado") list = list.filter(o => isSameDay(o.times?.entregado ?? o.updatedAt ?? o.createdAt)).reverse().slice(0, 12)
    return `<section class="column" data-status="${col.status}" aria-label="${col.title}">
        <div class="column__head"><h2>${col.title}</h2><span class="count-badge" style="background:var(--surface-3);color:var(--text)">${list.length}</span></div>
        ${list.map(o => orderCard(o, freshIds.has(o.id))).join("") || `<p class="empty">Sin pedidos</p>`}
      </section>`
  }).join("")
}

$("#view-pedidos").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.advance) { const o = advanceOrder(b.dataset.advance); toast(`${formatOrderNumber(o.number)} → ${statusLabel(o.status, o.type)}`, "ok") }
  else if (b.dataset.revert) revertOrder(b.dataset.revert)
  else if (b.dataset.pay) return openPay(b.dataset.pay)
  else if (b.dataset.print) return printHTML(ticketHTML(getOrder(b.dataset.print), { rate: rate() }))
  else if (b.dataset.cancel) {
    const o = getOrder(b.dataset.cancel)
    const reason = prompt(`¿Anular el pedido ${formatOrderNumber(o.number)}? El stock vuelve al inventario.\nMotivo:`, "")
    if (reason === null) return
    cancelOrder(o.id, reason); toast("Pedido anulado · stock devuelto", "ok")
  }
  render()
})

// ========================
// VERIFICAR PAGO
// ========================

const payDialog = $("#pay-dialog")
let payingId = null
const openPay = (id) => {
  const o = getOrder(id)
  payingId = id
  const r = rate()
  $("#pay-body").innerHTML = `
    <p><b>${formatOrderNumber(o.number)}</b> · ${esc(o.customer.name)}</p>
    <div class="totals"><div class="is-total"><span>Monto</span><span>${money(o.total)}</span></div>${r ? `<div class="bs"><span>${formatBs(o.total, r)}</span></div>` : ""}</div>
    <label class="field"><span>Forma de pago</span><select name="method">${business.paymentMethods.map(m => `<option value="${m.id}" ${m.id === o.paymentMethod ? "selected" : ""}>${m.icon} ${esc(m.name)}</option>`).join("")}</select></label>
    <label class="field"><span>Referencia</span><input name="ref" inputmode="numeric" maxlength="12" value="${esc(o.paymentRef)}" placeholder="Compárala con el banco / la app"></label>
    <p class="demo-info">Revisa que el pago llegó (banco, Zelle o Binance) antes de confirmar.
      ${o.pointsKey ? `<br>⭐ Cliente con puntos: ${o.total >= pointsCard.minOrder ? "esta compra le suma 1 punto" : `compra menor a $${pointsCard.minOrder}, no suma punto`}${o.pointsUsed ? ` · usa su descuento (se descuentan ${pointsCard.goal} puntos)` : ""}.` : ""}</p>`
  payDialog.showModal()
  $("#pay-body [name=ref]").focus()
}
payDialog.addEventListener("click", (e) => { if (e.target === payDialog || e.target.closest("[data-close]")) payDialog.close() })
$("#pay-form").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = e.target
  const o = confirmPayment(payingId, { method: f.method.value, ref: f.ref.value })
  payDialog.close()
  toast(o.pointEarned ? `✓ Pago confirmado · +1 punto para ${o.customer.name}` : "✓ Pago confirmado", "ok")
  render()
})

// ========================
// VENTA EN TIENDA (carrito presencial)
// ========================

let posCart = []
let posCat = ""
let posMethod = "efectivo"

const renderPosCatalog = () => {
  const q = $("#pos-search").value.trim().toLowerCase()
  const cats = getCategories()
  $("#pos-cats").innerHTML = [{ id: "", icon: "🛍️", name: "Todo" }, ...cats].map(c =>
    `<button type="button" class="chip" data-pos-cat="${c.id}" aria-pressed="${posCat === c.id}">${c.icon} ${esc(c.name)}</button>`).join("")
  const list = getCatalog().filter(p => (!posCat || p.category === posCat) && (!q || `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(q)))
  $("#pos-grid").innerHTML = list.map(p => `
    <button type="button" class="pos-item" data-pos-add="${p.value}" ${p.totalStock ? "" : "disabled"}>
      ${productArt(p, iconOf(p))}
      <b>${esc(p.name)}</b>
      <span><span>${money(p.price)}</span><span>${p.totalStock ? `${p.totalStock} u` : "Sin stock"}</span></span>
    </button>`).join("") || `<p class="muted">Sin resultados.</p>`
}

const addToPos = async (product) => {
  const pick = await pickVariant(product, { icon: iconOf(product), stockOf, inCart: (s, c) => unitsOfVariant(posCart, product.value, s, c) })
  if (!pick) return
  posCart = addToCart(posCart, { value: product.value, ...pick })
  renderPosCart()
  toast(`+ ${product.name} (${pick.size}, ${pick.color})`, "ok")
}

const renderPosCart = () => {
  const phone = $("#pos-phone").value
  const pts = getPoints(phone)
  const usePoints = $("#pos-use-points")?.checked ?? false
  const t = computeTotals({ cart: posCart, type: "tienda", usePoints: usePoints && pts?.count >= pointsCard.goal, phone })
  const r = rate()
  $("#pos-lines").innerHTML = t.lines.map(l => `
    <div class="pos-line">
      <div><b>${esc(l.name)}</b><br><small class="muted">${esc(l.size)} · ${swatch(l.color)}${l.note ? ` · “${esc(l.note)}”` : ""}</small></div>
      <div style="display:grid;justify-items:end;gap:.3rem"><b>${money(l.lineTotal)}</b>
        <div class="qty" role="group" aria-label="Cantidad de ${esc(l.name)}">
          <button type="button" data-pos-line="${esc(l.key)}" data-d="-1" aria-label="Quitar uno">−</button><output>${l.quantity}</output>
          <button type="button" data-pos-line="${esc(l.key)}" data-d="1" aria-label="Agregar uno" ${unitsOfVariant(posCart, l.value, l.size, l.color) >= l.available ? "disabled" : ""}>+</button>
        </div></div>
    </div>`).join("") || `<p class="muted">Toca un producto o escanea su código para agregarlo.</p>`
  $("#pos-points").innerHTML = pts ? `<div class="points-box"><b>⭐ ${pts.count}/${pts.goal} puntos</b>
      ${pts.count >= pts.goal ? `<label class="check"><input type="checkbox" id="pos-use-points" ${usePoints ? "checked" : ""}> Usar ${esc(pointsCard.prizeText)}</label>`
        : `<small class="muted">${t.total >= pointsCard.minOrder ? "Esta compra suma 1 punto" : `Desde $${pointsCard.minOrder} suma 1 punto`}</small>`}</div>` : ""
  $("#pos-methods").innerHTML = business.paymentMethods.map(m =>
    `<button type="button" class="chip" data-method="${m.id}" aria-pressed="${posMethod === m.id}">${m.icon} ${esc(m.name)}</button>`).join("")
  $("#pos-ref-field").hidden = !business.paymentMethods.find(m => m.id === posMethod)?.needsRef
  $("#pos-totals").innerHTML = `<div class="totals">
      <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      ${t.pointsDiscount ? `<div class="is-discount"><span>Descuento puntos</span><span>−${money(t.pointsDiscount)}</span></div>` : ""}
      <div class="is-total"><span>Total</span><span>${money(t.total)}</span></div>
      ${r ? `<div class="bs"><span>${formatBs(t.total, r)}</span></div>` : ""}</div>`
  $("#pos-charge").disabled = !t.lines.length || t.stockIssues.length > 0
  $("#pos-charge").textContent = t.lines.length ? `Cobrar ${money(t.total)}` : "Cobrar"
}

$("#pos-search").addEventListener("input", renderPosCatalog)
$("#pos-search").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return
  e.preventDefault()
  // Lector de código de barras: escribe el SKU y manda Enter
  const code = e.target.value.trim()
  const bySku = findBySku(code)
  const list = $$("#pos-grid [data-pos-add]:not([disabled])")
  const product = bySku ?? (list.length === 1 ? findProduct(list[0].dataset.posAdd) : null)
  if (product && !product.soldOut) { e.target.value = ""; renderPosCatalog(); addToPos(product) }
  else if (code) toast("No encontré ese código", "error")
})
$("#view-venta").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return
  if (b.dataset.posCat !== undefined) { posCat = b.dataset.posCat; renderPosCatalog() }
  else if (b.dataset.posAdd) addToPos(findProduct(b.dataset.posAdd))
  else if (b.dataset.posLine) { posCart = changeQuantity(posCart, b.dataset.posLine, Number(b.dataset.d)); renderPosCart() }
  else if (b.dataset.method) { posMethod = b.dataset.method; renderPosCart(); $(`[data-method="${posMethod}"]`)?.focus() }
  else if (b.id === "pos-clear") { posCart = []; $("#pos-name").value = ""; $("#pos-phone").value = ""; $("#pos-ref").value = ""; renderPosCart() }
})
$("#view-venta").addEventListener("change", (e) => { if (e.target.id === "pos-use-points") renderPosCart() })
$("#pos-phone").addEventListener("input", () => { if (pointsKey($("#pos-phone").value) || !$("#pos-phone").value) renderPosCart() })

$("#pos-charge").addEventListener("click", async () => {
  const err = $("#pos-error"); err.textContent = ""
  const btn = $("#pos-charge"); btn.disabled = true
  try {
    const order = await submitOrder({
      source: "caja", paid: true, type: "tienda", items: posCart,
      name: $("#pos-name").value, phone: $("#pos-phone").value,
      paymentMethod: posMethod, paymentRef: $("#pos-ref").value,
      usePoints: $("#pos-use-points")?.checked ?? false
    }, { delay: false })
    posCart = []
    $("#pos-name").value = ""; $("#pos-phone").value = ""; $("#pos-ref").value = ""
    renderPosCart(); renderPosCatalog(); renderHeader()
    toast(`✓ Venta ${formatOrderNumber(order.number)} cobrada${order.pointEarned ? " · +1 punto" : ""}`, "ok")
    if (confirm(`Venta ${formatOrderNumber(order.number)} por ${money(order.total)} registrada.\n¿Imprimir ticket?`)) printHTML(ticketHTML(order, { rate: rate() }))
  } catch (error) { err.textContent = error.message; renderPosCart() }
})

// ========================
// PUNTOS
// ========================

const renderPuntos = () => {
  const list = getAllPoints().sort((a, b) => b.count - a.count)
  $("#view-puntos").innerHTML = `
    <div class="section-title"><h2>Puntos</h2><p class="muted">${pointsCard.goal} puntos = ${esc(pointsCard.prizeText)} · compras desde $${pointsCard.minOrder} suman 1 punto al confirmar el pago</p></div>
    <form class="card toolbar-row" id="pts-form">
      <label class="field field--grow"><span>Teléfono del cliente</span><input name="phone" type="tel" inputmode="tel" placeholder="0414-1234567" required></label>
      <label class="field field--grow"><span>Nombre (opcional)</span><input name="cname" maxlength="60"></label>
      <button class="btn btn--accent" type="submit" name="act" value="1">+1 punto</button>
      <button class="btn" type="submit" name="act" value="-1">−1 punto</button>
    </form>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>Teléfono</th><th>Puntos</th><th>Actualizado</th><th class="num">Ajustar</th></tr></thead>
      <tbody>${list.map(p => `<tr><td>${esc(p.name || "—")}</td><td>${esc(p.key)}</td>
        <td><b>${p.count}/${pointsCard.goal}</b> ${p.count >= pointsCard.goal ? `<span class="badge badge--paid">🎁 Descuento listo</span>` : ""}</td>
        <td>${p.updatedAt ? formatElapsed(p.updatedAt) : "—"}</td>
        <td><div class="actions"><button type="button" class="btn btn--sm" data-p="-1" data-k="${p.key}" aria-label="Restar punto" ${p.count ? "" : "disabled"}>−</button>
          <button type="button" class="btn btn--sm" data-p="1" data-k="${p.key}" aria-label="Sumar punto">+</button></div></td></tr>`).join("")}</tbody></table></div>`
}
$("#view-puntos").addEventListener("submit", (e) => {
  e.preventDefault()
  const f = e.target
  try {
    const n = addPoints(f.phone.value, Number(e.submitter?.value ?? 1), { name: f.cname.value })
    toast(`Ahora tiene ${n}/${pointsCard.goal} puntos`, "ok"); renderPuntos()
  } catch (err) { toast(err.message, "error") }
})
$("#view-puntos").addEventListener("click", (e) => {
  const b = e.target.closest("[data-p]"); if (!b) return
  addPoints(b.dataset.k, Number(b.dataset.p)); renderPuntos()
})

// ========================
// CIERRE DE CAJA
// ========================

const closureHTML = (c, s) => `
  <div class="ticket">
    <p class="ticket__brand">${esc(business.name)}</p>
    <p class="ticket__title">Cierre de caja</p>
    <p class="ticket__small">${new Date(c.at).toLocaleString("es-VE")}</p>
    <table>${Object.values(c.byMethod).map(m => `<tr><td>${esc(m.name)} (${m.count})</td><td>${money(m.total)}</td></tr>`).join("")}</table>
    <table class="ticket__totals">
      <tr class="ticket__total"><td>TOTAL</td><td>${money(c.sales)}</td></tr>
      <tr><td>Ventas cobradas</td><td>${c.orders}</td></tr>
      <tr><td>Unidades</td><td>${s.units}</td></tr>
      <tr><td>Efectivo esperado</td><td>${money(c.expectedCash)}</td></tr>
      <tr><td>Efectivo contado</td><td>${money(c.countedCash)}</td></tr>
      <tr><td>Diferencia</td><td>${money(c.countedCash - c.expectedCash)}</td></tr>
    </table>
    ${c.note ? `<p class="ticket__small">${esc(c.note)}</p>` : ""}
    <p class="ticket__small"><b>DEMO</b></p>
  </div>`

const renderCierre = () => {
  const s = getDaySummary()
  const closures = getClosures().filter(c => isSameDay(c.at))
  $("#view-cierre").innerHTML = `
    <div class="section-title"><h2>Cierre de caja · ${new Date().toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" })}</h2></div>
    <dl class="kpis">
      <div class="kpi kpi--accent"><dt>Total cobrado</dt><dd>${money(s.sales)}</dd>${rate() ? `<small>${formatBs(s.sales, rate())}</small>` : ""}</div>
      <div class="kpi"><dt>Ventas cobradas</dt><dd>${s.paid.length}</dd><small>ticket promedio ${money(s.avgTicket)}</small></div>
      <div class="kpi"><dt>Unidades</dt><dd>${s.units}</dd></div>
      <div class="kpi"><dt>Por cobrar</dt><dd>${money(s.pending)}</dd><small>${s.cancelled} anulado(s)</small></div>
    </dl>
    <div class="grid-2">
      <div class="card"><h3>Por forma de pago</h3>
        <table class="data-table"><tbody>${Object.values(s.byMethod).map(m => `<tr><td>${m.icon} ${esc(m.name)}</td><td class="num">${m.count}</td><td class="num"><b>${money(m.total)}</b></td></tr>`).join("")}</tbody></table>
        <p class="muted">Delivery cobrado: ${money(s.deliveryFees)} · Descuentos por puntos: ${money(s.discounts)}</p>
      </div>
      <form class="card" id="close-form">
        <h3>Cerrar caja</h3>
        <p>Efectivo esperado: <b>${money(s.byMethod.efectivo?.total ?? 0)}</b></p>
        <label class="field"><span>Efectivo contado ($)</span><input name="counted" type="number" min="0" step="0.01" required value="${(s.byMethod.efectivo?.total ?? 0).toFixed(2)}"></label>
        <label class="field"><span>Nota</span><input name="note" maxlength="200" placeholder="Ej.: se dio cambio en Bs"></label>
        <button class="btn btn--accent" type="submit">🔒 Cerrar caja e imprimir</button>
      </form>
    </div>
    <div class="card"><h3>Ventas del día</h3>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Hora</th><th>Cliente</th><th>Origen</th><th>Pago</th><th class="num">Total</th><th></th></tr></thead>
      <tbody>${s.paid.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => `<tr><td>${formatOrderNumber(o.number)}</td><td>${formatTime(o.paidAt ?? o.createdAt)}</td><td>${esc(o.customer.name)}</td>
        <td>${esc(sourceLabel(o))}</td><td>${esc(methodName(o.paymentMethod))}</td><td class="num">${money(o.total)}</td>
        <td><button type="button" class="btn btn--sm" data-print="${o.id}" aria-label="Imprimir ticket">🖨</button></td></tr>`).join("")}</tbody></table></div>
    </div>
    ${closures.length ? `<div class="card"><h3>Cierres de hoy</h3><ul style="padding-left:1rem">${closures.map(c => `<li>${formatTime(c.at)} · ${money(c.sales)} · contado ${money(c.countedCash)} (dif. ${money(c.countedCash - c.expectedCash)})</li>`).join("")}</ul></div>` : ""}`
}
$("#view-cierre").addEventListener("submit", (e) => {
  e.preventDefault()
  const c = closeRegister({ countedCash: e.target.counted.value, note: e.target.note.value })
  toast("Caja cerrada", "ok")
  printHTML(closureHTML(c, getDaySummary()))
  renderCierre()
})
$("#view-cierre").addEventListener("click", (e) => {
  const b = e.target.closest("[data-print]")
  if (b) printHTML(ticketHTML(getOrder(b.dataset.print), { rate: rate() }))
})

// ========================
// PEDIDO DE PRUEBA (para presentar sin abrir el sitio)
// ========================

const NAMES = ["Yusmary Salas", "Ramón Betancourt", "Oriana Linares", "Jesús Villalobos"]
$("#test-order").addEventListener("click", async () => {
  const products = getCatalog().filter(p => p.totalStock > 0)
  const pick = () => {
    const p = products[Math.floor(Math.random() * products.length)]
    const variants = p.sizes.flatMap(s => p.colors.map(c => [s, c])).filter(([s, c]) => stockOf(p, s, c) > 0)
    const [size, color] = variants[Math.floor(Math.random() * variants.length)]
    return { value: p.value, size, color, quantity: 1, note: "" }
  }
  const items = [pick(), ...(Math.random() > .5 ? [pick()] : [])]
  const type = ["delivery", "pickup", "tienda"][Math.floor(Math.random() * 3)]
  try {
    await submitOrder({
      source: "web", type, items, name: NAMES[Math.floor(Math.random() * NAMES.length)],
      phone: `0414-555${String(Math.floor(Math.random() * 9000) + 1000)}`, address: "Urb. El Trigal Norte, calle Los Cedros, casa 22, Valencia",
      paymentMethod: business.paymentMethods[Math.floor(Math.random() * 4)].id, paymentRef: String(Math.floor(Math.random() * 9000) + 1000)
    }, { delay: false })
    render()
  } catch (err) { toast(err.message, "error") }
})

// ========================
// RENDER Y TIEMPO REAL
// ========================

const VIEWS = { pedidos: renderBoard, venta: () => { renderPosCatalog(); renderPosCart() }, puntos: renderPuntos, cierre: renderCierre }

// Fuera de la pestaña Pedidos igual se avisa (sonido + aviso) cuando entra uno nuevo
const detectNew = () => {
  const ids = new Set(getOrders().filter(o => o.status !== "cancelado").map(o => o.id))
  if (seen && [...ids].some(id => !seen.has(id))) { beep(); toast("🆕 Pedido nuevo en la pestaña Pedidos", "ok") }
  seen = ids
}

function render() {
  renderHeader()
  if (current === "pedidos") return renderBoard()
  VIEWS[current]?.()
  detectNew()
}

subscribe((name) => {
  // En la venta no se redibuja el carrito (se perdería lo que se escribe), solo el catálogo
  if (current === "venta") { renderHeader(); renderPosCatalog(); detectNew(); return }
  render()
})
setInterval(() => { tick(); if (current === "pedidos") renderBoard() }, 30000)
tick()
setupTabs($(".panel-tabs"), { storageKey: "rs-caja-tab", onChange: (name) => { current = name; render() } })
