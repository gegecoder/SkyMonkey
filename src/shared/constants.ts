/** 全局共享常量 */
import { version as pkgVersion } from '../../package.json'

export const APP_NAME = 'SkyMonkey'
export const APP_NAME_CN = '窜天猴'
/** 版本号唯一来源：package.json 的 version 字段（构建时内联） */
export const APP_VERSION: string = pkgVersion

export const DB_NAME = 'skymonkey'
export const DB_VERSION = 1

export const STORE = {
  scripts: 'scripts',
  values: 'values',
  resources: 'resources',
  settings: 'settings',
  logs: 'logs',
} as const

/** chrome.runtime.connect 端口名 */
export const PORT_UI = 'sk-ui'
export const PORT_GM_PREFIX = 'sk-gm:'

/** 内容脚本与内核之间的消息前缀 */
export const MSG_PREFIX = 'sk:'

/** 动效层级：低于站点最高层级，但高于常规浮层 */
export const FX_Z_INDEX = 2147483646

/** 页面动效总时长（毫秒） */
export const FX_DURATION = 1280
export const FX_LAUNCH_MS = 620
export const FX_PARTICLE_COUNT = 48
export const FX_SPARK_COUNT = 24
export const FX_COMBO_GAP = 120
export const FX_COMBO_MAX = 3

/** 点火的界面轻量动效时长 */
export const IGNITE_MS = 360

export const BRAND = {
  orange: '#FF6B2C',
  orangeHover: '#FF824F',
  gold: '#FFC53D',
  night: '#0E0B1A',
  surface: '#161226',
}

/** 运行状态 */
export const SCRIPT_STATE = {
  running: 'running',
  enabled: 'enabled',
  disabled: 'disabled',
  error: 'error',
} as const
