import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { DB_NAME, DB_VERSION, STORE } from '../shared/constants'
import type { ScriptRecord } from '../shared/types'

export interface ValueEntry {
  id: string
  uuid: string
  key: string
  value: unknown
  updatedAt: number
}

export interface ResourceEntry {
  id: string
  uuid: string
  url: string
  name?: string
  mime?: string
  text: string
  dataUrl?: string
  fetchedAt: number
  sha256?: string
}

export interface SettingsEntry {
  key: string
  value: unknown
}

export interface LogEntry {
  id?: number
  time: number
  level: 'info' | 'warn' | 'error'
  uuid?: string
  message: string
  detail?: unknown
}

interface SkySchema extends DBSchema {
  scripts: {
    key: string
    value: ScriptRecord
    indexes: { 'by-updated': number }
  }
  values: {
    key: string
    value: ValueEntry
    indexes: { 'by-uuid': string }
  }
  resources: {
    key: string
    value: ResourceEntry
    indexes: { 'by-uuid': string }
  }
  settings: {
    key: string
    value: SettingsEntry
  }
  logs: {
    key: number
    value: LogEntry
    indexes: { 'by-time': number }
  }
}

export type SkyDB = IDBPDatabase<SkySchema>

let dbPromise: Promise<SkyDB> | null = null

export function getDb(): Promise<SkyDB> {
  if (!dbPromise) {
    dbPromise = openDB<SkySchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE.scripts)) {
          const scripts = db.createObjectStore(STORE.scripts, { keyPath: 'uuid' })
          scripts.createIndex('by-updated', 'updatedAt')
        }
        if (!db.objectStoreNames.contains(STORE.values)) {
          const values = db.createObjectStore(STORE.values, { keyPath: 'id' })
          values.createIndex('by-uuid', 'uuid')
        }
        if (!db.objectStoreNames.contains(STORE.resources)) {
          const resources = db.createObjectStore(STORE.resources, { keyPath: 'id' })
          resources.createIndex('by-uuid', 'uuid')
        }
        if (!db.objectStoreNames.contains(STORE.settings)) {
          db.createObjectStore(STORE.settings, { keyPath: 'key' })
        }
        if (!db.objectStoreNames.contains(STORE.logs)) {
          const logs = db.createObjectStore(STORE.logs, { keyPath: 'id', autoIncrement: true })
          logs.createIndex('by-time', 'time')
        }
      },
    })
  }
  return dbPromise
}

export function valueId(uuid: string, key: string): string {
  return `${uuid}\u0000${key}`
}

export function resourceId(uuid: string, url: string): string {
  return `${uuid}\u0000${url}`
}
