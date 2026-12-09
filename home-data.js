export const LINKS = {
  order: './order/',
  map: 'https://maps.app.goo.gl/bNxkEg5yzmDF8Qm69',
  facebook: 'https://www.facebook.com/profile.php?id=61586319765604',
  instagram: 'https://www.instagram.com/studiotokyo.th/',
  line: 'https://line.me/R/ti/p/%40927nljib',
}

export const HOURS = '10:00–18:00'

export const DELIVERY = [
  { name: 'LINE MAN', url: '' },
  { name: 'Grab', url: '' },
  { name: 'ShopeeFood', url: '' },
]

export function tidyPromo(name) {
  return String(name ?? '')
    .replace(/([\u0E00-\u0E7F])(\d)/g, '$1 $2')
    .replace(/(\d)([\u0E00-\u0E7F])/g, '$1 $2')
    .replace(/(\S)\(/g, '$1 (')
    .replace(/\)(\S)/g, ') $1')
    .replace(/\s+/g, ' ')
    .trim()
}

export function promoNames(menu) {
  if (!Array.isArray(menu?.promos)) return []
  return menu.promos.map((promo) => tidyPromo(promo?.name)).filter(Boolean)
}

export function pickRecommended(menu, n) {
  const items = menu?.items && typeof menu.items === 'object' ? menu.items : {}
  const categories = Array.isArray(menu?.categories) ? menu.categories : []
  const limit = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : Infinity
  if (limit === 0) return []
  const category = categories.find((entry) => entry?.name === 'แนะนำ')
  const ids = category && Array.isArray(category.itemIds)
    ? category.itemIds
    : Object.keys(items).filter((id) => items[id]?.recommended === true)

  const picked = []
  for (const id of ids) {
    const item = items[id]
    if (!item || item.outOfStock === true) continue
    picked.push(item)
    if (picked.length >= limit) break
  }
  return picked
}

export function activeDelivery(list) {
  if (!Array.isArray(list)) return []
  return list.filter((entry) => entry && typeof entry.url === 'string' && entry.url.startsWith('https://'))
}

export function priceText(price) {
  const amount = Number(price)
  if (!Number.isFinite(amount)) return '฿0'
  const grouped = String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `฿${grouped}`
}
