/** RPC 协议：统一信封 + 错误码 */
export type RpcKind = 'req' | 'res' | 'evt'

export type SkErrorCode =
  | 'TIMEOUT'
  | 'NO_PERMISSION'
  | 'NOT_FOUND'
  | 'INJECT_FAILED'
  | 'NETWORK'
  | 'STORAGE'
  | 'UNSUPPORTED'
  | 'INVALID_ARGUMENT'
  | 'INTERNAL'

export interface SkError {
  code: SkErrorCode
  message: string
  detail?: unknown
}

export interface RpcRequest<T = unknown> {
  kind: 'req'
  id: string
  method: string
  payload?: T
  timeoutMs?: number
}

export interface RpcSuccess<T = unknown> {
  kind: 'res'
  id: string
  ok: true
  data: T
}

export interface RpcFailure {
  kind: 'res'
  id: string
  ok: false
  error: SkError
}

export type RpcResponse<T = unknown> = RpcSuccess<T> | RpcFailure

export interface RpcEvent<T = unknown> {
  kind: 'evt'
  topic: string
  payload: T
}

export type RpcMessage = RpcRequest | RpcResponse | RpcEvent

export const DEFAULT_TIMEOUT = 15_000

export function newId(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function isRequest(msg: unknown): msg is RpcRequest {
  return !!msg && typeof msg === 'object' && (msg as RpcRequest).kind === 'req'
}

export function isResponse(msg: unknown): msg is RpcResponse {
  return !!msg && typeof msg === 'object' && (msg as RpcResponse).kind === 'res'
}

export function isEvent(msg: unknown): msg is RpcEvent {
  return !!msg && typeof msg === 'object' && (msg as RpcEvent).kind === 'evt'
}

export function makeError(code: SkErrorCode, message: string, detail?: unknown): SkError {
  return { code, message, detail }
}

export function toSkError(err: unknown): SkError {
  if (err && typeof err === 'object' && 'code' in err && 'message' in err) {
    const e = err as SkError
    return { code: e.code, message: String(e.message), detail: e.detail }
  }
  if (err instanceof Error) return { code: 'INTERNAL', message: err.message }
  return { code: 'INTERNAL', message: String(err) }
}

export function ok<T>(id: string, data: T): RpcSuccess<T> {
  return { kind: 'res', id, ok: true, data }
}

export function fail(id: string, error: SkError): RpcFailure {
  return { kind: 'res', id, ok: false, error }
}
