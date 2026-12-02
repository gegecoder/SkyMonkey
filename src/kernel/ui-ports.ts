import { PORT_UI } from '../shared/constants'
import { fail, isRequest, ok, toSkError, type RpcEvent } from '../shared/rpc'
import { dispatch } from './router'

const ports = new Set<chrome.Port>()

export function handleUiPort(port: chrome.Port): void {
  if (port.name !== PORT_UI) return
  ports.add(port)

  port.onMessage.addListener((message) => {
    if (!isRequest(message)) return
    void (async () => {
      try {
        const data = await dispatch(message.method, message.payload, {})
        port.postMessage(ok(message.id, data))
      } catch (err) {
        port.postMessage(fail(message.id, toSkError(err)))
      }
    })()
  })

  port.onDisconnect.addListener(() => ports.delete(port))
}

export function broadcast(event: RpcEvent): void {
  for (const port of ports) {
    try {
      port.postMessage(event)
    } catch {
      ports.delete(port)
    }
  }
}
