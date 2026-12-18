/** Cable rules: one cable per port, and no loops between components. */
import type { Cable, Endpoint } from './model'

export function portOccupied(cables: Cable[], port: Endpoint) {
  return cables.some((cable) =>
    [cable.from, cable.to].some((end) => end.componentId === port.componentId && end.connectorId === port.connectorId),
  )
}

/**
 * Why a new cable between two ports is not allowed, or null if it is.
 * Components must form a forest: a new cable has to join two separate chains.
 */
export function connectionError(cables: Cable[], from: Endpoint, to: Endpoint): string | null {
  if (from.componentId === to.componentId) return 'Connect two different components.'
  if (portOccupied(cables, from) || portOccupied(cables, to)) {
    return 'This port already has a cable. Remove it or choose a free port.'
  }

  const neighbors = new Map<string, string[]>()
  for (const cable of cables) {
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
      return 'This connection would close a cable loop. Choose a component outside this chain.'
    }
    if (visited.has(id)) continue
    visited.add(id)
    remaining.push(...(neighbors.get(id) ?? []))
  }
  return null
}

/** Validate all cables of an imported diagram. */
export function cableTopologyError(cables: Cable[]): string | null {
  const accepted: Cable[] = []
  for (const cable of cables) {
    const error = connectionError(accepted, cable.from, cable.to)
    if (error) return error
    accepted.push(cable)
  }
  return null
}
