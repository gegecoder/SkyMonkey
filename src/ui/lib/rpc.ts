import { PORT_UI } from '@/shared/constants'
import { DEFAULT_TIMEOUT, isEvent, isResponse, newId, type RpcEvent } from '@/shared/rpc'

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: number
}

/** UI（弹窗 / 控制台）与内核之间的端口客户端 */
class UiRpc {
  private port: chrome.Port | null = null
  private pending = new Map<string, Pending>()
  private handlers = new Set<(event: RpcEvent) => void>()

  connect(): void {
    if (this.port) return
    try {
      const port = chrome.runtime.connect({ name: PORT_UI })
      this.port = port
      port.onMessage.addListener((message) => this.handleMessage(message))
      port.onDisconnect.addListener(() => {
        this.port = null
        const error = new Error('SkyMonkey 内核连接已断开')
        this.pending.forEach((pending) => {
          window.clearTimeout(pending.timer)
          pending.reject(error)
        })
        this.pending.clear()
      })
    } catch {
      this.port = null
    }
  }

  private handleMessage(message: unknown): void {
    if (isResponse(message)) {
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      window.clearTimeout(pending.timer)
      if (message.ok) pending.resolve(message.data)
      else pending.reject(new Error(message.error.message))
      return
    }
    if (isEvent(message)) {
      this.handlers.forEach((handler) => {
        try {
          handler(message)
        } catch {
          /* 单个订阅者异常不影响其他订阅者 */
        }
      })
    }
  }

  request<T = unknown>(method: string, payload?: unknown, timeoutMs = DEFAULT_TIMEOUT): Promise<T> {
    this.connect()
    return new Promise<T>((resolve, reject) => {
      if (!this.port) {
        reject(new Error('SkyMonkey 内核未就绪，请稍后重试'))
        return
      }
      const id = newId()
      const timer = window.setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`请求超时：${method}`))
      }, timeoutMs)
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject, timer })
      try {
        this.port.postMessage({ kind: 'req', id, method, payload })
      } catch (err) {
        this.pending.delete(id)
        window.clearTimeout(timer)
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    })
  }

  onEvent(handler: (event: RpcEvent) => void): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }
}

export const rpc = new UiRpc()
