import {
  HOURS,
  DELIVERY,
  promoNames,
  pickRecommended,
  activeDelivery,
  priceText,
} from './home-data.js?v=bc8d6b44'

const SVG_NS = 'http://www.w3.org/2000/svg'

const hours = document.querySelector('#hours')
if (hours) hours.textContent = HOURS

const deliveryList = document.querySelector('#delivery-links')
const deliveryApps = activeDelivery(DELIVERY)
if (deliveryList && deliveryApps.length > 0) {
  for (const entry of deliveryApps) {
    const item = document.createElement('li')
    const link = document.createElement('a')
    link.className = 'btn btn-light'
    link.href = entry.url
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = entry.name
    item.append(link)
    deliveryList.append(item)
  }
  deliveryList.hidden = false
}

function makeFlower() {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'marquee-flower')
  svg.setAttribute('viewBox', '0 0 128 116')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  const circles = [
    [64, 35], [89, 53], [80, 83], [48, 83], [39, 53], [64, 62],
  ]
  for (const [cx, cy] of circles) {
    const circle = document.createElementNS(SVG_NS, 'circle')
    circle.setAttribute('cx', String(cx))
    circle.setAttribute('cy', String(cy))
    circle.setAttribute('r', '27')
    svg.append(circle)
  }
  return svg
}

function addPromosToMarquee(names) {
  if (names.length === 0) return
  for (const group of document.querySelectorAll('.marquee-group')) {
    for (const name of names) {
      const label = document.createElement('span')
      label.textContent = name
      group.append(label, makeFlower())
    }
  }
}

function fillMenu(items) {
  const section = document.querySelector('#menu')
  const grid = document.querySelector('#menu-grid')
  if (!section || !grid || items.length === 0) return

  for (const item of items) {
    const row = document.createElement('li')
    const link = document.createElement('a')
    link.className = 'dish'
    link.href = './order/'

    const photo = document.createElement('img')
    photo.src = item.photo
    photo.alt = ''
    photo.loading = 'lazy'
    photo.decoding = 'async'

    const name = document.createElement('span')
    name.className = 'dish-name'
    name.textContent = item.name

    const price = document.createElement('span')
    price.className = 'dish-price'
    price.textContent = priceText(item.price)

    link.append(photo, name, price)
    row.append(link)
    grid.append(row)
  }

  section.hidden = false
}

async function loadMenu() {
  try {
    const response = await fetch('./order/menu.json?v=bc8d6b44')
    if (!response.ok) return
    const menu = await response.json()
    addPromosToMarquee(promoNames(menu))
    fillMenu(pickRecommended(menu, 6))
  } catch {
    // Keep the menu hidden and the marquee at its fixed items.
  }
}

loadMenu()

const heroOrder = document.querySelector('#hero-order')
const orderBar = document.querySelector('#order-bar')
if (heroOrder && orderBar && 'IntersectionObserver' in window) {
  const barObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      orderBar.hidden = entry.isIntersecting
    }
  })
  barObserver.observe(heroOrder)
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const heroVideo = document.querySelector('.hero-video')
if (reduceMotion && heroVideo) {
  heroVideo.pause()
  heroVideo.controls = true
}

// The step clips play only while they are on screen; with reduced motion they stay as stills with controls.
const stepVideos = [...document.querySelectorAll('.step-video')]
if (reduceMotion) {
  for (const video of stepVideos) video.controls = true
} else if ('IntersectionObserver' in window) {
  const clipObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const video = entry.target
      if (!entry.isIntersecting) {
        video.pause()
        continue
      }
      video.muted = true
      const started = video.play()
      if (started && typeof started.catch === 'function') started.catch(() => {})
    }
  }, { threshold: 0.35 })
  for (const video of stepVideos) clipObserver.observe(video)
}

const revealItems = [...document.querySelectorAll('.reveal')]
if ('IntersectionObserver' in window && !reduceMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('is-visible')
      observer.unobserve(entry.target)
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })

  for (const item of revealItems) revealObserver.observe(item)
} else {
  for (const item of revealItems) item.classList.add('is-visible')
}
