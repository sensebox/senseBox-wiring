/**
 * XBee mounting: a module with an `xbee` connector (e.g. the BLE-Bee) plugs straight into a
 * controller's `xbee` slot. It is stored as a normal cable between the two `xbee` connectors,
 * but drawn without a cable: the module sits on the slot and moves and rotates with its host.
 *
 * Any controller (category "controllers") with an `xbee` connector can host, and any other
 * component with an `xbee` connector can be mounted, so new Bees only need a catalog file.
 */
import { portOccupied } from './connections'
import { connectorPosition } from './model'
import type { Cable, ComponentDef, Diagram, Endpoint, Placed } from './model'

export type Mount = { cableId: string; host: Endpoint; module: Endpoint }

type Defs = Map<string, ComponentDef>

const xbeeConnector = (def: ComponentDef | undefined, connectorId: string) =>
  def?.connectors.find((c) => c.id === connectorId && c.kind === 'xbee')

const isHost = (def: ComponentDef | undefined) => def?.category === 'controllers'

/** The mount a cable represents, or null for an ordinary cable. */
export function findMount(cable: Cable, components: Placed[], defs: Defs): Mount | null {
  const defOf = (e: Endpoint) => defs.get(components.find((p) => p.id === e.componentId)?.defId ?? '')
  for (const [host, module] of [
    [cable.from, cable.to],
    [cable.to, cable.from],
  ]) {
    const hostDef = defOf(host)
    const moduleDef = defOf(module)
    if (
      isHost(hostDef) &&
      !isHost(moduleDef) &&
      xbeeConnector(hostDef, host.connectorId) &&
      xbeeConnector(moduleDef, module.connectorId)
    ) {
      return { cableId: cable.id, host, module }
    }
  }
  return null
}

export function findMounts(diagram: Diagram, defs: Defs): Mount[] {
  return diagram.cables.flatMap((c) => findMount(c, diagram.components, defs) ?? [])
}

/**
 * Components with mounted modules moved onto their host's slot. Mounted modules are sorted
 * last so they are drawn above their host.
 */
export function mountedComponents(diagram: Diagram, defs: Defs): Placed[] {
  const mounts = findMounts(diagram, defs)
  const isMounted = (p: Placed) => mounts.some((m) => m.module.componentId === p.id)
  return diagram.components
    .map((p) => {
      const mount = mounts.find((m) => m.module.componentId === p.id)
      const host = mount && diagram.components.find((h) => h.id === mount.host.componentId)
      const hostDef = host && defs.get(host.defId)
      const slot = mount && xbeeConnector(hostDef, mount.host.connectorId)
      if (!host || !hostDef || !slot) return p
      return { ...p, ...connectorPosition(host, hostDef, slot), rotation: host.rotation }
    })
    .sort((a, b) => Number(isMounted(a)) - Number(isMounted(b)))
}

/** The module's own XBee connector, if the component can be mounted. */
export function moduleXbeeConnector(def: ComponentDef) {
  return isHost(def) ? undefined : def.connectors.find((c) => c.kind === 'xbee')
}

/** A free XBee slot on any host, preferring the given component (e.g. the selected MCU). */
export function freeXbeeSlot(diagram: Diagram, defs: Defs, preferId?: string): Endpoint | undefined {
  const slots = diagram.components.flatMap((p) => {
    const def = defs.get(p.defId)
    if (!def || !isHost(def)) return []
    return def.connectors
      .filter((c) => c.kind === 'xbee')
      .map((c) => ({ componentId: p.id, connectorId: c.id }))
      .filter((e) => !portOccupied(diagram.cables, e))
  })
  return slots.find((s) => s.componentId === preferId) ?? slots[0]
}
