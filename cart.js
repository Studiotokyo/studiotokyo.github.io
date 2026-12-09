export function lineTotal(item, selections, qty) {
  let unitPrice = item.price
  for (const option of item.options) {
    const chosen = selections[option.id] ?? []
    for (const value of option.values) {
      if (chosen.includes(value.name)) unitPrice += value.add
    }
  }
  return unitPrice * qty
}

export function validateSelections(item, selections) {
  return item.options.filter(({ id, min, max }) => {
    const count = selections[id]?.length ?? 0
    return count < min || count > max
  }).map(({ name }) => name)
}

export function addLine(cart, item, selections, qty) {
  const chosen = Object.fromEntries(
    Object.keys(selections).sort()
      .filter(id => selections[id].length > 0)
      .map(id => [id, [...selections[id]].sort()]),
  )
  const key = JSON.stringify([item.id, chosen])
  const existing = cart.find(line => line.key === key)
  if (existing) return setQty(cart, key, existing.qty + qty)
  return [...cart, { key, item, selections: chosen, qty }]
}

export function setQty(cart, lineKey, qty) {
  if (qty <= 0) return cart.filter(line => line.key !== lineKey)
  return cart.map(line => line.key === lineKey ? { ...line, qty } : line)
}

export function cartTotal(cart) {
  return cart.reduce((total, { item, selections, qty }) => total + lineTotal(item, selections, qty), 0)
}

export function cartCount(cart) {
  return cart.reduce((total, { qty }) => total + qty, 0)
}

export function describeSelections(item, selections) {
  return item.options.flatMap(option => {
    const chosen = selections[option.id] ?? []
    const names = option.values.filter(value => chosen.includes(value.name)).map(value => value.name)
    return names.length ? [`${option.name}: ${names.join(', ')}`] : []
  }).join(' / ')
}

export function formatOrder(cart, customer, now) {
  const lines = ['🧾 ออเดอร์ Studio Tokyo']
  const name = customer.name?.trim()
  const pickup = customer.pickup?.trim()
  if (name) lines.push(`ชื่อ: ${name}`)
  if (pickup) lines.push(`รับ: ${pickup}`)
  lines.push('---')
  for (const { item, selections, qty } of cart) {
    const options = describeSelections(item, selections)
    const name = options ? `${item.name} (${options})` : item.name
    lines.push(`${qty} x ${name} = ${lineTotal(item, selections, qty)}`)
  }
  lines.push('---', `รวม ${cartCount(cart)} ชิ้น ${cartTotal(cart)} บาท`)
  const note = customer.note?.trim()
  if (note) lines.push(`หมายเหตุ: ${note}`)

  const text = lines.join('\n')
  if (text.length > 5000) throw new Error('order too long')
  return text
}

export function validateCustomer({ name = '', pickup = '', note = '' }) {
  const invalid = []
  if (name.length > 40) invalid.push('name')
  if (pickup.length > 40) invalid.push('pickup')
  if (note.length > 200) invalid.push('note')
  return invalid
}
