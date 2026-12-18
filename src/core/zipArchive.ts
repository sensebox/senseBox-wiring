/**
 * Minimal, uncompressed ("stored") ZIP archives for component downloads.
 * Only reads archives written by createArchive.
 */
const encoder = new TextEncoder()
const decoder = new TextDecoder()

const LOCAL_HEADER = 0x04034b50
const CENTRAL_HEADER = 0x02014b50
const END_OF_CENTRAL_DIRECTORY = 0x06054b50
const ZIP_VERSION = 20
const UTF8_FLAG = 0x800

function crc32(data: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function createArchive(files: Map<string, Uint8Array>): Uint8Array {
  const locals: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0

  for (const [path, data] of files) {
    const name = encoder.encode(path)
    const crc = crc32(data)

    const local = new Uint8Array(30 + name.length + data.length)
    const l = new DataView(local.buffer)
    l.setUint32(0, LOCAL_HEADER, true)
    l.setUint16(4, ZIP_VERSION, true)
    l.setUint16(6, UTF8_FLAG, true)
    l.setUint32(14, crc, true)
    l.setUint32(18, data.length, true) // compressed size
    l.setUint32(22, data.length, true) // uncompressed size
    l.setUint16(26, name.length, true)
    local.set(name, 30)
    local.set(data, 30 + name.length)

    const entry = new Uint8Array(46 + name.length)
    const c = new DataView(entry.buffer)
    c.setUint32(0, CENTRAL_HEADER, true)
    c.setUint16(4, ZIP_VERSION, true)
    c.setUint16(6, ZIP_VERSION, true)
    c.setUint16(8, UTF8_FLAG, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true)
    c.setUint32(24, data.length, true)
    c.setUint16(28, name.length, true)
    c.setUint32(42, offset, true)
    entry.set(name, 46)

    locals.push(local)
    central.push(entry)
    offset += local.length
  }

  const centralSize = central.reduce((sum, x) => sum + x.length, 0)
  const end = new Uint8Array(22)
  const e = new DataView(end.buffer)
  e.setUint32(0, END_OF_CENTRAL_DIRECTORY, true)
  e.setUint16(8, files.size, true)
  e.setUint16(10, files.size, true)
  e.setUint32(12, centralSize, true)
  e.setUint32(16, offset, true)

  const result = new Uint8Array(offset + centralSize + end.length)
  let position = 0
  for (const part of [...locals, ...central, end]) {
    result.set(part, position)
    position += part.length
  }
  return result
}

export function readArchive(bytes: Uint8Array): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>()
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 0

  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === LOCAL_HEADER) {
    const flags = view.getUint16(offset + 6, true)
    const method = view.getUint16(offset + 8, true)
    const size = view.getUint32(offset + 18, true)
    const nameLength = view.getUint16(offset + 26, true)
    const extraLength = view.getUint16(offset + 28, true)
    // Compressed, encrypted (bit 0) or streamed (bit 3) entries are not supported.
    if (method !== 0 || flags & 9) {
      throw new Error('Use an original ZIP downloaded from the component editor, or import its JSON file.')
    }
    const start = offset + 30 + nameLength + extraLength
    const end = start + size
    if (end > bytes.length || size !== view.getUint32(offset + 22, true)) {
      throw new Error('Incomplete component archive.')
    }
    const path = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLength))
    const data = bytes.slice(start, end)
    if (
      path.includes('..') ||
      path.startsWith('/') ||
      files.has(path) ||
      crc32(data) !== view.getUint32(offset + 14, true)
    ) {
      throw new Error('Invalid component archive.')
    }
    files.set(path, data)
    offset = end
  }

  if (!files.size || offset + 4 > bytes.length || view.getUint32(offset, true) !== CENTRAL_HEADER) {
    throw new Error('Invalid component archive.')
  }
  return files
}
