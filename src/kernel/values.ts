import { getDb, valueId } from './db'
import { emitEvent } from './events'
import type { ValueChangeEvent } from '../shared/types'

/** 读取某个脚本的全部存储值（用于注入快照） */
export async function listValues(uuid: string): Promise<Record<string, unknown>> {
  const db = await getDb()
  const entries = await db.getAllFromIndex('values', 'by-uuid', uuid)
  const out: Record<string, unknown> = {}
  for (const entry of entries) out[entry.key] = entry.value
  return out
}

export async function getValue(uuid: string, key: string): Promise<unknown> {
  const db = await getDb()
  const entry = await db.get('values', valueId(uuid, key))
  return entry?.value
}

export async function setValue(uuid: string, key: string, value: unknown): Promise<unknown> {
  const db = await getDb()
  const id = valueId(uuid, key)
  const old = await db.get('values', id)
  await db.put('values', { id, uuid, key, value, updatedAt: Date.now() })
  const payload: ValueChangeEvent = {
    uuid,
    key,
    oldValue: old?.value,
    newValue: value,
    remote: false,
  }
  emitEvent('values.changed', payload)
  return old?.value
}

export async function setValues(uuid: string, values: Record<string, unknown>): Promise<void> {
  for (const [key, value] of Object.entries(values)) {
    await setValue(uuid, key, value)
  }
}

export async function deleteValue(uuid: string, key: string): Promise<unknown> {
  const db = await getDb()
  const id = valueId(uuid, key)
  const old = await db.get('values', id)
  await db.delete('values', id)
  if (old) {
    emitEvent('values.changed', {
      uuid,
      key,
      oldValue: old.value,
      newValue: undefined,
      remote: false,
    } satisfies ValueChangeEvent)
  }
  return old?.value
}

export async function deleteValues(uuid: string, keys: string[]): Promise<void> {
  for (const key of keys) await deleteValue(uuid, key)
}

export async function listValueKeys(uuid: string): Promise<string[]> {
  const db = await getDb()
  const entries = await db.getAllFromIndex('values', 'by-uuid', uuid)
  return entries.map((e) => e.key)
}

export async function clearValues(uuid: string): Promise<number> {
  const db = await getDb()
  const entries = await db.getAllFromIndex('values', 'by-uuid', uuid)
  for (const entry of entries) await db.delete('values', entry.id)
  return entries.length
}
