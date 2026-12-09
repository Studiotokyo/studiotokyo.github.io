import {
  addLine, cartCount, cartTotal, describeSelections, formatOrder, lineTotal, setQty,
  validateCustomer, validateSelections,
} from './cart.js?v=bc8d6b44'
import { LIFF_ID, SHOP_NAME } from './config.js?v=bc8d6b44'

const $ = id => document.getElementById(id)
const STORAGE_KEY = 'studio-tokyo-cart'
const baht = amount => `฿${amount.toLocaleString('th-TH')}`

function node(tag, text, className) {
  const element = document.createElement(tag)
  if (text !== undefined) element.textContent = text
  if (className) element.className = className
  return element
}

function setMessage(element, message) {
  element.textContent = message
  element.hidden = !message
}

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (Array.isArray(saved)) return saved
  } catch {
    // Storage can be unavailable in the browser.
  }
  return []
}

let cart = loadCart()
let item
let qty
let sending = false

const itemSheet = $('item-sheet')
const cartSheet = $('cart-sheet')
const cartForm = $('cart-form')
const customerInputs = cartForm.elements

document.title = SHOP_NAME
$('mock-tag').hidden = Boolean(LIFF_ID)
if (LIFF_ID) $('open-line').href = `https://liff.line.me/${LIFF_ID}`

for (const sheet of [itemSheet, cartSheet]) {
  sheet.querySelector('.close').addEventListener('click', () => sheet.close())
}
cartSheet.addEventListener('cancel', event => {
  if (sending) event.preventDefault()
})

