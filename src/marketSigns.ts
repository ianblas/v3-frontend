import { facadeScale } from './market.mjs'
import { frontY, logoOffset, signOffset, type Shop } from './storefront'
import type { marketLayout } from './market.mjs'

// Regular images can display third-party artwork even when its host does
// not allow reading the pixels into a WebGL texture. One camera transform
// keeps all marks aligned. No asset state participates in hit testing.
export function marketSigns(host: HTMLElement, mirrored: boolean) {
  const layer = document.createElement('div')
  layer.className = 'marketSigns'
  layer.ariaHidden = 'true'
  host.appendChild(layer)
  const pictures = new Map<string, { img: HTMLImageElement; y: number; url: string }>()
  // DOM logos scale about the same threshold as their Pixi facade.
  const signs: (HTMLImageElement | undefined)[] = []
  function resize(index: number, scale: number) {
    const img = signs[index]
    if (img) img.style.transform = 'scale(' + scale + ')'
  }
  function visible(offset: number, height: number) {
    for (const { img, y, url } of pictures.values()) {
      if (!img.hasAttribute('src') && y + 37 > offset && y < offset + height) img.src = url
    }
  }
  function update(
    items: Shop[],
    layout: ReturnType<typeof marketLayout>,
    offset: number,
    height: number,
  ) {
    signs.length = 0
    const keep = new Set(items.map((item) => item.id + '|' + item.logo))
    for (const [url, { img }] of pictures)
      if (!keep.has(url)) {
        img.remove()
        pictures.delete(url)
      }
    items.forEach(({ id, logo, color }, index) => {
      if (!logo) return
      const key = id + '|' + logo
      let picture = pictures.get(key)
      if (!picture) {
        const img = new Image(21, 21)
        img.alt = ''
        img.draggable = false
        img.hidden = true
        img.referrerPolicy = 'no-referrer'
        img.decoding = 'async'
        img.onload = () => {
          img.hidden = false
        }
        img.onerror = () => {
          img.hidden = true
        }
        layer.appendChild(img)
        picture = { img, y: 0, url: logo }
        pictures.set(key, picture)
      }
      const door = layout.door(index)
      picture.y = door.y - (90 - frontY(27 + signOffset(id))) * facadeScale - 10.5
      const img = picture.img
      signs[index] = img
      const dx = logoOffset(mirrored) * (layout.width / layout.columns / 112) - 10.5
      img.style.left = (mirrored ? -door.x : door.x) + dx + 'px'
      img.style.transformOrigin = -dx + 'px ' + (door.y - picture.y) + 'px'
      img.style.top = picture.y + 'px'
      img.style.backgroundColor = logo.startsWith('/art/')
        ? '#' + color.toString(16).padStart(6, '0')
        : '#f4fbff'
    })
    visible(offset, height)
  }
  function move(x: number, y: number, scale: number, offset: number, height: number) {
    layer.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')'
    visible(offset, height)
  }
  return {
    picture: (shop: Shop) => pictures.get(shop.id + '|' + shop.logo)?.img,
    move,
    resize,
    update,
    destroy: () => layer.remove(),
  }
}
