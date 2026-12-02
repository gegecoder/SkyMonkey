/**
 * 最小可用的 Chrome 扩展类型声明（仅声明本项目实际使用的 API）。
 * 不依赖 @types/chrome，避免版本漂移导致构建失败。
 */
declare namespace chrome {
  interface Event<T extends (...args: never[]) => unknown> {
    addListener(listener: T): void
    removeListener(listener: T): void
    hasListener(listener: T): boolean
  }

  interface MessageSender {
    tab?: tabs.Tab
    frameId?: number
    documentId?: string
    url?: string
    id?: string
  }

  interface Port {
    name: string
    sender?: MessageSender
    postMessage(message: unknown): void
    disconnect(): void
    onMessage: Event<(message: unknown) => void>
    onDisconnect: Event<(port: Port) => void>
  }

  namespace runtime {
    const id: string | undefined
    const lastError: { message?: string } | undefined
    function getURL(path: string): string
    function getManifest(): { version: string; name?: string } & Record<string, unknown>
    function sendMessage(message: unknown, callback?: (response: unknown) => void): void
    function connect(info?: { name?: string }): Port
    const onMessage: Event<
      (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean | void
    >
    const onConnect: Event<(port: Port) => void>
    const onInstalled: Event<(details: { reason: string }) => void>
    const onStartup: Event<() => void>
    const onSuspend: Event<() => void>
    const onUserScriptMessage: Event<
      (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean | void
    >
    const onUserScriptConnect: Event<(port: Port) => void>
  }

  namespace tabs {
    interface Tab {
      id?: number
      url?: string
      title?: string
      active?: boolean
      windowId?: number
      status?: string
    }
    function get(tabId: number): Promise<Tab>
    function query(queryInfo: Record<string, unknown>): Promise<Tab[]>
    function create(props: {
      url?: string
      active?: boolean
      openerTabId?: number
    }): Promise<Tab>
    function reload(tabId?: number, props?: { bypassCache?: boolean }): Promise<void>
    function sendMessage(tabId: number, message: unknown, callback?: (response: unknown) => void): void
    function update(tabId: number, props: { url?: string }): Promise<Tab>
    const onUpdated: Event<
      (tabId: number, changeInfo: { status?: string; url?: string }, tab: Tab) => void
    >
  }

  namespace storage {
    interface StorageArea {
      get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>
      set(items: Record<string, unknown>): Promise<void>
      remove(keys: string | string[]): Promise<void>
      clear(): Promise<void>
    }
    const local: StorageArea
    const sync: StorageArea
    const session: StorageArea
  }

  namespace alarms {
    interface Alarm {
      name: string
      scheduledTime: number
      periodInMinutes?: number
    }
    function create(name: string, info: { when?: number; delayInMinutes?: number; periodInMinutes?: number }): void
    function clear(name?: string): Promise<boolean>
    function getAll(): Promise<Alarm[]>
    const onAlarm: Event<(alarm: Alarm) => void>
  }

  namespace action {
    function setBadgeText(details: { tabId?: number; text: string }): Promise<void>
    function setBadgeBackgroundColor(details: { tabId?: number; color: string }): Promise<void>
    function setTitle(details: { tabId?: number; title: string }): Promise<void>
  }

  namespace i18n {
    /** 浏览器界面语言（如 zh-CN、en-US） */
    function getUILanguage(): string
  }

  namespace cookies {
    interface Cookie {
      name: string
      value: string
      domain: string
      path: string
      secure: boolean
      httpOnly: boolean
      sameSite?: string
      expirationDate?: number
      storeId?: string
    }
    interface CookieDetails {
      url?: string
      name?: string
      domain?: string
      path?: string
      value?: string
      secure?: boolean
      httpOnly?: boolean
      sameSite?: string
      expirationDate?: number
      storeId?: string
    }
    function getAll(details: Record<string, unknown>): Promise<Cookie[]>
    function set(details: CookieDetails): Promise<Cookie | null>
    function remove(details: { url: string; name: string; storeId?: string }): Promise<
      { name: string; url: string } | null
    >
  }

  namespace downloads {
    function download(options: {
      url: string
      filename?: string
      saveAs?: boolean
      conflictAction?: string
    }): Promise<number>
  }

  namespace notifications {
    interface NotificationOptions {
      type?: string
      iconUrl?: string
      title?: string
      message?: string
      contextMessage?: string
      silent?: boolean
    }
    function create(notificationId: string | undefined, options: NotificationOptions): Promise<string>
    function clear(notificationId: string): Promise<boolean>
  }

  namespace contextMenus {
    interface CreateProperties {
      id: string
      title: string
      contexts?: string[]
      parentId?: string
      visible?: boolean
    }
    function create(props: CreateProperties, callback?: () => void): string | number
    function update(id: string, props: { title?: string; visible?: boolean }): Promise<void>
    function removeAll(callback?: () => void): void
    const onClicked: Event<(info: { menuItemId: string | number; tabId?: number }, tab?: tabs.Tab) => void>
  }

  namespace userScripts {
    type ExecutionWorld = 'MAIN' | 'USER_SCRIPT'

    interface ScriptSource {
      code?: string
      file?: string
    }

    interface RegisteredUserScript {
      id: string
      matches?: string[]
      excludeMatches?: string[]
      js?: ScriptSource[]
      runAt?: 'document_start' | 'document_end' | 'document_idle'
      allFrames?: boolean
      world?: ExecutionWorld
      worldId?: string
    }

    interface WorldProperties {
      worldId?: string
      messaging?: boolean
      csp?: string
    }

    interface InjectionTarget {
      tabId: number
      frameIds?: number[]
      documentIds?: string[]
    }

    interface UserScriptInjection {
      js: ScriptSource[]
      target: InjectionTarget
      world?: ExecutionWorld
      worldId?: string
      injectImmediately?: boolean
      runAt?: 'document_start' | 'document_end' | 'document_idle'
    }

    interface InjectionResult {
      frameId?: number
      documentId?: string
      error?: string
      result?: unknown
    }

    function register(scripts: RegisteredUserScript[]): Promise<void>
    function update(scripts: RegisteredUserScript[]): Promise<void>
    function getScripts(filter?: { ids?: string[] }): Promise<RegisteredUserScript[]>
    function unregister(filter?: { ids?: string[] }): Promise<void>
    function configureWorld(properties: WorldProperties): Promise<void>
    function getWorldConfigurations(): Promise<WorldProperties[]>
    function resetWorldConfiguration(worldId?: string): Promise<void>
    function execute(injection: UserScriptInjection): Promise<InjectionResult[]>
  }
}
