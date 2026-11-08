/** Embed local assets so SVG downloads and SVG-to-PNG rendering work offline. */
export async function embedImages(svg: SVGSVGElement) {
  const images = Array.from(svg.querySelectorAll('image'))
  const sources = new Map<string, Promise<string>>()
  await Promise.all(images.map(async image => {
    const href = image.getAttribute('href')
    if (!href || href.startsWith('data:')) return
    if (!sources.has(href)) {
      sources.set(href, (async () => {
        const response = await fetch(href)
        if (!response.ok) throw new Error(`Unable to load component image: ${href}`)
        const blob = await response.blob()
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(blob)
        })
      })())
    }
    image.setAttribute('href', await sources.get(href)!)
  }))
}

/** SVG images cannot load external fonts when rendered into a PNG canvas. */
export async function embedLabelFont(svg: SVGSVGElement) {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/BrixSlab-Bold.otf`)
  if (!response.ok) throw new Error('Unable to load label font')
  const blob = await response.blob()
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = `@font-face{font-family:BrixSlab;src:url("${dataUrl}") format("opentype");font-weight:700;font-style:normal}`
  svg.insertBefore(style, svg.firstChild)
}
