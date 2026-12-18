import { expect, test } from 'vitest'
import { compatible, componentFace, connectorDirection, connectorPosition, visibleSide } from '../src/core/model'
import type { Connector, ConnectorKind, Placed } from '../src/core/model'
import { def } from './helpers'

const kind = (k: ConnectorKind) => ({ kind: k })

test('MCU-S2 GPIO A, B and C accept digital and analog in either order', () => {
  const board = def('sensebox-mcu-s2')
  for (const id of ['a', 'd', 'gpio-c']) {
    const port = board.connectors.find((c) => c.id === id)!
    for (const k of ['digital', 'analog', 'gpio'] as const) {
      expect(compatible(port, kind(k))).toBe(true)
      expect(compatible(kind(k), port)).toBe(true)
    }
    for (const k of ['i2c', 'uart', 'power', 'xbee'] as const) {
      expect(compatible(port, kind(k))).toBe(false)
      expect(compatible(kind(k), port)).toBe(false)
    }
  }
  expect(compatible(kind('analog'), kind('digital'))).toBe(false)
})

test('switching sides uses the matching image without changing identity or size', () => {
  const eye = def('sensebox-eye')
  const back = componentFace(eye, 'back')
  expect(back.id).toBe(eye.id)
  expect([back.width, back.height]).toEqual([eye.width, eye.height])
  expect(back.image).toBe(eye.back!.image)
  expect(back.imageFrame).toEqual(eye.back!.imageFrame)
  expect(visibleSide({ side: 'back' }, def('hdc1080'))).toBe('front')
})

test('opposite-face connectors mirror horizontally and rotate with the board', () => {
  const eye = def('sensebox-eye')
  const port: Connector = {
    id: 'test',
    label: 'Test',
    kind: 'generic',
    side: 'back',
    x: 0.2,
    y: 0.7,
    direction: 'left',
  }
  for (const rotation of [0, 90, 180, 270]) {
    const back: Placed = { id: 'eye', defId: eye.id, x: 300, y: 400, rotation, side: 'back' }
    const front: Placed = { ...back, side: 'front' }
    expect(connectorPosition(front, eye, port)).toEqual(connectorPosition(back, eye, { ...port, x: 0.8 }))
    expect(connectorDirection(front, port)).toEqual(connectorDirection(back, { ...port, direction: 'right' }))
  }
})

test('USB connects to USB and generic ports only', () => {
  expect(compatible(kind('usb'), kind('usb'))).toBe(true)
  expect(compatible(kind('usb'), kind('generic'))).toBe(true)
  for (const k of ['i2c', 'digital', 'analog', 'gpio', 'uart', 'power', 'xbee'] as const) {
    expect(compatible(kind('usb'), kind(k))).toBe(false)
    expect(compatible(kind(k), kind('usb'))).toBe(false)
  }
  expect(def('sensebox-eye').connectors.find((c) => c.id === 'usb')?.kind).toBe('usb')
})

test('both MCUs have a USB-C port', () => {
  for (const id of ['sensebox-mcu-s2', 'sensebox-mcu-s3']) {
    expect(def(id).connectors.find((c) => c.id === 'usb')?.kind).toBe('usb')
  }
})

test('the USB-C cable plugs into the MCU-S2 USB port', () => {
  const plug = def('usb-c-cable').connectors[0]
  const socket = def('sensebox-mcu-s2').connectors.find((c) => c.id === 'usb')!
  expect(compatible(plug, socket)).toBe(true)
  expect(def('usb-c-cable').layer).toBe('below')
})
