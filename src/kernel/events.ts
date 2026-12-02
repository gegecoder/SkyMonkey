import type { RpcEvent } from '../shared/rpc'

type Sink = (event: RpcEvent) => void

const sinks = new Set<Sink>()

export function registerSink(sink: Sink): () => void {
  sinks.add(sink)
  return () => sinks.delete(sink)
}

export function emitEvent<T>(topic: string, payload: T): void {
  const event: RpcEvent<T> = { kind: 'evt', topic, payload }
  for (const sink of [...sinks]) {
    try {
      sink(event)
    } catch {
      // 单个订阅者异常不影响其他订阅者
    }
  }
}
