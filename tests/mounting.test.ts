import { expect, test } from 'vitest'
import { compatible, connectorDirection, connectorPosition } from '../src/core/model'
import type { Cable, ComponentDef, Diagram } from '../src/core/model'
import { findMount, freeSocket, mountedComponents, plugConnector } from '../src/core/mounting'
import { def, defs } from './helpers'

const cable: Cable = {
  id: 'mount',
  from: { componentId: 'host', connectorId: 'xbee' },
  to: { componentId: 'module', connectorId: 'xbee' },
}
const diagram: Diagram = {
  version: 1,
  title: 'Mount',
  components: [
    { id: 'module', defId: 'ble-bee', x: 700, y: 500, rotation: 0 },
    { id: 'host', defId: 'sensebox-mcu-s2', x: 300, y: 300, rotation: 0 },
  ],
  cables: [cable],
}

test('a mounted module stays on its slot and follows every MCU quarter-turn', () => {
  const host = def('sensebox-mcu-s2')
  for (const rotation of [0, 90, 180, 270]) {
    const d = structuredClone(diagram)
    d.components[1].rotation = rotation
    d.components[1].x += 90
    const rendered = mountedComponents(d, defs)
    const module = rendered.find((p) => p.id === 'module')!
    const slot = connectorPosition(
      d.components[1],
      host,
      host.connectors.find((c) => c.id === 'xbee')!,
    )
    expect([module.x, module.y, module.rotation]).toEqual([slot.x, slot.y, rotation])
    expect(rendered.at(-1)?.id).toBe('module') // drawn above the host
    expect(d.components[0].x).toBe(700) // stored position is untouched
  }
})

test('mounts survive JSON, work in either cable direction and detach when the cable is removed', () => {
  expect(mountedComponents(JSON.parse(JSON.stringify(diagram)), defs)).toEqual(mountedComponents(diagram, defs))
  const reversed = { ...cable, from: cable.to, to: cable.from }
  expect(findMount(reversed, diagram.components, defs)).toEqual({
    cableId: 'mount',
    host: cable.from,
    module: cable.to,
  })
  expect(mountedComponents({ ...diagram, cables: [] }, defs).find((p) => p.id === 'module')?.x).toBe(700)
})

test('the BLE-Bee fits the header spacing and its image is not stretched', () => {
  const module = def('ble-bee')
  const host = def('sensebox-mcu-s2')
  expect(module.width).toBeLessThan(host.width * 0.4)
  const frame = module.imageFrame!
  expect(module.width / module.height).toBeCloseTo(frame.cropWidth / frame.cropHeight, 2)
  const xbee = module.connectors[0]
  expect(
    compatible(
      xbee,
      host.connectors.find((c) => c.id === 'xbee')!,
    ),
  ).toBe(true)
  expect(compatible(xbee, { kind: 'uart' })).toBe(false)
  expect(compatible(xbee, { kind: 'generic' })).toBe(false)
})

test('any controller with an XBee slot can host any Bee module from the catalog', () => {
  const wifiBee: ComponentDef = { ...def('ble-bee'), id: 'wifi-bee', name: 'WiFi-Bee' }
  const otherMcu: ComponentDef = { ...def('sensebox-mcu-s2'), id: 'future-mcu' }
  const all = new Map([...defs, [wifiBee.id, wifiBee], [otherMcu.id, otherMcu]])
  const d: Diagram = {
    ...diagram,
    components: [
      { id: 'module', defId: 'wifi-bee', x: 0, y: 0, rotation: 0 },
      { id: 'host', defId: 'future-mcu', x: 0, y: 0, rotation: 0 },
    ],
  }
  expect(findMount(cable, d.components, all)).not.toBeNull()
  // Two modules can never mount on each other.
  const twoModules = { ...d, components: d.components.map((p) => ({ ...p, defId: 'wifi-bee' })) }
  expect(findMount(cable, twoModules.components, all)).toBeNull()
})

