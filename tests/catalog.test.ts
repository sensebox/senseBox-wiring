/** Checks every file in src/catalog. Runs before each production build. */
import { existsSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { builtinComponents } from '../src/core/catalog'
import { componentArchive, componentFile, parseComponentFile, portableComponentFile } from '../src/core/componentFile'
import { readArchive } from '../src/core/zipArchive'
import { catalog, catalogFiles, def, publicDir } from './helpers'

const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes)

describe('shared catalog', () => {
  test.each(catalogFiles.map((f) => [f.name, f.file]))('%s is valid', (name, file) => {
    const component = parseComponentFile(file)
    expect(name).toBe(`${component.id}.component.json`)
    expect(component.custom).toBeUndefined()
  })

  test.each(catalog.map((d) => [d.id, d]))('%s images exist and follow the <id>.png naming', (id, component) => {
    for (const [face, suffix] of [
      [component, ''],
      [component.back, '-back'],
    ] as const) {
      if (!face?.image) continue
      expect(face.image).toMatch(new RegExp(`^components/${id}${suffix}\\.(png|jpg|webp)$`))
      expect(existsSync(new URL(face.image, publicDir)), face.image).toBe(true)
    }
  })

  test('component IDs are unique and the core components exist', () => {
    expect(new Set(catalog.map((d) => d.id)).size).toBe(catalog.length)
    const ids = [
      'sensebox-mcu-s2',
      'sensebox-mcu-s3',
      'ble-bee',
      'vl53l8cx',
      'hdc1080',
      'sensebox-led-matrix',
      'dps310',
      'ltr329',
      'oled',
      'button',
    ]
    for (const id of ids)
      expect(
        catalog.some((d) => d.id === id),
        id,
      ).toBe(true)
  })

  test('the app loads the same catalog, with image paths under the base URL', () => {
    expect(builtinComponents.map((d) => d.id).sort()).toEqual(catalog.map((d) => d.id).sort())
    for (const component of catalog) {
      const loaded = builtinComponents.find((d) => d.id === component.id)!
      for (const [face, loadedFace] of [
        [component, loaded],
        [component.back, loaded.back],
      ] as const) {
        if (face?.image) expect(loadedFace?.image).toBe(`${import.meta.env.BASE_URL}${face.image}`)
      }
    }
  })
})

describe('component files', () => {
  test('portable files roundtrip image, crop, outline, size and connectors without the custom flag', async () => {
    const original = {
      ...def('hdc1080'),
      custom: true,
      image: 'data:image/png;base64,aGVsbG8=',
      imageOutline: [
        { x: 248, y: 222 },
        { x: 1697, y: 222 },
        { x: 800, y: 1671 },
      ],
    }
    const portable = await portableComponentFile(original)
    const { custom: _custom, ...expected } = original
    expect(parseComponentFile(JSON.parse(JSON.stringify(portable)))).toEqual(expected)
    expect(portable.version).toBe(1)
  })

  test('rejects bad versions, duplicate ports, invalid geometry and unsafe images', () => {
    const base = componentFile(def('hdc1080'))
    const mutations: ((f: typeof base) => void)[] = [
      (f) => ((f as { version: number }).version = 2),
      (f) => (f.component.width = 0),
      (f) => f.component.connectors.push(f.component.connectors[0]),
      (f) => (f.component.connectors[0].x = 2),
      (f) => (f.component.imageFrame!.cropWidth = 9000),
      (f) => (f.component.image = 'https://example.com/tracker.png'),
      (f) => (f.component.image = 'components/../private.png'),
      (f) => (f.component.image = 'data:image/svg+xml;base64,PHN2Zz4='),
      (f) => (f.component.imageOutline = [{ x: 1, y: 1 }]),
    ]
    for (const mutate of mutations) {
      const file = structuredClone(base)
      mutate(file)
      expect(() => parseComponentFile(file)).toThrow()
    }
  })

  test('the ZIP holds the image and a repository-ready definition', async () => {
    const component = { ...def('hdc1080'), image: 'data:image/png;base64,aGVsbG8=' }
    const bytes = await componentArchive(component)
    const files = readArchive(bytes)
    expect([...files.keys()].sort()).toEqual(['public/components/hdc1080.png', 'src/catalog/hdc1080.component.json'])
    expect(text(files.get('public/components/hdc1080.png'))).toBe('hello')
    const restored = parseComponentFile(JSON.parse(text(files.get('src/catalog/hdc1080.component.json'))))
    expect(restored.image).toBe('components/hdc1080.png')
    expect(restored.connectors).toEqual(component.connectors)

    const broken = bytes.slice()
    broken[60] ^= 255
    expect(() => readArchive(broken)).toThrow()
  })

  test('two-sided components validate and package both images', async () => {
    const eye = def('sensebox-eye')
    eye.image = 'data:image/png;base64,ZnJvbnQ='
    eye.back!.image = 'data:image/png;base64,YmFjaw=='
    const files = readArchive(await componentArchive(eye))
    expect(text(files.get('public/components/sensebox-eye.png'))).toBe('front')
    expect(text(files.get('public/components/sensebox-eye-back.png'))).toBe('back')
    const parsed = parseComponentFile(JSON.parse(text(files.get('src/catalog/sensebox-eye.component.json'))))
    expect(parsed.back?.image).toBe('components/sensebox-eye-back.png')
    expect(parsed.connectors.find((c) => c.id === 'battery')?.side).toBe('back')

    const invalid = componentFile(structuredClone(eye))
    invalid.component.back!.image = 'javascript:alert(1)'
    expect(() => parseComponentFile(invalid)).toThrow()
    expect(() => parseComponentFile(componentFile({ ...eye, back: undefined }))).toThrow()
  })
})
