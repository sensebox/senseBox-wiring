/**
 * Plugs: components that attach directly onto another component instead of using a cable,
 * e.g. a BLE-Bee in the MCU's XBee slot, or a USB-C cable in the MCU's USB-C socket.
 *
 * A plug is a connector with `"mount": true` (XBee connectors on non-controllers count as plugs
 * automatically). It attaches to a free connector of the same kind that is not itself a plug,
 * the socket. The connection is stored as a normal cable between the two connectors, but no
 * cable is drawn: the plugged component is placed so that its plug sits on the socket, pointing
 * into it, and it moves and rotates with the socket's component.
 */
import { portOccupied } from './connections'
import { connectorDirection, connectorPosition, sizeOf } from './model'
import type { Cable, ComponentDef, Connector, Diagram, Endpoint, Placed } from './model'

export type Mount = { cableId: string; host: Endpoint; module: Endpoint }

type Defs = Map<string, ComponentDef>

/** Whether a connector plugs directly into a socket. */
export function isPlug(def: ComponentDef, connector: Connector) {
  return connector.mount === true || (connector.kind === 'xbee' && def.category !== 'controllers')
}

/** The component's plug connector, if it has one. */
export function plugConnector(def: ComponentDef) {
  return def.connectors.find((c) => isPlug(def, c))
}

function resolve(e: Endpoint, components: Placed[], defs: Defs) {
  const placed = components.find((p) => p.id === e.componentId)
  const def = placed && defs.get(placed.defId)
  const connector = def?.connectors.find((c) => c.id === e.connectorId)
  return placed && def && connector ? { placed, def, connector } : null
}

/** The mount a cable represents, or null for an ordinary cable. */
export function findMount(cable: Cable, components: Placed[], defs: Defs): Mount | null {
  for (const [host, module] of [
    [cable.from, cable.to],
    [cable.to, cable.from],
  ]) {
    const socket = resolve(host, components, defs)
    const plug = resolve(module, components, defs)
    if (
      socket &&
      plug &&
      isPlug(plug.def, plug.connector) &&
      !isPlug(socket.def, socket.connector) &&
      plug.connector.kind === socket.connector.kind
    ) {
      return { cableId: cable.id, host, module }
    }
  }
  return null
}

export function findMounts(diagram: Diagram, defs: Defs): Mount[] {
  return diagram.cables.flatMap((c) => findMount(c, diagram.components, defs) ?? [])
}

/** Position of a plugged component: its plug on the socket, pointing into the socket. */
function pluggedPosition(host: Placed, hostDef: ComponentDef, socket: Connector, def: ComponentDef, plug: Connector) {
  const socketPoint = connectorPosition(host, hostDef, socket)
  const socketDirection = connectorDirection(host, socket)
  const plugDirection = connectorDirection({ ...host, rotation: 0, side: plug.side ?? 'front' }, plug)
  // Rotate so the plug's direction is opposite to the socket's (the plug faces into the socket).
  const radians =
    Math.atan2(socketDirection.y, socketDirection.x) + Math.PI - Math.atan2(plugDirection.y, plugDirection.x)
  const rotation = Math.round(((((radians * 180) / Math.PI) % 360) + 360) % 360)
  // Shift the component so that its plug lands on the socket.
  const plugOffset = connectorPosition({ id: '', defId: def.id, x: 0, y: 0, rotation }, def, plug)
  return { x: socketPoint.x - plugOffset.x, y: socketPoint.y - plugOffset.y, rotation }
}

/**
 * Components with plugged components moved onto their sockets, in drawing order:
 * components with `layer: "below"` first, then the rest, then plugged components above their host.
 */
export function mountedComponents(diagram: Diagram, defs: Defs): Placed[] {
  const mounts = findMounts(diagram, defs)
  const drawOrder = (p: Placed) =>
    defs.get(p.defId)?.layer === 'below' ? 0 : mounts.some((m) => m.module.componentId === p.id) ? 2 : 1
  return diagram.components
    .map((p) => {
      const mount = mounts.find((m) => m.module.componentId === p.id)
      const socket = mount && resolve(mount.host, diagram.components, defs)
      const plug = mount && resolve(mount.module, diagram.components, defs)
      if (!socket || !plug) return p
      return { ...p, ...pluggedPosition(socket.placed, socket.def, socket.connector, plug.def, plug.connector) }
    })
    .sort((a, b) => drawOrder(a) - drawOrder(b))
}

/** A free socket for the plug, preferring the given component (e.g. the selected MCU). */
export function freeSocket(diagram: Diagram, defs: Defs, plug: Connector, preferId?: string): Endpoint | undefined {
  const sockets = diagram.components.flatMap((p) => {
    const def = defs.get(p.defId)
    if (!def) return []
    return def.connectors
      .filter((c) => c.kind === plug.kind && !isPlug(def, c))
      .map((c) => ({ componentId: p.id, connectorId: c.id }))
      .filter((e) => !portOccupied(diagram.cables, e))
  })
  return sockets.find((s) => s.componentId === preferId) ?? sockets[0]
}

/** How far a component moves away from its socket when it is unplugged. */
export const unplugOffset = (def: ComponentDef) => sizeOf(def).w + 25
