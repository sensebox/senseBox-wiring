/**
 * Cable rules:
 * - every port holds at most one cable;
 * - I²C devices are daisy-chained, so I²C cables must not form a loop.
 * Other signals (power, GPIO, USB …) may run in parallel, e.g. a battery case connected to the
 * MCU with both a power cable and a Qwiic cable.
 */
import type { Cable, ComponentDef, ConnectorKind, Endpoint, Placed } from './model'

/** Looks up the connector kind at a cable end. */
export type KindOf = (end: Endpoint) => ConnectorKind | undefined

/** A KindOf for the components of a diagram. */
export function connectorKinds(components: Placed[], defs: Map<string, ComponentDef>): KindOf {
  const defIds = new Map(components.map((p) => [p.id, p.defId]))
  return (end) => defs.get(defIds.get(end.componentId) ?? '')?.connectors.find((c) => c.id === end.connectorId)?.kind
}

export function portOccupied(cables: Cable[], port: Endpoint) {
  return cables.some((cable) =>
    [cable.from, cable.to].some((end) => end.componentId === port.componentId && end.connectorId === port.connectorId),
  )
}

/** A cable is part of the I²C bus if either end is an I²C port. */
const isI2c = (from: Endpoint, to: Endpoint, kindOf: KindOf) => kindOf(from) === 'i2c' || kindOf(to) === 'i2c'

/** Why a new cable between two ports is not allowed, or null if it is. */
export function connectionError(cables: Cable[], from: Endpoint, to: Endpoint, kindOf: KindOf): string | null {
  if (from.componentId === to.componentId) return 'Connect two different components.'
  if (portOccupied(cables, from) || portOccupied(cables, to)) {
    return 'This port already has a cable. Remove it or choose a free port.'
  }
  if (!isI2c(from, to, kindOf)) return null

  // The I²C cables must form a forest: a new I²C cable has to join two separate chains.
  const neighbors = new Map<string, string[]>()
  for (const cable of cables) {
    if (!isI2c(cable.from, cable.to, kindOf)) continue
    const a = cable.from.componentId
    const b = cable.to.componentId
    neighbors.set(a, [...(neighbors.get(a) ?? []), b])
    neighbors.set(b, [...(neighbors.get(b) ?? []), a])
  }

  const remaining = [from.componentId]
  const visited = new Set<string>()
  while (remaining.length) {
    const id = remaining.pop()!
    if (id === to.componentId) {
      return 'This I²C connection would close a loop. Choose a component outside this I²C chain.'
    }
    if (visited.has(id)) continue
    visited.add(id)
    remaining.push(...(neighbors.get(id) ?? []))
  }
  return null
}

/** Validate all cables of an imported diagram. */
export function cableTopologyError(cables: Cable[], kindOf: KindOf): string | null {
  const accepted: Cable[] = []
  for (const cable of cables) {
    const error = connectionError(accepted, cable.from, cable.to, kindOf)
    if (error) return error
    accepted.push(cable)
  }
  return null
}