function renderMenu(menu) {
  const nav = $('categories')
  const main = $('menu')
  const promoNames = menu.promos.map(promo => promo.name)
  setMessage($('promos'), promoNames.length ? `โปรโมชัน · ${promoNames.join(' • ')}` : '')
  main.replaceChildren()
  for (const category of menu.categories) {
    const link = node('a', category.name, 'chip')
    const section = node('section', undefined, 'menu-section')
    section.id = category.id
    link.href = `#${category.id}`
    const heading = node('h2', category.name)
    if (!/\p{Script=Thai}/u.test(category.name)) heading.className = 'latin-heading'
    heading.id = `${category.id}-heading`
    section.setAttribute('aria-labelledby', heading.id)
    const grid = node('div', undefined, 'menu-grid')
    for (const id of category.itemIds) grid.append(itemCard(menu.items[id]))
    section.append(heading, grid)
    nav.append(link)
    main.append(section)
  }
  nav.hidden = menu.categories.length === 0
  if (nav.hidden) {
    main.append(node('p', 'ยังไม่มีเมนู'))
    return
  }

  function updateActiveCategory() {
    const links = [...nav.children]
    const active = links.find(link => link.hash === location.hash) ?? links[0]
    for (const link of links) {
      if (link === active) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }
  updateActiveCategory()
  window.addEventListener('hashchange', updateActiveCategory)

  function updateScrollOffset() {
    main.style.setProperty('--categories-height', `${nav.offsetHeight}px`)
  }
  updateScrollOffset()
  new ResizeObserver(updateScrollOffset).observe(nav)
}

function itemCard(entry) {
  const button = node('button', undefined, 'item-card')
  button.type = 'button'
  button.disabled = entry.outOfStock
  const photo = node('span', undefined, 'photo')
  if (entry.photo) {
    const image = node('img')
    image.alt = ''
    image.loading = 'lazy'
    image.decoding = 'async'
    image.width = 400
    image.height = 300
    image.addEventListener('error', () => image.remove())
    image.src = entry.photo
    photo.append(image)
  }
  const info = node('span', undefined, 'item-info')
  const price = entry.outOfStock
    ? node('span', 'หมด', 'sold-out')
    : node('span', baht(entry.price), 'price item-price')
  info.append(node('span', entry.name, 'item-name'), price)
  button.append(photo, info)
  button.addEventListener('click', () => openItem(entry))
  return button
}

function stepper(initial, min, label, onChange) {
  const group = node('div', undefined, 'stepper')
  const minus = node('button', '−')
  const value = node('output')
  const plus = node('button', '+')
  let amount = initial
  minus.type = plus.type = 'button'
  minus.setAttribute('aria-label', `ลดจำนวน ${label}`)
  plus.setAttribute('aria-label', `เพิ่มจำนวน ${label}`)
  group.append(minus, value, plus)
  function update() {
    value.textContent = amount
    if (amount === min && document.activeElement === minus) plus.focus()
    minus.disabled = amount === min
  }
  minus.addEventListener('click', () => {
    amount -= 1
    update()
    onChange(amount)
  })
  plus.addEventListener('click', () => {
    amount += 1
    update()
    onChange(amount)
  })
  update()
  return group
}

function itemChoices(option) {
  const group = node('fieldset', undefined, 'option')
  const limit = option.min === option.max ? option.min : `${option.min}–${option.max}`
  const legend = node('legend', option.name)
  legend.append(node('small', `เลือก ${limit} อย่าง`))
  group.append(legend)
  const choices = option.max === 1 && option.min === 0
    ? [{ name: 'ไม่เลือก', add: 0, empty: true }, ...option.values]
    : option.values
  for (const choice of choices) {
    const label = node('label', undefined, 'choice')
    const input = node('input')
    input.type = option.max === 1 ? 'radio' : 'checkbox'
    input.name = option.id
    input.value = choice.name
    input.checked = Boolean(choice.empty)
    if (choice.empty) input.dataset.empty = ''
    label.append(input, node('span', choice.name))
    if (choice.add > 0) label.append(node('span', `+${choice.add}`, 'price surcharge'))
    group.append(label)
  }
  return group
}

function selectedOptions() {
  const selections = {}
  const checked = $('item-options').querySelectorAll('input:checked:not([data-empty])')
  for (const input of checked) (selections[input.name] ??= []).push(input.value)
  return selections
}

function updateItem() {
  const selections = selectedOptions()
  const invalid = validateSelections(item, selections)
  $('add-item').disabled = invalid.length > 0
  setMessage($('option-error'), invalid.length ? `กรุณาตรวจสอบตัวเลือก ${invalid.join(' · ')}` : '')
  $('item-total').textContent = baht(lineTotal(item, selections, qty))
}

function openItem(entry) {
  item = entry
  qty = 1
  $('item-title').textContent = entry.name
  $('item-options').replaceChildren(...entry.options.map(itemChoices))
  $('item-qty').replaceChildren(stepper(qty, 1, entry.name, amount => {
    qty = amount
    updateItem()
  }))
  updateItem()
  itemSheet.showModal()
}

$('item-options').addEventListener('change', updateItem)
$('item-form').addEventListener('submit', event => {
  event.preventDefault()
  const selections = selectedOptions()
  if (validateSelections(item, selections).length) return
  updateCart(addLine(cart, item, selections, qty))
  itemSheet.close()
})

function updateCart(nextCart) {
  cart = nextCart
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  } catch {
    // The in-memory cart is usable without storage.
  }
  updateTotals()
}

function updateTotals() {
  $('cart-count').textContent = `${cartCount(cart)} ชิ้น`
  const total = baht(cartTotal(cart))
  $('cart-total').textContent = $('order-total').textContent = $('send-total').textContent = total
  $('customer-fields').hidden = cart.length === 0
}

function renderCartLines() {
  const lines = $('cart-lines')
  lines.replaceChildren()
  if (!cart.length) lines.append(node('p', 'ยังไม่มีสินค้าในตะกร้า', 'empty-cart'))
  for (const line of cart) {
    const { key, item: entry, selections, qty: quantity } = line
    const row = node('div', undefined, 'cart-line')
    const details = node('div')
    const price = node('span', baht(lineTotal(entry, selections, quantity)), 'price')
    const options = describeSelections(entry, selections)
    details.append(node('strong', entry.name))
    if (options) details.append(node('p', options))
    const controls = stepper(quantity, 0, entry.name, amount => {
      updateCart(setQty(cart, key, amount))
      setMessage($('order-error'), '')
      if (amount === 0) {
        const focusTarget = row.nextElementSibling ?? row.previousElementSibling
        row.remove()
        if (!cart.length) {
          showLineFallback(false)
          renderCartLines()
        }
        const nextButton = focusTarget?.querySelector('button') ?? cartSheet.querySelector('.close')
        nextButton.focus()
      } else {
        price.textContent = baht(lineTotal(entry, selections, amount))
      }
    })
    const amounts = node('div', undefined, 'cart-amounts')
    amounts.append(controls, price)
    row.append(details, amounts)
    lines.append(row)
  }
}

