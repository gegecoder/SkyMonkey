/** GM_registerMenuCommand → 扩展图标右键菜单 */

const created = new Set<string>()

export function menuItemId(uuid: string, commandId: string): string {
  return `skmenu:${uuid}:${commandId}`
}

export function parseMenuItemId(id: string): { uuid: string; commandId: string } | null {
  if (!id.startsWith('skmenu:')) return null
  const rest = id.slice('skmenu:'.length)
  const index = rest.indexOf(':')
  if (index <= 0) return null
  return { uuid: rest.slice(0, index), commandId: rest.slice(index + 1) }
}

export function registerMenuCommand(uuid: string, commandId: string, title: string): void {
  const key = menuItemId(uuid, commandId)
  if (created.has(key)) {
    try {
      chrome.contextMenus.update(key, { title, visible: true }).catch(() => undefined)
    } catch {
      /* 忽略 */
    }
    return
  }
  try {
    chrome.contextMenus.create({ id: key, title, contexts: ['action'] })
    created.add(key)
  } catch {
    /* 重复创建时忽略 */
  }
}

export function unregisterMenuCommand(uuid: string, commandId: string): void {
  const key = menuItemId(uuid, commandId)
  created.delete(key)
  try {
    chrome.contextMenus.update(key, { visible: false }).catch(() => undefined)
  } catch {
    /* 忽略 */
  }
}

export function resetMenus(): void {
  created.clear()
  try {
    chrome.contextMenus.removeAll()
  } catch {
    /* 忽略 */
  }
}
