/** Browser localStorage for the personal component catalog and the pre-library project. */
import { exampleDiagram, isDiagram } from './drawingLibrary'
import type { ComponentDef, Diagram } from './model'

/** Single project saved by editor versions before "My drawings". Only read for migration. */
const LEGACY_PROJECT_KEY = 'sensebox-wiring-project-v1'
const CUSTOM_COMPONENTS_KEY = 'sensebox-wiring-catalog-v1'

export function loadLegacyProject(): Diagram {
  try {
    const saved = JSON.parse(localStorage.getItem(LEGACY_PROJECT_KEY) ?? 'null')
    if (isDiagram(saved)) return saved
  } catch {
    // Ignore unreadable storage.
  }
  return exampleDiagram
}

export function loadCustomComponents(): ComponentDef[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_COMPONENTS_KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((d: ComponentDef) => d?.custom && d.id && Array.isArray(d.connectors))
  } catch {
    return []
  }
}

/** Returns false when storage is full (custom component images can be large). */
export function saveCustomComponents(components: ComponentDef[]): boolean {
  try {
    localStorage.setItem(CUSTOM_COMPONENTS_KEY, JSON.stringify(components))
    return true
  } catch {
    return false
  }
}
