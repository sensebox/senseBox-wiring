import { expect, test } from 'vitest'
import { cableTopologyError, connectionError, connectorKinds, portOccupied } from '../src/core/connections'
import type { Cable, ConnectorKind, Endpoint, Placed } from '../src/core/model'
import { defs } from './helpers'

const port = (componentId: string, connectorId: string): Endpoint => ({ componentId, connectorId })
const wire = (a: string, ap: string, b: string, bp: string): Cable => ({
  id: `${a}-${b}-${ap}`,
  from: port(a, ap),
  to: port(b, bp),
})

/** Ports named after their kind, e.g. "i2c-left" is an I²C port, "power" a power port. */
const kindOf = (end: Endpoint) => end.connectorId.split('-')[0] as ConnectorKind

const chain = [wire('a', 'i2c-right', 'b', 'i2c-left'), wire('b', 'i2c-right', 'c', 'i2c-left')]

test('a port holds only one cable, as source or destination', () => {
  expect(portOccupied(chain, port('a', 'i2c-right'))).toBe(true)
  expect(portOccupied(chain, port('b', 'i2c-left'))).toBe(true)
  expect(connectionError(chain, port('a', 'i2c-right'), port('d', 'i2c-left'), kindOf)).toMatch(/already has a cable/)
  expect(connectionError(chain, port('d', 'i2c-right'), port('b', 'i2c-left'), kindOf)).toMatch(/already has a cable/)
  expect(connectionError(chain, port('a', 'power'), port('b', 'i2c-left'), kindOf)).toMatch(/already has a cable/)
})

test('rejects self-connections and I²C loops', () => {
  expect(connectionError([], port('a', 'power'), port('a', 'power-2'), kindOf)).toMatch(/different components/)
  expect(connectionError(chain, port('c', 'i2c-right'), port('a', 'i2c-left'), kindOf)).toMatch(/loop/)
  expect(connectionError(chain, port('a', 'i2c-left'), port('c', 'i2c-right'), kindOf)).toMatch(/loop/)
  expect(connectionError([chain[0]], port('b', 'i2c-right'), port('a', 'i2c-left'), kindOf)).toMatch(/loop/)
  // An I²C port connected to a generic port is still part of the bus.
  expect(connectionError(chain, port('c', 'i2c-right'), port('a', 'generic'), kindOf)).toMatch(/loop/)
})

test('allows extending chains, joining separate chains and reusing a freed port', () => {
  expect(connectionError(chain, port('c', 'i2c-right'), port('d', 'i2c-left'), kindOf)).toBeNull()
  const twoChains = [...chain, wire('d', 'i2c-right', 'e', 'i2c-left')]
  expect(connectionError(twoChains, port('c', 'i2c-right'), port('d', 'i2c-left'), kindOf)).toBeNull()
  expect(connectionError([chain[0]], port('b', 'i2c-right'), port('d', 'i2c-left'), kindOf)).toBeNull()
})

test('a battery case may connect to the MCU with both a power and a Qwiic cable', () => {
  const power = wire('mcu', 'power', 'battery', 'power')
  expect(connectionError([power], port('mcu', 'i2c'), port('battery', 'i2c'), kindOf)).toBeNull()
  const qwiic = wire('mcu', 'i2c', 'battery', 'i2c')
  expect(connectionError([qwiic], port('mcu', 'power'), port('battery', 'power'), kindOf)).toBeNull()
  expect(cableTopologyError([power, qwiic], kindOf)).toBeNull()
})

test('non-I²C cables may form loops', () => {
  const gpio = [wire('a', 'digital-1', 'b', 'digital-1'), wire('b', 'digital-2', 'c', 'digital-1')]
  expect(connectionError(gpio, port('c', 'digital-2'), port('a', 'digital-2'), kindOf)).toBeNull()
  // …and do not count towards I²C loops.
  expect(connectionError(gpio, port('a', 'i2c'), port('c', 'i2c'), kindOf)).toBeNull()
})

test('import validation rejects I²C loops and multiple cables on one port', () => {
  expect(cableTopologyError(chain, kindOf)).toBeNull()
  expect(cableTopologyError([...chain, wire('c', 'i2c-right', 'a', 'i2c-left')], kindOf)).toMatch(/loop/)
  expect(cableTopologyError([...chain, wire('a', 'i2c-right', 'd', 'i2c-left')], kindOf)).toMatch(/already has a cable/)
})

test('connector kinds are looked up from the placed components', () => {
  const components: Placed[] = [{ id: 'mcu', defId: 'sensebox-mcu-s2', x: 0, y: 0, rotation: 0 }]
  const lookup = connectorKinds(components, defs)
  expect(lookup(port('mcu', 'i2c1'))).toBe('i2c')
  expect(lookup(port('mcu', 'power'))).toBe('power')
  expect(lookup(port('mcu', 'missing'))).toBeUndefined()
  expect(lookup(port('unknown', 'i2c1'))).toBeUndefined()
})