test('free XBee slots prefer the given controller and skip occupied ones', () => {
  const bee = plugConnector(def('ble-bee'))!
  const twoHosts: Diagram = {
    ...diagram,
    components: [...diagram.components, { id: 'second', defId: 'sensebox-mcu-s2', x: 0, y: 0, rotation: 0 }],
  }
  expect(freeSocket(twoHosts, defs, bee)).toEqual({ componentId: 'second', connectorId: 'xbee' })
  expect(freeSocket({ ...twoHosts, cables: [] }, defs, bee, 'second')?.componentId).toBe('second')
  expect(freeSocket({ ...twoHosts, cables: [] }, defs, bee)?.componentId).toBe('host')
})

test('components with layer "below" are drawn first, mounted modules last', () => {
  const d: Diagram = {
    ...diagram,
    components: [
      ...diagram.components,
      { id: 'usb', defId: 'usb-c-cable', x: 0, y: 0, rotation: 0 },
      { id: 'sensor', defId: 'hdc1080', x: 0, y: 0, rotation: 0 },
    ],
  }
  expect(mountedComponents(d, defs).map((p) => p.id)).toEqual(['usb', 'host', 'sensor', 'module'])
})

test('the USB-C cable plugs into the MCU-S2 USB socket and follows every rotation', () => {
  const mcu = def('sensebox-mcu-s2')
  const cable = def('usb-c-cable')
  const socket = mcu.connectors.find((c) => c.id === 'usb')!
  const plug = plugConnector(cable)!
  expect(plug.kind).toBe('usb')
  for (const rotation of [0, 90, 180, 270]) {
    const d: Diagram = {
      version: 1,
      title: 'USB',
      components: [
        { id: 'mcu', defId: mcu.id, x: 400, y: 300, rotation },
        { id: 'usb', defId: cable.id, x: 0, y: 0, rotation: 0 },
      ],
      cables: [
        { id: 'c', from: { componentId: 'mcu', connectorId: 'usb' }, to: { componentId: 'usb', connectorId: plug.id } },
      ],
    }
    const placed = mountedComponents(d, defs)
    const usb = placed.find((p) => p.id === 'usb')!
    const plugPoint = connectorPosition(usb, cable, plug)
    const socketPoint = connectorPosition(d.components[0], mcu, socket)
    expect(plugPoint.x).toBeCloseTo(socketPoint.x, 6)
    expect(plugPoint.y).toBeCloseTo(socketPoint.y, 6)
    // The plug points into the socket.
    const into = connectorDirection(usb, plug)
    const out = connectorDirection(d.components[0], socket)
    expect(into.x).toBeCloseTo(-out.x, 6)
    expect(into.y).toBeCloseTo(-out.y, 6)
    // Drawn behind the MCU.
    expect(placed[0].id).toBe('usb')
  }
})

test('plugs only mount into sockets of the same kind, never into other plugs', () => {
  const plug = plugConnector(def('usb-c-cable'))!
  const components = [
    { id: 'a', defId: 'usb-c-cable', x: 0, y: 0, rotation: 0 },
    { id: 'b', defId: 'usb-c-cable', x: 0, y: 0, rotation: 0 },
    { id: 'mcu', defId: 'sensebox-mcu-s2', x: 0, y: 0, rotation: 0 },
  ]
  const between = (from: Cable['from'], to: Cable['to']): Cable => ({ id: 'x', from, to })
  expect(
    findMount(
      between({ componentId: 'a', connectorId: plug.id }, { componentId: 'b', connectorId: plug.id }),
      components,
      defs,
    ),
  ).toBeNull()
  expect(
    findMount(
      between({ componentId: 'mcu', connectorId: 'power' }, { componentId: 'a', connectorId: plug.id }),
      components,
      defs,
    ),
  ).toBeNull()
  expect(
    findMount(
      between({ componentId: 'mcu', connectorId: 'usb' }, { componentId: 'a', connectorId: plug.id }),
      components,
      defs,
    ),
  ).not.toBeNull()
})
