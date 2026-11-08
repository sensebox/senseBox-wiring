import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(new URL('../src/connections.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } })
const { connectionError, portOccupied, cableTopologyError } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const port = (componentId, connectorId) => ({ componentId, connectorId })
const wire = (a, ap, b, bp) => ({ id: `${a}-${b}`, from: port(a, ap), to: port(b, bp) })
const chain = [wire('a', 'right', 'b', 'left'), wire('b', 'right', 'c', 'left')]

test('a port can hold only one cable, whether it is the source or destination', () => {
  assert.equal(portOccupied(chain, port('a', 'right')), true)
  assert.equal(portOccupied(chain, port('b', 'left')), true)
  assert.match(connectionError(chain, port('a', 'right'), port('d', 'left')), /already has a cable/)
  assert.match(connectionError(chain, port('d', 'right'), port('b', 'left')), /already has a cable/)
})
test('rejects self-connections and loops using otherwise free ports', () => {
  assert.match(connectionError([], port('a', 'left'), port('a', 'right')), /different components/)
  assert.match(connectionError(chain, port('c', 'right'), port('a', 'left')), /loop/)
  assert.match(connectionError(chain, port('a', 'left'), port('c', 'right')), /loop/)
  assert.match(connectionError([chain[0]], port('b', 'right'), port('a', 'left')), /loop/)
})
test('allows extending chains, joining separate chains and reusing a freed port', () => {
  assert.equal(connectionError(chain, port('c', 'right'), port('d', 'left')), null)
  assert.equal(connectionError([...chain, wire('d', 'right', 'e', 'left')], port('c', 'right'), port('d', 'left')), null)
  assert.equal(connectionError([chain[0]], port('b', 'right'), port('d', 'left')), null)
})
test('import validation rejects loops and multiple cables on one port', () => {
  assert.equal(cableTopologyError(chain), null)
  assert.match(cableTopologyError([...chain, wire('c', 'right', 'a', 'left')]), /loop/)
  assert.match(cableTopologyError([...chain, wire('a', 'right', 'd', 'left')]), /already has a cable/)
})
