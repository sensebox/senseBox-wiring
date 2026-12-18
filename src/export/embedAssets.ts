/** Embed images and the label font so exported SVGs (and PNGs rendered from them) work offline. */
import { fetchAsDataUrl } from '../core/files'

const SVG_NS = 'http://www.w3.org/2000/svg'

export async function embedImages(svg: SVGSVGElement) {
  const cache = new Map<string, Promise<string>>()
  const images = Array.from(svg.querySelectorAll('image'))
  await Promise.all(
    images.map(async (image) => {
      const href = image.getAttribute('href')
      if (!href || href.startsWith('data:')) return
      if (!cache.has(href)) cache.set(href, fetchAsDataUrl(href))
      image.setAttribute('href', await cache.get(href)!)
    }),
  )
}

/** SVGs rendered into a PNG canvas cannot load external fonts. */
export async function embedLabelFont(svg: SVGSVGElement) {
  const font = await fetchAsDataUrl(`${import.meta.env.BASE_URL}fonts/BrixSlab-Bold.otf`)
  const style = document.createElementNS(SVG_NS, 'style')
  style.textContent = `@font-face{font-family:BrixSlab;src:url("${font}") format("opentype");font-weight:700;font-style:normal}`
  svg.insertBefore(style, svg.firstChild)
}
