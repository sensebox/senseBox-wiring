import { connectorPosition } from './model'
import type { Cable, ComponentDef, Diagram } from './model'

export function xbeeMount(cable: Cable, diagram: Diagram) {
  for (const [host, module] of [[cable.from, cable.to], [cable.to, cable.from]]) {
    if (host.connectorId === 'xbee' && module.connectorId === 'xbee' &&
      diagram.components.some(p => p.id === host.componentId && p.defId === 'sensebox-mcu-s2') &&
      diagram.components.some(p => p.id === module.componentId && p.defId === 'ble-bee')) {
      return { hostId: host.componentId, moduleId: module.componentId }
    }
  }
  return null
}

export function mountedComponents(diagram: Diagram, defs: Map<string, ComponentDef>) {
  const mounts = diagram.cables.flatMap(c => { const mount = xbeeMount(c, diagram); return mount ? [mount] : [] })
  return diagram.components.map(p => {
    const mount = mounts.find(m => m.moduleId === p.id)
    const host = mount && diagram.components.find(h => h.id === mount.hostId)
    const def = host && defs.get(host.defId)
    const slot = def?.connectors.find(c => c.id === 'xbee')
    return host && def && slot ? { ...p, ...connectorPosition(host, def, slot), rotation: host.rotation } : p
  }).sort((a, b) => Number(mounts.some(m => m.moduleId === a.id)) - Number(mounts.some(m => m.moduleId === b.id)))
}
