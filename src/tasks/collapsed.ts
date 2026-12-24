/** Which groups of the task list are folded away. Remembered on this device. */
const STORAGE_KEY = 'tr-collapsed-groups'

export function parseCollapsed(raw: string | null): Set<string> {
  try {
    const ids: unknown = JSON.parse(raw ?? '[]')
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

export function toggled(collapsed: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(collapsed)
  if (!next.delete(id)) next.add(id)
  return next
}

export function loadCollapsed(): Set<string> {
  try {
    return parseCollapsed(localStorage.getItem(STORAGE_KEY))
  } catch {
    return new Set()
  }
}

export function saveCollapsed(collapsed: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...collapsed]))
  } catch {
    /* ignore */
  }
}
