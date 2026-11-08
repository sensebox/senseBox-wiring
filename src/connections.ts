import type { Cable, Endpoint } from './model'

export function portOccupied(cables: Cable[], port: Endpoint) {
  return cables.some(cable => [cable.from, cable.to].some(endpoint =>
    endpoint.componentId === port.componentId && endpoint.connectorId === port.connectorId
  ))
}

/** Components form a forest: a new edge must join two separate chains. */
export function connectionError(cables: Cable[], from: Endpoint, to: Endpoint): string | null {
  if (from.componentId === to.componentId) return 'Connect two different components.'
  if (portOccupied(cables, from) || portOccupied(cables, to)) {
    return 'This port already has a cable. Remove it or choose a free port.'
  }
  const neighbors = new Map<string, string[]>()
  for (const cable of cables) {
    const a = cable.from.componentId, b = cable.to.componentId
    neighbors.set(a, [...(neighbors.get(a) ?? []), b])
    neighbors.set(b, [...(neighbors.get(b) ?? []), a])
  }
  const remaining = [from.componentId], visited = new Set<string>()
  while (remaining.length) {
    const id = remaining.pop()!
    if (id === to.componentId) return 'This connection would close a cable loop. Choose a component outside this chain.'
    if (visited.has(id)) continue
    visited.add(id)
    remaining.push(...(neighbors.get(id) ?? []))
  }
  return null
}

export function cableTopologyError(cables: Cable[]): string | null {
  const accepted: Cable[] = []
  for (const cable of cables) {
    const error = connectionError(accepted, cable.from, cable.to)
    if (error) return error
    accepted.push(cable)
  }
  return null
}
