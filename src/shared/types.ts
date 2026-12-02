/** SkyMonkey 共享类型定义 */

export type InjectionMode = 'userscripts' | 'userscripts-dynamic' | 'content'

export type RunAt = 'document-start' | 'document-end' | 'document-body' | 'document-idle'

export type SandboxMode = 'default' | 'raw' | 'raw+' | 'js' | '-js' | 'js+' | 'dom'

export type ThemeMode = 'dark' | 'light' | 'system'

export type Locale = 'zh-CN' | 'en'

export type AccentColor = 'orange' | 'gold' | 'violet'

export type FxStyle = 'rocket' | 'circle' | 'heart' | 'star'

export type IgnitePosition = 'inline' | 'corner'

export type ScriptState = 'running' | 'enabled' | 'disabled' | 'error'

export interface RequireItem {
  url: string
  sri?: string
}

export interface ResourceItem {
  name: string
  url: string
}

/** 元数据：由 .user.js 头部解析得到，与源码分离存储 */
export interface ScriptMeta {
  name: string
  namespace?: string
  version: string
  description?: string
  author?: string
  icon?: string
  icon64?: string
  matches: string[]
  includes: string[]
  excludes: string[]
  requires: RequireItem[]
  resources: ResourceItem[]
  grants: string[]
  connects: string[]
  runAt: RunAt
  noFrames: boolean
  unwrap: boolean
  sandbox?: SandboxMode
  updateURL?: string
  downloadURL?: string
  supportURL?: string
  homepage?: string
  antifeatures: string[]
  tags: string[]
  /** 原始头部键值，保留未识别项便于诊断 */
  raw: Record<string, string[]>
  warnings: string[]
}

export interface ScriptRecord {
  uuid: string
  meta: ScriptMeta
  source: string
  enabled: boolean
  /** 用户自定义排序，越小越靠前 */
  order: number
  createdAt: number
  updatedAt: number
  lastRunAt?: number
  lastError?: string
  /** 软删除时间戳，存在即位于回收站 */
  deletedAt?: number
  sourceUrl?: string
  mode?: InjectionMode
  /** 脚本级：跳过注入缓存（保存后强制重新注册） */
  skipCache?: boolean
  /** 历史版本，最多保留 10 条 */
  history?: ScriptVersion[]
  /** 数据版本，用于同源升级迁移 */
  schemaVersion: number
}

export interface ScriptVersion {
  source: string
  version: string
  at: number
}

export interface ScriptSummary {
  uuid: string
  name: string
  version: string
  description?: string
  author?: string
  enabled: boolean
  state: ScriptState
  runAt: RunAt
  matched: boolean
  tags: string[]
  icon?: string
  updatedAt: number
  lastRunAt?: number
  lastError?: string
  deletedAt?: number
  grants: string[]
  connects: string[]
  matches: string[]
}

export interface SoundSetting {
  kind: 'off' | 'builtin' | 'custom'
  dataUrl?: string
  name?: string
}

export interface FxSettings {
  /** 是否播放页面注入动画 */
  enabled: boolean
  /** 点火爆炸的造型 */
  style: FxStyle
  ignitePosition: IgnitePosition
  sound: SoundSetting
  /** 同页多脚本合并为连环炮 */
  combo: boolean
}

export interface WebdavSettings {
  enabled: boolean
  url: string
  username: string
  password: string
  auto: boolean
  intervalMinutes: number
}

export interface SyncSettings {
  /** 使用 chrome.storage.sync 作为默认同步方式 */
  browser: boolean
  webdav: WebdavSettings
}

export interface Settings {
  schemaVersion: number
  theme: ThemeMode
  locale: Locale
  accent: AccentColor
  density: 'comfortable' | 'compact'
  /** 是否在页面角落显示「本页脚本」浮层 */
  pagePanel: boolean
  fx: FxSettings
  injection: {
    mode: InjectionMode
    allFrames: boolean
  }
  advanced: {
    enabled: boolean
    showReplayButton: boolean
    /** 回收站保留天数；0 表示永久保留 */
    trashRetentionDays: number
  }
  sync: SyncSettings
  notifications: {
    onError: boolean
    onUpdate: boolean
  }
}

export interface Capabilities {
  /** chrome.userScripts 是否可用（需用户开启） */
  userScripts: boolean
  /** 是否支持多 worldId（Chrome 133+） */
  worlds: boolean
  /** 是否支持按标签页即时注入（Chrome 135+） */
  execute: boolean
  /** 是否支持用户脚本消息通道 */
  messaging: boolean
  version: string
  chromeVersion: string
}

export interface MatchedScript {
  uuid: string
  name: string
  version: string
  runAt: RunAt
  grants: string[]
  matched: boolean
  enabled: boolean
}

export interface TabScriptsResult {
  url: string
  top: boolean
  scripts: MatchedScript[]
  matchedCount: number
  fxStyle: FxStyle
  fxEnabled: boolean
  ignitePosition: IgnitePosition
  sound: SoundSetting
  /** 同页多脚本是否合并为连环炮 */
  combo: boolean
  executable: boolean
  /** 页面内「点火面板」：本页匹配的全部脚本（含已禁用），便于就地开关 */
  panel: MatchedScript[]
  panelText: PanelText
}

export interface PanelText {
  title: string
  hint: string
  on: string
  off: string
}

export type PartialDeep<T> = {
  [K in keyof T]?: T[K] extends object ? PartialDeep<T[K]> : T[K]
}

export interface ValueChangeEvent {
  uuid: string
  key: string
  oldValue?: unknown
  newValue?: unknown
  remote: boolean
}

export interface GmTabData {
  [key: string]: unknown
}

/** 权限风险等级：信息 / 警告 / 危险 */
export type RiskLevel = 'info' | 'warn' | 'danger'

export interface PermissionRisk {
  name: string
  level: RiskLevel
  reason: string
}

/** 兼容等级：L1 直接可用 / L2 部分限制 / L3 不支持 */
export type CompatLevel = 'L1' | 'L2' | 'L3'

export interface CompatReport {
  level: CompatLevel
  issues: string[]
}

export type DiffKind = 'same' | 'add' | 'del'

export interface DiffLine {
  kind: DiffKind
  text: string
  /** 原文件行号（same/del） */
  left?: number
  /** 新文件行号（same/add） */
  right?: number
}

export interface DiffResult {
  lines: DiffLine[]
  added: number
  removed: number
  truncated: boolean
}

export interface InstallPreview {
  source: string
  meta: ScriptMeta
  existing?: {
    uuid: string
    name: string
    version: string
    updatedAt: number
  }
  change: 'install' | 'update' | 'downgrade' | 'reinstall'
  diff: DiffResult
  addedGrants: string[]
  removedGrants: string[]
  addedConnects: string[]
  addedMatches: string[]
  risks: PermissionRisk[]
  compat: CompatReport
  /** GM_xmlhttpRequest 未声明 @connect 的域名 */
  undeclaredConnect: string[]
}

export interface LogView {
  id?: number
  time: number
  level: 'info' | 'warn' | 'error'
  uuid?: string
  scriptName?: string
  message: string
  detail?: unknown
}

export interface SyncConflict {
  uuid: string
  name: string
  localUpdatedAt: number
  remoteUpdatedAt: number
}

export interface SyncReport {
  ok: boolean
  direction: 'push' | 'pull' | 'both'
  at: number
  pushed: number
  pulled: number
  conflicts: SyncConflict[]
  error?: string
}