function showLineFallback(show) {
  $('line-fallback').hidden = !show
  $('send-order').hidden = show
  if (show) $('open-line').focus()
}

$('open-cart').addEventListener('click', () => {
  $('cart-controls').hidden = false
  setMessage($('order-status'), '')
  setMessage($('order-error'), '')
  $('mock-status').hidden = true
  showLineFallback(false)
  renderCartLines()
  cartSheet.showModal()
})

const customerErrors = {
  pickup: 'เวลารับต้องไม่เกิน 40 ตัวอักษร',
  note: 'หมายเหตุต้องไม่เกิน 200 ตัวอักษร',
}

cartForm.addEventListener('input', event => {
  event.target.removeAttribute('aria-invalid')
  setMessage($('order-error'), '')
})

function setSending(active) {
  sending = active
  $('cart-controls').disabled = active
  cartSheet.querySelector('.close').disabled = active
  $('send-label').textContent = active ? 'กำลังส่ง…' : 'ส่งออเดอร์'
}

cartForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (!cart.length || sending || !$('line-fallback').hidden) return
  setMessage($('order-error'), '')
  const customer = {
    pickup: customerInputs.pickup.value,
    note: customerInputs.note.value,
  }
  const invalid = validateCustomer(customer)
  for (const field of Object.keys(customer)) {
    if (invalid.includes(field)) customerInputs[field].setAttribute('aria-invalid', 'true')
    else customerInputs[field].removeAttribute('aria-invalid')
  }
  if (invalid.length) {
    setMessage($('order-error'), invalid.map(field => customerErrors[field]).join(' · '))
    customerInputs[invalid[0]].focus()
    return
  }

  setSending(true)
  const liff = await lineReady
  if (LIFF_ID && !liff?.isInClient()) {
    setSending(false)
    showLineFallback(true)
    return
  }

  customer.name = await lineName(liff)
  let message
  try {
    message = formatOrder(cart, customer, new Date())
  } catch {
    setMessage($('order-error'), 'ข้อความออเดอร์ยาวเกิน 5,000 ตัวอักษร กรุณาลดจำนวนรายการหรือย่อหมายเหตุ')
    setSending(false)
    $('send-order').focus()
    return
  }

  try {
    if (liff) await liff.sendMessages([{ type: 'text', text: message }])
    else console.info(message)
  } catch (error) {
    const detail = error?.message ?? (typeof error === 'string' ? error : '')
    setMessage($('order-error'), `ส่งออเดอร์ไม่สำเร็จ กรุณาลองอีกครั้ง${detail ? ` (${detail})` : ''}`)
    setSending(false)
    $('send-order').focus()
    return
  }

  updateCart([])
  cartForm.reset()
  $('cart-controls').hidden = true
  $('mock-status').hidden = Boolean(liff)
  setMessage($('order-status'), 'ส่งออเดอร์แล้ว ขอบคุณค่ะ')
  setSending(false)
  cartSheet.querySelector('.close').focus()
  if (liff) setTimeout(() => liff.closeWindow(), 1200)
})

async function lineName(liff) {
  try {
    const profile = await liff?.getProfile()
    return profile?.displayName?.trim().slice(0, 40) ?? ''
  } catch {
    return ''
  }
}

async function initLine() {
  if (!LIFF_ID) return null
  const script = node('script')
  script.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js'
  const loaded = new Promise((resolve, reject) => {
    script.addEventListener('load', resolve, { once: true })
    script.addEventListener('error', reject, { once: true })
  })
  document.head.append(script)

  let timer
  try {
    const ready = loaded.then(async () => {
      const liff = window.liff
      await liff.init({ liffId: LIFF_ID })
      return liff
    })
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(reject, 8000)
    })
    return await Promise.race([ready, timeout])
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const lineReady = initLine()

updateTotals()
try {
  const response = await fetch('./menu.json?v=bc8d6b44')
  if (!response.ok) throw new Error('menu unavailable')
  renderMenu(await response.json())
} catch {
  $('menu').replaceChildren(node('p', 'โหลดเมนูไม่สำเร็จ กรุณาลองเปิดหน้านี้ใหม่', 'error'))
}
