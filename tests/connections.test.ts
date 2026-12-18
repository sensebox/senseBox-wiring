import { expect, test } from 'vitest'
import { cableTopologyError, connectionError, portOccupied } from '../src/core/connections'
import type { Cable } from '../src/core/model'

const port = (componentId: string, connectorId: string) => ({ componentId, connectorId })
const wire = (a: string, ap: string, b: string, bp: string): Cable => ({
  id: `${a}-${b}`,
  from: port(a, ap),
  to: port(b, bp),
})
const chain = [wire('a', 'right', 'b', 'left'), wire('b', 'right', 'c', 'left')]

test('a port holds only one cable, as source or destination', () => {
  expect(portOccupied(chain, port('a', 'right'))).toBe(true)
  expect(portOccupied(chain, port('b', 'left'))).toBe(true)
  expect(connectionError(chain, port('a', 'right'), port('d', 'left'))).toMatch(/already has a cable/)
  expect(connectionError(chain, port('d', 'right'), port('b', 'left'))).toMatch(/already has a cable/)
})

test('rejects self-connections and loops through otherwise free ports', () => {
  expect(connectionError([], port('a', 'left'), port('a', 'right'))).toMatch(/different components/)
  expect(connectionError(chain, port('c', 'right'), port('a', 'left'))).toMatch(/loop/)
  expect(connectionError(chain, port('a', 'left'), port('c', 'right'))).toMatch(/loop/)
  expect(connectionError([chain[0]], port('b', 'right'), port('a', 'left'))).toMatch(/loop/)
})

test('allows extending chains, joining separate chains and reusing a freed port', () => {
  expect(connectionError(chain, port('c', 'right'), port('d', 'left'))).toBeNull()
  expect(connectionError([...chain, wire('d', 'right', 'e', 'left')], port('c', 'right'), port('d', 'left'))).toBeNull()
  expect(connectionError([chain[0]], port('b', 'right'), port('d', 'left'))).toBeNull()
})

test('import validation rejects loops and multiple cables on one port', () => {
  expect(cableTopologyError(chain)).toBeNull()
  expect(cableTopologyError([...chain, wire('c', 'right', 'a', 'left')])).toMatch(/loop/)
  expect(cableTopologyError([...chain, wire('a', 'right', 'd', 'left')])).toMatch(/already has a cable/)
})
